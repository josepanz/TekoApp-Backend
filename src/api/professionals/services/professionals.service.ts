import {
  Injectable,
  ForbiddenException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  ProfessionalStatus,
  UserStatus,
  VerificationStatus,
} from '@prisma/client';
import { ProfessionalPositionDbService } from '@modules/professional-position-db/services/professional-position-db.service';
import { auditStorage } from '@core/database/services/prisma.service';
import { ProfessionalsDbService } from '@modules/professionals-db/services/professionals-db.service';
import { LivePositionDbService } from '@modules/live-position-db/services/live-position-db.service';
import { LocationHistoryDbService } from '@modules/location-history-db/services/location-history-db.service';
import { ReportService } from '@modules/report/services/report.service';
import { IDownloadResponse } from '@core/interceptors/file-download.interceptor';
import { PaginationQueryDTO } from '@common/dtos/pagination.dto';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { RatingViewerContext } from '@api/ratings/helpers/ratings-response.helper';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';
import { mapStatusHistory } from '../helpers/professional-status-history.helper';
import { mapReviewsToSummaries } from '../helpers/professional-reviews-response.helper';
import {
  PROFESSIONALS_EXPORT_COLUMNS,
  mapProfessionalsToExportRows,
} from '../helpers/professionals-export.helper';
import {
  GetProfessionalsListQueryDTO,
  GetNearbyProfessionalsQueryDTO,
  GetTopRatedQueryDTO,
  SearchBySkillsQueryDTO,
  GetProfessionalServicesQueryDTO,
  GetProfessionalReviewsQueryDTO,
  CreateProfessionalRequestDTO,
  UpdateProfessionalRequestDTO,
  UpdateProfessionalLocationRequestDTO,
  VerifyProfessionalRequestDTO,
  GetProfessionalStatusHistoryQueryDTO,
  AdminProfessionalsListQueryDTO,
} from '../dtos/request';
import {
  ProfessionalDetailResponseDTO,
  ProfessionalsListResponseDTO,
  ProfessionalServicesListResponseDTO,
  ProfessionalReviewsListResponseDTO,
  ProfessionalStatsResponseDTO,
  ProfessionalStatusHistoryResponseDTO,
  AdminProfessionalsListResponseDTO,
} from '../dtos/response';

import { t } from '@common/i18n/i18n.helper';
import { ConfigService } from '@nestjs/config';
import { UploadsService } from '@api/uploads/services/uploads.service';
import { resolveLocationObfuscationSecret } from '@api/locations/helpers/location-obfuscation.helper';
import { ProfessionalWithRelations } from '@modules/professionals-db/types/professionals-db.type';
import { mapProfessionalToResponse } from '../helpers/professional-response.helper';

/** Estados desde los que `verify` es una transición válida (DEF-BE-028). */
const VERIFIABLE_STATUSES: ProfessionalStatus[] = [
  ProfessionalStatus.PENDING,
  ProfessionalStatus.REJECTED,
];

/** Estados de cuenta desde los que NO se reactiva a un profesional (DELETED/PENDING_DELETION lo suspenden a propósito). */
const REACTIVATION_BLOCKING_USER_STATUSES: UserStatus[] = [
  UserStatus.DELETED,
  UserStatus.PENDING_DELETION,
  UserStatus.BLOCKED,
];

/** Quien ejecuta una transición de estado: su `referenceId` queda en `changed_by` del audit-log. */
export interface StatusChangeActor {
  referenceId: string;
}

/** IP y user-agent de la request, para que el trigger de auditoría los registre. */
export interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

@Injectable()
export class ProfessionalsService {
  constructor(
    private readonly professionalsDb: ProfessionalsDbService,
    private readonly reportService: ReportService,
    private readonly notificationsService: NotificationsService,
    private readonly professionalPositionDb: ProfessionalPositionDbService,
    private readonly livePositions: LivePositionDbService,
    private readonly locationHistory: LocationHistoryDbService,
    private readonly uploadsService: UploadsService,
    private readonly configService: ConfigService,
  ) {}

  private isAdmin(viewer: IUserDataOnJwt): boolean {
    return viewer.permissions?.includes(PERMISSIONS.ADMIN.ALL) ?? false;
  }

  /** URL presignada del avatar; si no hay foto o el almacenamiento falla, `null` (no rompe la respuesta). */
  private async resolveAvatarUrl(
    avatarKey: string | null | undefined,
  ): Promise<string | null> {
    if (!avatarKey) return null;
    try {
      return await this.uploadsService.getPresignedUrl(avatarKey);
    } catch {
      return null;
    }
  }

