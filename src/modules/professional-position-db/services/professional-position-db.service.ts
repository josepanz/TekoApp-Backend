import { Injectable } from '@nestjs/common';
import { PrismaDatasource } from '@/core/database/services/prisma.service';
import {
  Prisma,
  Professionals,
  ProfessionalStatus,
  ServiceStatus,
  UserStatus,
  VerificationStatus,
} from '@prisma/client';
import { FindNearbyQueryDTO } from '@/api/locations/dtos/request/find-nearby-query.dto';
import { OBFUSCATION_GRID_DEG } from '@/api/locations/helpers/location-obfuscation.helper';
import { NearbyProfessionalRow } from '../interfaces/nearby-professional-row.interface';

const categoryReferenceInclude = {
  category: { select: { referenceId: true } },
} satisfies Prisma.ProfessionalsInclude;

export type PublishableProfessional = Professionals & {
  category: { referenceId: string };
};

@Injectable()
export class ProfessionalPositionDbService {
  constructor(private readonly prisma: PrismaDatasource) {}

  async findById(id: number): Promise<Professionals | null> {
    return this.prisma.extended.professionals.findUnique({ where: { id } });
  }

  async findByReferenceId(referenceId: string): Promise<{ id: number } | null> {
    return this.prisma.extended.professionals.findUnique({
      where: { referenceId },
      select: { id: true },
    });
  }

  async setOnlineStatus(id: number, isOnline: boolean): Promise<Professionals> {
    return this.prisma.extended.professionals.update({
      where: { id },
      data: { isOnline },
    });
  }

  async findByUserReferenceId(
    userReferenceId: string,
  ): Promise<{ id: number; referenceId: string } | null> {
    return this.prisma.extended.professionals.findFirst({
      where: { user: { referenceId: userReferenceId } },
      select: { id: true, referenceId: true },
    });
  }

  /** Servicio ACCEPTED/IN_PROGRESS entre el cliente (por referenceId del User) y el profesional. */
  async hasActiveServiceWith(
    clientUserReferenceId: string,
    professionalId: number,
  ): Promise<boolean> {
    const count = await this.prisma.extended.services.count({
      where: {
        professionalId,
        status: { in: [ServiceStatus.ACCEPTED, ServiceStatus.IN_PROGRESS] },
        users: { referenceId: clientUserReferenceId },
      },
    });
    return count > 0;
  }

  /**
   * Cuenta que puede operar: mismos estados que acepta `JwtStrategy` para HTTP. Un token firmado
   * y vigente de una cuenta bloqueada, inactiva o eliminada no debe abrir el WebSocket.
   */
  async isUserActive(userReferenceId: string): Promise<boolean> {
    const count = await this.prisma.extended.users.count({
      where: {
        referenceId: userReferenceId,
        status: {
          in: [
            UserStatus.ACTIVE,
            UserStatus.PENDING_VERIFICATION,
            UserStatus.PENDING_DELETION,
          ],
        },
      },
    });
    return count > 0;
  }

  /** Permiso directo o vía rol (mismo criterio que JwtStrategy.validate) para un User. */
  async userHasPermission(
    userReferenceId: string,
    permissionName: string,
  ): Promise<boolean> {
    const count = await this.prisma.extended.users.count({
      where: {
        referenceId: userReferenceId,
        OR: [
          { permissions: { some: { permission: { name: permissionName } } } },
          {
            roles: {
              some: {
                role: {
                  rolePermissions: {
                    some: { permission: { name: permissionName } },
                  },
                },
              },
            },
          },
        ],
      },
    });
    return count > 0;
  }

  async countOnline(
    whereClause: Prisma.ProfessionalsWhereInput,
  ): Promise<number> {
    return this.prisma.extended.professionals.count({ where: whereClause });
  }

  /** Profesionales publicables con el `referenceId` de su categoría (la API no expone el id). */
  async findMany(
    args: Omit<Prisma.ProfessionalsFindManyArgs, 'include' | 'select'>,
  ): Promise<PublishableProfessional[]> {
    return this.prisma.extended.professionals.findMany({
      ...args,
      include: categoryReferenceInclude,
    });
  }

  /**
   * Persiste la última posición solo si la guardada tiene al menos `minIntervalSec`. Condicional
   * en la base: dos pings concurrentes no escriben dos veces.
   */
  async updateLocationIfDue(
    id: number,
    latitude: number,
    longitude: number,
    at: Date,
    minIntervalSec: number,
  ): Promise<void> {
    const dueBefore = new Date(at.getTime() - minIntervalSec * 1000);
    await this.prisma.extended.professionals.updateMany({
      where: {
        id,
        OR: [
          { lastLocationUpdate: null },
          { lastLocationUpdate: { lte: dueBefore } },
        ],
      },
      data: {
        currentLatitude: latitude,
        currentLongitude: longitude,
        lastLocationUpdate: at,
      },
    });
  }

