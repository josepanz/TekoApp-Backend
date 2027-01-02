import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService, ConfigType } from '@nestjs/config';
import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { LivePositionDbService } from '@modules/live-position-db/services/live-position-db.service';
import { LivePosition } from '@modules/live-position-db/interfaces/live-position.interface';
import { LocationHistoryDbService } from '@modules/location-history-db/services/location-history-db.service';
import { ProfessionalPositionDbService } from '@/modules/professional-position-db/services/professional-position-db.service';
import { UpdateLocationRequestDTO } from '../dtos/request/update-location-request.dto';
import { FindNearbyQueryDTO } from '../dtos/request/find-nearby-query.dto';
import { ProfessionalLocationResponseDTO } from '../dtos/response/professional-location-response.dto';
import { NearbyProfessionalResponseDTO } from '../dtos/response/nearby-professional-response.dto';
import { mapNearbyProfessionalRow } from '../helpers/nearby-professional.helper';
import { toLiveNearbyRows } from '../helpers/live-nearby.helper';
import { GetProfessionalsAreaQueryDTO } from '../dtos/request/get-professionals-area-query.dto';
import { CalculateDistanceQueryDTO } from '../dtos/request/calculate-distance-query.dto';
import { Prisma, Professionals, VerificationStatus } from '@prisma/client';
import { PublishableProfessional } from '@modules/professional-position-db/services/professional-position-db.service';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { AreaProfessionalResponseDTO } from '../dtos/response/area-professional-response.dto';
import {
  obfuscateCoordinates,
  alignBoxToGrid,
  isInGridAlignedBox,
  GRID_RADIUS_MARGIN_KM,
  resolveLocationObfuscationSecret,
} from '../helpers/location-obfuscation.helper';

import { t } from '@common/i18n/i18n.helper';
@Injectable()
export class LocationsService {
  constructor(
    private readonly locationsDb: ProfessionalPositionDbService,
    private readonly configService: ConfigService,
    private readonly livePositions: LivePositionDbService,
    private readonly history: LocationHistoryDbService,
    @Inject(APP_CONFIG.KEY)
    private readonly config: ConfigType<AppConfigType>,
  ) {}

  async updateLocation(
    professionalId: number,
    dto: UpdateLocationRequestDTO,
  ): Promise<Professionals> {
    const professional = await this.locationsDb.findById(professionalId);
    if (!professional) {
      throw new NotFoundException(t('locations.PROFESSIONAL_NOT_FOUND'));
    }
    const now = new Date();
    await this.livePositions.upsert(
      professionalId,
      dto.latitude,
      dto.longitude,
      now,
    );
    this.history.record(professionalId, dto.latitude, dto.longitude, now);
    await this.locationsDb.updateLocationIfDue(
      professionalId,
      dto.latitude,
      dto.longitude,
      now,
      this.config.geolocation.locationDbWriteIntervalSec,
    );
    // La respuesta refleja este ping aunque Postgres no se haya escrito.
    return {
      ...professional,
      currentLatitude: dto.latitude as unknown as Prisma.Decimal,
      currentLongitude: dto.longitude as unknown as Prisma.Decimal,
      lastLocationUpdate: now,
    };
  }

  /** ¿La cuenta del JWT sigue activa? (el socket no pasa por JwtStrategy). */
  async isUserActive(userReferenceId: string): Promise<boolean> {
    return this.locationsDb.isUserActive(userReferenceId);
  }

  /** referenceId público del profesional -> id interno (`null` si no existe). */
  async resolveProfessionalIdByReferenceId(
    referenceId: string,
  ): Promise<number | null> {
    const professional = await this.locationsDb.findByReferenceId(referenceId);
    return professional?.id ?? null;
  }

  /** Profesional del usuario autenticado, o `null` si no tiene perfil profesional. */
  async findProfessionalByUserRef(
    userReferenceId: string,
  ): Promise<{ id: number; referenceId: string } | null> {
    return this.locationsDb.findByUserReferenceId(userReferenceId);
  }