  private async present(
    professional: ProfessionalWithRelations,
    access: {
      includeContact: boolean;
      includeAccountState: boolean;
      exactLocation: boolean;
    },
  ): Promise<ProfessionalDetailResponseDTO> {
    return mapProfessionalToResponse(professional, {
      ...access,
      obfuscationSecret: resolveLocationObfuscationSecret(this.configService),
      avatarUrl: await this.resolveAvatarUrl(professional.user.avatarKey),
    });
  }

  /** Vista del propio profesional o de gestión (verify/suspend/reactivate): contacto y ubicación exacta. */
  private presentFull(
    professional: ProfessionalWithRelations,
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.present(professional, {
      includeContact: true,
      includeAccountState: true,
      exactLocation: true,
    });
  }

  /**
   * Vista para un tercero (S2-API3). Contacto: el propio profesional, gestión, o un cliente con un
   * servicio ACCEPTED/IN_PROGRESS con él si el profesional comparte su contacto. Ubicación exacta:
   * el propio profesional, admin o ese mismo cliente (criterio de `/locations`); el resto, aproximada.
   * `checkActiveService=false` en listados: nunca se consulta el vínculo por ítem.
   */
  private async presentForViewer(
    professional: ProfessionalWithRelations,
    viewer: IUserDataOnJwt,
    checkActiveService: boolean,
  ): Promise<ProfessionalDetailResponseDTO> {
    const isSelf = professional.userId === viewer.id;
    const isManager = this.canSeeAllProfessionals(viewer);
    const isAdmin = this.isAdmin(viewer);
    const linked =
      checkActiveService && !isSelf && !isManager && !isAdmin
        ? await this.professionalPositionDb.hasActiveServiceWith(
            viewer.referenceId,
            professional.id,
          )
        : false;
    return this.present(professional, {
      includeContact:
        isSelf ||
        isManager ||
        (linked && professional.user.shareContactInfo !== false),
      includeAccountState: isSelf || isManager,
      exactLocation: isSelf || isAdmin || linked,
    });
  }

  private presentListForViewer(
    professionals: ProfessionalWithRelations[],
    viewer: IUserDataOnJwt,
  ): Promise<ProfessionalDetailResponseDTO[]> {
    return Promise.all(
      professionals.map((p) => this.presentForViewer(p, viewer, false)),
    );
  }

  /** Admin y quien gestiona profesionales (verify/suspend) ven profesionales en cualquier estado. */
  private canSeeAllProfessionals(viewer: IUserDataOnJwt): boolean {
    return (
      viewer.permissions?.some(
        (p) =>
          p === PERMISSIONS.ADMIN.ALL || p === PERMISSIONS.PROFESSIONALS.VERIFY,
      ) ?? false
    );
  }

  /**
   * Vista pública/cliente (DEF-BE-023): un profesional que no está APPROVED y activo solo lo ven un
   * admin, un gestor de profesionales o él mismo; para el resto responde 404 como si no existiera.
   * Excepción (DEF-BE-030): un cliente con un servicio ACCEPTED/IN_PROGRESS con ese profesional lo
   * sigue viendo aunque lo hayan suspendido a mitad de servicio (mismo vínculo que usa `/locations`).
   */
  private async assertProfessionalVisible(
    professional: {
      id: number;
      userId: number;
      status: ProfessionalStatus;
      isActive: boolean;
    },
    viewer: IUserDataOnJwt,
  ): Promise<void> {
    if (
      this.canSeeAllProfessionals(viewer) ||
      professional.userId === viewer.id
    ) {
      return;
    }
    if (
      professional.status !== ProfessionalStatus.APPROVED ||
      !professional.isActive
    ) {
      if (
        await this.professionalPositionDb.hasActiveServiceWith(
          viewer.referenceId,
          professional.id,
        )
      ) {
        return;
      }
      throw new NotFoundException(t('professionals.NOT_FOUND'));
    }
  }

  /**
   * Servicios (con datos de los clientes) e ingresos del profesional: solo el propio profesional o
   * quien gestiona profesionales. Al resto se le responde 404, igual que a un perfil no visible.
   */
  private assertOwnerOrManager(
    professional: { userId: number },
    viewer: IUserDataOnJwt,
  ): void {
    if (
      this.canSeeAllProfessionals(viewer) ||
      professional.userId === viewer.id
    ) {
      return;
    }
    throw new NotFoundException(t('professionals.NOT_FOUND'));
  }