  /**
   * De los candidatos que dio el índice vivo, los que pueden publicarse (mismos filtros que
   * `findNearby`). La posición no se lee de acá.
   */
  async findPublishableByIds(
    ids: number[],
    filters: {
      categoryReferenceId?: string;
      availableOnly?: boolean;
      onlineOnly?: boolean;
    },
  ): Promise<PublishableProfessional[]> {
    if (ids.length === 0) return [];
    return this.prisma.extended.professionals.findMany({
      include: categoryReferenceInclude,
      where: {
        id: { in: ids },
        status: ProfessionalStatus.APPROVED,
        verificationStatus: VerificationStatus.VERIFIED,
        ...(filters.categoryReferenceId
          ? { category: { referenceId: filters.categoryReferenceId } }
          : {}),
        ...(filters.availableOnly ? { isAvailable: true } : {}),
        ...(filters.onlineOnly ? { isOnline: true } : {}),
      },
    });
  }

  async findNearby(dto: FindNearbyQueryDTO): Promise<NearbyProfessionalRow[]> {
    const {
      latitude,
      longitude,
      radius,
      categoryReferenceId,
      limit,
      availableOnly,
      onlineOnly,
    } = dto;

    // Fragmentos parametrizados vía Prisma.sql — nunca interpolación de string cruda
    const categoryFilter = categoryReferenceId
      ? Prisma.sql`AND category_id = (SELECT id FROM categories WHERE reference_id = ${categoryReferenceId})`
      : Prisma.empty;
    const availableFilter = availableOnly
      ? Prisma.sql`AND is_available = true`
      : Prisma.empty;
    const onlineFilter = onlineOnly
      ? Prisma.sql`AND is_online = true`
      : Prisma.empty;

    // `status` es un enum nativo de Postgres (`ProfessionalStatus`, valores en MAYÚSCULA —
    // PENDING/APPROVED/REJECTED/SUSPENDED, ver prisma/schema.prisma). Un valor bindeado como
    // parámetro normal acá falla en runtime (`42883: operator does not exist: "ProfessionalStatus"
    // = text`, Postgres no castea implícito un parámetro tipado text contra un enum); tiene que
    // viajar como literal de texto sin tipo declarado, que Postgres SÍ resuelve solo. Por eso
    // `Prisma.raw` en vez de una interpolación común — seguro acá porque el valor sale de la
    // constante tipada de nuestro propio código, nunca de input de usuario.
    //
    // Bug real que esto corrige: la query anterior tenía hardcodeado `status = 'approved'`
    // (string suelto, minúscula) — no calzaba con ningún valor real del enum, así que
    // `GET /locations/nearby` tiraba 500 contra Postgres real en producción. Ningún test
    // unitario lo detectaba porque todos mockean `$queryRaw`.
    const approvedStatus = Prisma.raw(`'${ProfessionalStatus.APPROVED}'`);
    // T-02 (WORKPLAN platform-hardening-2026-09): `verificationStatus` pasó de texto libre a
    // enum nativo de Postgres — mismo motivo que `approvedStatus` arriba, mismo patrón.
    const verifiedStatus = Prisma.raw(`'${VerificationStatus.VERIFIED}'`);

    // SQL parametrizado (tagged template) usando Haversine Fórmula. La distancia se calcula en una
    // subconsulta y el radio se filtra afuera: un `HAVING` sin `GROUP BY` sobre columnas de la fila
    // falla en Postgres real (42803, DEF-BE-018 -> 500). El argumento de `acos` se acota a [-1, 1]
    // porque el error de punto flotante en puntos coincidentes lo deja en 1.0000000000000002 y
    // `acos` revienta con "input is out of range".
    // La distancia se mide hasta el centro de la celda de la grilla de ofuscación (no hasta la
    // posición exacta): filtrar y ordenar así no revela nada dentro de la celda. La constante
    // viaja como literal porque sale de nuestro propio código.
    const grid = Prisma.raw(String(OBFUSCATION_GRID_DEG));
    return this.prisma.extended.$queryRaw<NearbyProfessionalRow[]>`
      SELECT * FROM (
        SELECT *, (
          6371 * acos(LEAST(1, GREATEST(-1,
            cos(radians(${latitude})) * cos(radians(cell_latitude)) * cos(radians(cell_longitude) - radians(${longitude})) +
            sin(radians(${latitude})) * sin(radians(cell_latitude))
          )))
        ) AS distance
        FROM (
          SELECT *,
            (SELECT c.reference_id FROM categories c WHERE c.id = professionals.category_id) AS category_reference_id,
            ((floor(current_latitude / ${grid}) + 0.5) * ${grid})::float8 AS cell_latitude,
            ((floor(current_longitude / ${grid}) + 0.5) * ${grid})::float8 AS cell_longitude
          FROM professionals
        ) AS cells
        WHERE current_latitude IS NOT NULL
          AND current_longitude IS NOT NULL
          AND status = ${approvedStatus}
          AND verification_status = ${verifiedStatus}
          ${categoryFilter}
          ${availableFilter}
          ${onlineFilter}
      ) AS candidates
      WHERE distance <= ${radius}
      ORDER BY distance ASC, average_rating DESC
      LIMIT ${limit}
    `;
  }
}