  /** Igual que `resolveProfessionalIdByReferenceId`, con 404 si no existe. */
  async requireProfessionalIdByReferenceId(
    referenceId: string,
  ): Promise<number> {
    const professionalId =
      await this.resolveProfessionalIdByReferenceId(referenceId);
    if (professionalId === null) {
      throw new NotFoundException(t('locations.PROFESSIONAL_NOT_FOUND'));
    }
    return professionalId;
  }

  async setOnlineStatus(
    userReferenceId: string,
    isOnline: boolean,
  ): Promise<Professionals> {
    const professionalId =
      await this.resolveProfessionalIdByUserRef(userReferenceId);
    const professional = await this.locationsDb.setOnlineStatus(
      professionalId,
      isOnline,
    );
    if (!isOnline) await this.livePositions.removeQuietly(professionalId);
    return professional;
  }

  // Resuelve el `id` interno del Professional a partir del `referenceId` del User autenticado
  // (el JWT nunca trae `professionalId` — ver LocationsController/LocationsGateway, que antes
  // confiaban en un campo que jamás existe en el payload real).
  async resolveProfessionalIdByUserRef(
    userReferenceId: string,
  ): Promise<number> {
    const professional =
      await this.locationsDb.findByUserReferenceId(userReferenceId);
    if (!professional) {
      throw new NotFoundException(t('locations.PROFESSIONAL_NOT_FOUND'));
    }
    return professional.id;
  }

  async findNearbyProfessionals(
    dto: FindNearbyQueryDTO,
  ): Promise<NearbyProfessionalResponseDTO[]> {
    const maxConfigRadius = this.configService.get<number>('MAX_RADIUS_KM', 50);
    const checkedRadius = Math.min(dto.radius, maxConfigRadius);

    // Solo profesionales en línea, sin importar lo que mande el cliente en `onlineOnly`.
    const query = { ...dto, radius: checkedRadius, onlineOnly: true };
    // Redis busca con un margen: el radio se aplica después sobre el centro de la celda.
    const live = await this.livePositions.searchRadius(
      query.latitude,
      query.longitude,
      query.radius + GRID_RADIUS_MARGIN_KM,
    );
    const rows = live
      ? toLiveNearbyRows(await this.findPublishable(live, query), live, query)
      : await this.locationsDb.findNearby(query);
    const now = new Date();
    const secret = this.obfuscationSecret();
    const origin = { latitude: dto.latitude, longitude: dto.longitude };
    return rows.map((row) =>
      mapNearbyProfessionalRow(row, origin, secret, now),
    );
  }

  private obfuscationSecret(): string {
    return resolveLocationObfuscationSecret(this.configService);
  }

  /**
   * Coordenada exacta: solo (i) el propio profesional, (ii) admin, (iii) cliente con servicio
   * ACCEPTED/IN_PROGRESS con ese profesional. `knownPermissions` (HTTP: ya cargados por
   * JwtStrategy); sin él (WS: el payload del JWT no trae permisos) se consulta la DB.
   */
  async canViewExactLocation(
    requesterReferenceId: string,
    professionalId: number,
    knownPermissions?: string[],
  ): Promise<boolean> {
    const isAdmin = knownPermissions
      ? knownPermissions.includes(PERMISSIONS.ADMIN.ALL)
      : await this.locationsDb.userHasPermission(
          requesterReferenceId,
          PERMISSIONS.ADMIN.ALL,
        );
    if (isAdmin) return true;

    const own =
      await this.locationsDb.findByUserReferenceId(requesterReferenceId);
    if (own && own.id === professionalId) return true;

    return this.locationsDb.hasActiveServiceWith(
      requesterReferenceId,
      professionalId,
    );
  }

  async assertCanViewExactLocation(
    requesterReferenceId: string,
    professionalId: number,
    knownPermissions?: string[],
  ): Promise<void> {
    const allowed = await this.canViewExactLocation(
      requesterReferenceId,
      professionalId,
      knownPermissions,
    );
    if (!allowed) {
      throw new ForbiddenException(t('locations.EXACT_LOCATION_FORBIDDEN'));
    }
  }