  async registerProfessional(
    dto: CreateProfessionalRequestDTO,
    userId: number,
  ): Promise<ProfessionalDetailResponseDTO> {
    const result = await this.professionalsDb.create(dto, userId);
    return this.presentFull(result);
  }

  async getProfessionals(
    query: GetProfessionalsListQueryDTO,
    viewer: IUserDataOnJwt,
  ): Promise<ProfessionalsListResponseDTO> {
    const filters = {
      onlyApproved: !this.canSeeAllProfessionals(viewer),
      categoryReferenceId: query.categoryReferenceId,
      latitude: query.latitude,
      longitude: query.longitude,
      radius: query.radius,
      minRating: query.minRating,
      maxPrice: query.maxPrice,
      isAvailable: query.isAvailable,
      search: query.search,
    };
    const result = await this.professionalsDb.findMany(
      filters,
      query as unknown as PaginationQueryDTO & Record<string, unknown>,
    );
    return {
      data: await this.presentListForViewer(result.data, viewer),
      pagination: result.pagination,
    };
  }

  // Mismos filtros que getProfessionals, sin paginar — el volumen lo controla el filtro, no
  // una página.
  async listForAdmin(
    query: AdminProfessionalsListQueryDTO,
  ): Promise<AdminProfessionalsListResponseDTO> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const { data, total } = await this.professionalsDb.findManyForAdmin({
      page,
      pageSize,
      search: query.search,
      status: query.status,
    });

    return {
      data: data.map(({ user, category, ...professional }) => ({
        referenceId: professional.referenceId,
        userReferenceId: user.referenceId,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        documentNumber: user.documentNumber,
        status: professional.status,
        categoryName: category.name,
        isActive: professional.isActive,
        createdAt: professional.createdAt,
      })),
      pagination: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async exportToCsv(
    query: GetProfessionalsListQueryDTO,
  ): Promise<IDownloadResponse> {
    const filters = {
      categoryReferenceId: query.categoryReferenceId,
      latitude: query.latitude,
      longitude: query.longitude,
      radius: query.radius,
      minRating: query.minRating,
      maxPrice: query.maxPrice,
      isAvailable: query.isAvailable,
      search: query.search,
    };
    const professionals = await this.professionalsDb.findAllForExport(filters);
    const buffer = await this.reportService.generate(
      {
        metadata: {
          title: 'Profesionales',
          excelColumns: PROFESSIONALS_EXPORT_COLUMNS,
        },
        items: mapProfessionalsToExportRows(professionals),
      },
      { format: 'csv' },
    );
    return {
      buffer,
      filename: `profesionales-${new Date().toISOString().slice(0, 10)}.csv`,
      format: 'csv',
    };
  }

  async getNearbyProfessionals(
    query: GetNearbyProfessionalsQueryDTO,
    viewer: IUserDataOnJwt,
  ): Promise<ProfessionalDetailResponseDTO[]> {
    const result = await this.professionalsDb.findNearby(
      query.latitude,
      query.longitude,
      query.radius,
      query.categoryReferenceId,
      !this.canSeeAllProfessionals(viewer),
    );
    return this.presentListForViewer(result, viewer);
  }

  async getMyProfessionalProfile(
    userId: number,
  ): Promise<ProfessionalDetailResponseDTO> {
    const result = await this.professionalsDb.findByUserId(userId);
    return this.presentFull(result);
  }

  async getProfessionalByReference(
    referenceId: string,
    viewer: IUserDataOnJwt,
  ): Promise<ProfessionalDetailResponseDTO> {
    const result =
      await this.professionalsDb.findProfessionalByReferenceId(referenceId);
    await this.assertProfessionalVisible(result, viewer);
    return this.presentForViewer(result, viewer, true);
  }

  async updateProfessionalByReference(
    referenceId: string,
    dto: UpdateProfessionalRequestDTO,
    userId: number,
  ): Promise<ProfessionalDetailResponseDTO> {
    const professional =
      await this.professionalsDb.findProfessionalByReferenceId(referenceId);
    if (professional.userId !== userId) {
      throw new ForbiddenException(t('professionals.UNAUTHORIZED_UPDATE'));
    }
    const result = await this.professionalsDb.update(
      professional.id,
      await this.toUpdateInput(dto),
    );
    return this.presentFull(result);
  }

  /** El cliente manda la categoría por `referenceId`; la tabla guarda el id interno. */
  private async toUpdateInput(
    dto: UpdateProfessionalRequestDTO,
  ): Promise<Prisma.ProfessionalsUpdateInput> {
    const { categoryReferenceId, ...data } = dto;
    if (!categoryReferenceId) return data;
    const categoryId =
      await this.professionalsDb.findCategoryIdByReferenceId(
        categoryReferenceId,
      );
    return { ...data, category: { connect: { id: categoryId } } };
  }

  async updateAvailability(
    referenceId: string,
    isAvailable: boolean,
    userId: number,
  ): Promise<ProfessionalDetailResponseDTO> {
    const professional =
      await this.professionalsDb.findProfessionalByReferenceId(referenceId);
    const id = professional.id;
    if (professional.userId !== userId) {
      throw new ForbiddenException(t('professionals.UNAUTHORIZED_UPDATE'));
    }
    const result = await this.professionalsDb.update(id, { isAvailable });
    return this.presentFull(result);
  }

  async updateLocation(
    referenceId: string,
    dto: UpdateProfessionalLocationRequestDTO,
    userId: number,
  ): Promise<ProfessionalDetailResponseDTO> {
    const professional =
      await this.professionalsDb.findProfessionalByReferenceId(referenceId);
    const id = professional.id;
    if (professional.userId !== userId) {
      throw new ForbiddenException(t('professionals.UNAUTHORIZED_UPDATE'));
    }
    const result = await this.professionalsDb.update(id, {
      currentLatitude: dto.latitude,
      currentLongitude: dto.longitude,
      lastLocationUpdate: new Date(),
    });
    // La posición viva manda en `nearby` y en la coordenada exacta: actualizarla también.
    await this.livePositions.upsert(id, dto.latitude, dto.longitude);
    this.locationHistory.record(id, dto.latitude, dto.longitude);
    return this.presentFull(result);
  }

  async getProfessionalServices(
    referenceId: string,
    query: GetProfessionalServicesQueryDTO,
    viewer: IUserDataOnJwt,
  ): Promise<ProfessionalServicesListResponseDTO> {
    const professional =
      await this.professionalsDb.findProfessionalByReferenceId(referenceId);
    const id = professional.id;
    await this.assertProfessionalVisible(professional, viewer);
    this.assertOwnerOrManager(professional, viewer);
    const result = await this.professionalsDb.findServices(
      id,
      query as unknown as PaginationQueryDTO & Record<string, unknown>,
      query.status,
    );
    return result as unknown as ProfessionalServicesListResponseDTO;
  }

  /** Ver `mapReviewsToSummaries` — nunca exponer la fila cruda de `Users`/ignorar `isAnonymous`. */
  private async buildReviewViewerContext(
    user: IUserDataOnJwt,
  ): Promise<RatingViewerContext> {
    const isPrivileged =
      user.permissions.includes(PERMISSIONS.RATINGS.AUDIT_VIEW) ||
      user.permissions.includes(PERMISSIONS.ADMIN.ALL);
    const professionalId =
      await this.professionalsDb.findProfessionalIdByUserId(user.id);
    return { userId: user.id, professionalId, isPrivileged };
  }

  async getProfessionalReviews(
    referenceId: string,
    query: GetProfessionalReviewsQueryDTO,
    user: IUserDataOnJwt,
  ): Promise<ProfessionalReviewsListResponseDTO> {
    const professional =
      await this.professionalsDb.findProfessionalByReferenceId(referenceId);
    const id = professional.id;
    await this.assertProfessionalVisible(professional, user);
    const [result, viewer] = await Promise.all([
      this.professionalsDb.findReviews(
        id,
        query as unknown as PaginationQueryDTO & Record<string, unknown>,
      ),
      this.buildReviewViewerContext(user),
    ]);
    return {
      data: mapReviewsToSummaries(result.data, viewer),
      pagination: result.pagination,
    };
  }

  async getProfessionalStats(
    referenceId: string,
    viewer: IUserDataOnJwt,
  ): Promise<ProfessionalStatsResponseDTO> {
    const professional =
      await this.professionalsDb.findProfessionalByReferenceId(referenceId);
    await this.assertProfessionalVisible(professional, viewer);
    this.assertOwnerOrManager(professional, viewer);
    return this.professionalsDb.getStats(professional.id);
  }

  async searchBySkills(
    query: SearchBySkillsQueryDTO,
    viewer: IUserDataOnJwt,
  ): Promise<ProfessionalsListResponseDTO> {
    const skills = query.skills.split(',').map((s) => s.trim());
    const result = await this.professionalsDb.searchBySkills(
      skills,
      query as unknown as PaginationQueryDTO & Record<string, unknown>,
      !this.canSeeAllProfessionals(viewer),
    );
    return {
      data: await this.presentListForViewer(result.data, viewer),
      pagination: result.pagination,
    };
  }

  async getTopRatedProfessionals(
    query: GetTopRatedQueryDTO,
    viewer: IUserDataOnJwt,
  ): Promise<ProfessionalDetailResponseDTO[]> {
    const result = await this.professionalsDb.getTopRated(
      query.categoryReferenceId,
      query.limit,
      !this.canSeeAllProfessionals(viewer),
    );
    return this.presentListForViewer(result, viewer);
  }

  /**
   * UPDATE condicional del estado dentro del contexto de auditoría (`auditStorage`): la extensión de
   * Prisma lo envuelve en una transacción que fija `app.client_ip`/`app.user_agent`, y el trigger
   * `fn_audit_generic_trigger` registra en `audit_logs` el estado anterior/nuevo (`old_data`/`new_data`),
   * el motivo (`changed_reason`), el actor (`last_changed_by` = referenceId), IP y user-agent.
   */
  private applyTransition(
    id: number,
    expectedStatuses: ProfessionalStatus[],
    actor: StatusChangeActor,
    meta: RequestMeta,
    data: Prisma.ProfessionalsUpdateInput,
  ): Promise<number> {
    return auditStorage.run(
      {
        userId: actor.referenceId,
        ip: meta.ip ?? 'unknown',
        userAgent: meta.userAgent ?? 'unknown',
        applicationName: 'tekoapp-backend',
      },
      () => this.professionalsDb.updateConditional(id, expectedStatuses, data),
    );
  }

  /** Historial de transiciones de estado del profesional (verify, reject, suspend, reactivate), del audit-log. */
  async getStatusHistory(
    referenceId: string,
    query: GetProfessionalStatusHistoryQueryDTO,
  ): Promise<ProfessionalStatusHistoryResponseDTO> {
    const id = await this.professionalsDb.findIdByReferenceId(referenceId); // 404 si no existe
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const { rows, total, actors, staffActors } =
      await this.professionalsDb.findStatusHistory(id, page, pageSize);
    return {
      data: mapStatusHistory(rows, actors, staffActors),
      pagination: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async verifyProfessional(
    referenceId: string,
    dto: VerifyProfessionalRequestDTO,
    actor: StatusChangeActor,
    meta: RequestMeta = {},
  ): Promise<ProfessionalDetailResponseDTO> {
    const professional =
      await this.professionalsDb.findProfessionalByReferenceId(referenceId);
    const id = professional.id;
    // Máquina de estados (DEF-BE-028): solo se resuelve una verificación PENDING o se revisa una
    // REJECTED. APPROVED (ya resuelto) y SUSPENDED (la reactivación es POST :id/reactivate: verify no
    // es la vía) son transiciones inválidas.
    if (!VERIFIABLE_STATUSES.includes(professional.status)) {
      throw new ConflictException(t('professionals.INVALID_STATE_FOR_VERIFY'));
    }
    // updateMany + count en vez de update() incondicional: evita que dos escrituras
    // administrativas concurrentes sobre el mismo profesional (ej. dos admins resolviendo la
    // misma verificación) se pisen sin detectar el conflicto — mismo patrón que
    // services/payments/professional-documents — ver .agents/rules/typescript.md.
    const updatedCount = await this.applyTransition(
      id,
      [professional.status],
      actor,
      meta,
      {
        verificationStatus: dto.isVerified
          ? VerificationStatus.VERIFIED
          : VerificationStatus.REJECTED,
        status: dto.isVerified
          ? ProfessionalStatus.APPROVED
          : ProfessionalStatus.REJECTED,
        lastChangedBy: actor.referenceId,
        changedReason: dto.notes ?? null,
      },
    );
    if (updatedCount === 0) {
      throw new ConflictException(
        t('professionals.STATUS_CHANGED_BEFORE_VERIFY'),
      );
    }

    // I-05 (#33, IMPRESCINDIBLE): caso más literal del hallazgo — sin este aviso el profesional
    // no sabe que ya puede (o no puede) operar. El gate acá es que el `await` de arriba haya
    // resuelto sin lanzar (no hay `count` de negocio adicional que chequear).
    await this.notificationsService.create(
      {
        title: t(
          dto.isVerified
            ? 'professionals.NOTIFICATION_VERIFIED_TITLE'
            : 'professionals.NOTIFICATION_VERIFICATION_REJECTED_TITLE',
        ),
        message: t(
          dto.isVerified
            ? 'professionals.NOTIFICATION_VERIFIED_MESSAGE'
            : 'professionals.NOTIFICATION_VERIFICATION_REJECTED_MESSAGE',
        ),
        type: dto.isVerified
          ? NotificationType.PROFESSIONAL_VERIFIED
          : NotificationType.PROFESSIONAL_VERIFICATION_REJECTED,
        channels: ['in_app', 'push'],
      },
      professional.userId,
    );

    const result = await this.professionalsDb.findById(id);
    return this.presentFull(result);
  }

  async suspendProfessional(
    referenceId: string,
    reason: string,
    actor: StatusChangeActor,
    meta: RequestMeta = {},
  ): Promise<ProfessionalDetailResponseDTO> {
    const professional =
      await this.professionalsDb.findProfessionalByReferenceId(referenceId);
    const id = professional.id;
    // Máquina de estados (DEF-BE-029): solo se suspende un APPROVED. Re-suspender pisaría el
    // motivo y reenviaría la notificación; PENDING/REJECTED se resuelven con verify.
    if (professional.status !== ProfessionalStatus.APPROVED) {
      throw new ConflictException(t('professionals.INVALID_STATE_FOR_SUSPEND'));
    }
    const updatedCount = await this.applyTransition(
      id,
      [professional.status],
      actor,
      meta,
      {
        status: ProfessionalStatus.SUSPENDED,
        isActive: false,
        lastChangedBy: actor.referenceId,
        changedReason: reason,
      },
    );
    if (updatedCount === 0) {
      throw new ConflictException(
        t('professionals.STATUS_CHANGED_BEFORE_SUSPEND'),
      );
    }

    // I-05 (#34, IMPRESCINDIBLE): necesita saber por qué dejó de poder operar, para poder
    // responder o apelar.
    await this.notificationsService.create(
      {
        title: t('professionals.NOTIFICATION_SUSPENDED_TITLE'),
        message: t('professionals.NOTIFICATION_SUSPENDED_MESSAGE', { reason }),
        type: NotificationType.PROFESSIONAL_SUSPENDED,
        channels: ['in_app', 'push'],
      },
      professional.userId,
    );

    const result = await this.professionalsDb.findById(id);
    return this.presentFull(result);
  }

  /**
   * Reactiva un profesional SUSPENDED y lo deja como un APPROVED normal: `isActive=true` y
   * `isAvailable/isOnline=false` (igual que tras `verify`; tiene que volver a marcarse disponible).
   * `verify` no exige `requiredDocumentsVerified`, así que acá tampoco; sí se revalida que la cuenta
   * del usuario no esté eliminada, en borrado o bloqueada (el borrado de cuenta también deja al
   * profesional SUSPENDED).
   */
  async reactivateProfessional(
    referenceId: string,
    reason: string,
    actor: StatusChangeActor,
    meta: RequestMeta = {},
  ): Promise<ProfessionalDetailResponseDTO> {
    const professional =
      await this.professionalsDb.findProfessionalByReferenceId(referenceId);
    const id = professional.id;
    if (professional.status !== ProfessionalStatus.SUSPENDED) {
      throw new ConflictException(
        t('professionals.INVALID_STATE_FOR_REACTIVATE'),
      );
    }
    if (
      REACTIVATION_BLOCKING_USER_STATUSES.includes(professional.user.status)
    ) {
      throw new ConflictException(
        t('professionals.USER_NOT_ACTIVE_FOR_REACTIVATE'),
      );
    }
    const updatedCount = await this.applyTransition(
      id,
      [ProfessionalStatus.SUSPENDED],
      actor,
      meta,
      {
        status: ProfessionalStatus.APPROVED,
        isActive: true,
        isAvailable: false,
        isOnline: false,
        lastChangedBy: actor.referenceId,
        changedReason: reason,
      },
    );
    if (updatedCount === 0) {
      throw new ConflictException(
        t('professionals.STATUS_CHANGED_BEFORE_REACTIVATE'),
      );
    }

    await this.notificationsService.create(
      {
        title: t('professionals.NOTIFICATION_REACTIVATED_TITLE'),
        message: t('professionals.NOTIFICATION_REACTIVATED_MESSAGE', {
          reason,
        }),
        type: NotificationType.PROFESSIONAL_VERIFIED,
        channels: ['in_app', 'push'],
      },
      professional.userId,
    );

    const result = await this.professionalsDb.findById(id);
    return this.presentFull(result);
  }
}