  /** Posición ofuscada para emitir por el canal global (mismo algoritmo que `nearby`). */
  approximate(
    professionalId: number,
    latitude: number,
    longitude: number,
  ): { latitude: number; longitude: number } {
    return obfuscateCoordinates(
      latitude,
      longitude,
      professionalId,
      this.obfuscationSecret(),
    );
  }

  async getProfessionalLocation(
    professionalId: number,
  ): Promise<ProfessionalLocationResponseDTO> {
    const live = await this.livePositions.getPosition(professionalId);
    if (live) {
      return {
        latitude: live.latitude,
        longitude: live.longitude,
        lastUpdate: live.seenAt,
      };
    }

    const professional = await this.locationsDb.findById(professionalId);
    if (
      !professional ||
      !professional.currentLatitude ||
      !professional.currentLongitude
    ) {
      throw new NotFoundException(
        t('locations.PROFESSIONAL_WITHOUT_COORDINATES'),
      );
    }

    return {
      latitude: Number(professional.currentLatitude),
      longitude: Number(professional.currentLongitude),
      lastUpdate: professional.lastLocationUpdate,
    };
  }

  async getOnlineProfessionalsCount(): Promise<number> {
    return this.locationsDb.countOnline({
      isOnline: true,
      isAvailable: true,
      status: 'APPROVED',
      verificationStatus: VerificationStatus.VERIFIED,
    });
  }

  async getProfessionalsByArea(
    dto: GetProfessionalsAreaQueryDTO,
  ): Promise<AreaProfessionalResponseDTO[]> {
    const box = alignBoxToGrid(dto);
    const live = await this.livePositions.searchBox({
      minLat: box.latitude.gte,
      maxLat: box.latitude.lt,
      minLng: box.longitude.gte,
      maxLng: box.longitude.lt,
    });
    const rows = live
      ? await this.findLiveInArea(
          live.filter((p) => isInGridAlignedBox(p.latitude, p.longitude, box)),
        )
      : await this.locationsDb.findMany({
          where: {
            currentLatitude: box.latitude,
            currentLongitude: box.longitude,
            isAvailable: true,
            isOnline: true,
            status: 'APPROVED',
            verificationStatus: VerificationStatus.VERIFIED,
          },
        });
    const secret = this.obfuscationSecret();
    const now = new Date();
    // Mapeo explícito (allowlist): antes se devolvía la entidad Professionals completa.
    return rows.map((p) => {
      const approx = obfuscateCoordinates(
        Number(p.currentLatitude),
        Number(p.currentLongitude),
        p.id,
        secret,
        now,
      );
      return {
        referenceId: p.referenceId,
        categoryReferenceId: p.category.referenceId,
        description: p.description,
        hourlyRate: Number(p.hourlyRate),
        latitude: approx.latitude,
        longitude: approx.longitude,
        isAvailable: p.isAvailable,
        isOnline: p.isOnline,
        averageRating: Number(p.averageRating),
      };
    });
  }

  private findPublishable(
    live: LivePosition[],
    filters: {
      categoryReferenceId?: string;
      availableOnly?: boolean;
      onlineOnly?: boolean;
    },
  ): Promise<PublishableProfessional[]> {
    return this.locationsDb.findPublishableByIds(
      live.map((p) => p.professionalId),
      filters,
    );
  }

  private async findLiveInArea(
    live: LivePosition[],
  ): Promise<PublishableProfessional[]> {
    const rows = await this.findPublishable(live, {
      availableOnly: true,
      onlineOnly: true,
    });
    const byId = new Map(live.map((p) => [p.professionalId, p]));
    return rows.map((row) => ({
      ...row,
      currentLatitude: byId.get(row.id).latitude as unknown as Prisma.Decimal,
      currentLongitude: byId.get(row.id).longitude as unknown as Prisma.Decimal,
    }));
  }

  calculateDistance(dto: CalculateDistanceQueryDTO): number {
    const R = 6371; // Radio planetario estándar en KM
    const dLat = this.toRadians(dto.lat2 - dto.lat1);
    const dLng = this.toRadians(dto.lng2 - dto.lng1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(dto.lat1)) *
        Math.cos(this.toRadians(dto.lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }
}
