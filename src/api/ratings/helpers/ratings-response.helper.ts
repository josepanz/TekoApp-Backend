import { RatingType } from '@prisma/client';
import { RatingDetailResponseDTO } from '../dtos/response';

/**
 * Identidad de quien consulta, para decidir si hay que ocultar al autor de una calificación
 * anónima. `professionalId` es el perfil profesional del viewer si tiene uno (null si no) —
 * necesario porque el autor de una `PROFESSIONAL_TO_CLIENT` se identifica por `professionalId`,
 * no por `userId`.
 */
export interface RatingViewerContext {
  userId: number;
  professionalId: number | null;
  /** Admin/staff (permiso `ratings.audit:read` o `admin:all`) — nunca se le oculta nada. */
  isPrivileged: boolean;
}

export function isAuthor(
  rating: { type: RatingType; userId: number; professionalId: number },
  viewer: RatingViewerContext,
): boolean {
  return rating.type === RatingType.CLIENT_TO_PROFESSIONAL
    ? rating.userId === viewer.userId
    : rating.professionalId === viewer.professionalId;
}

interface RawNamedUser {
  referenceId?: string;
  firstName: string;
  lastName: string;
}

function fullName(user: RawNamedUser | null | undefined): string | null {
  return user ? `${user.firstName} ${user.lastName}` : null;
}

interface RawRating {
  id: number;
  referenceId: string;
  type: RatingType;
  userId: number;
  professionalId: number;
  isAnonymous: boolean;
  serviceId: number | null;
  rating?: unknown;
  review?: string | null;
  criteria?: unknown;
  isReported?: boolean;
  reportReason?: string | null;
  isActive?: boolean;
  createdAt?: Date;
  createdBy?: string | null;
  service?: { referenceId: string } | null;
  user?: RawNamedUser | null;
  professional?: { referenceId?: string; user?: RawNamedUser | null } | null;
  [key: string]: unknown;
}

/**
 * Mapea una calificación cruda de Prisma a su DTO de respuesta: `id`/`referenceId` de la propia
 * calificación se exponen ambos tal cual. `serviceId` sigue siendo el referenceId (UUID) del
 * servicio asociado (o null) — nunca la PK interna — esto es independiente del id/referenceId de
 * la propia calificación.
 *
 * Cuando `isAnonymous` es true y quien consulta (`viewer`) no es ni el autor ni un usuario
 * privilegiado, se oculta (null) el campo que identifica al AUTOR — `userId` si
 * `CLIENT_TO_PROFESSIONAL`, `professionalId` si `PROFESSIONAL_TO_CLIENT` — nunca el campo del
 * calificado, que la otra parte siempre puede ver (es su propia calificación recibida).
 *
 * Tarea 9 (platform-hardening-2026-09, 2026-09-14): agrega `userName`/`professionalName`
 * resueltos desde las relaciones `user`/`professional.user` de Prisma (ya venían incluidas en
 * el query — `ratings-db.service.ts` las traía pero se descartaban acá) — Web las necesita para
 * no mostrar ids crudos en sus tablas admin. Mismo criterio de anonimato que el id: si el id
 * queda en `null`, el nombre también, nunca se filtra la identidad por esta vía. Además, esto
 * deja de filtrar las filas `user`/`professional` COMPLETAS (con email, teléfono, etc.) que
 * `{...rating}` venía copiando tal cual al objeto de respuesta — un `cast` sin
 * `plainToInstance`/`ClassSerializerInterceptor` de por medio no filtra nada solo, así que
 * viajaban enteras aunque el DTO no las declarara (hallazgo colateral, corregido de paso: ver
 * `openspec/decisions.md`).
 */
export function mapRatingToResponse(
  rating: RawRating,
  viewer: RatingViewerContext,
): RatingDetailResponseDTO {
  const hideAuthor =
    rating.isAnonymous && !viewer.isPrivileged && !isAuthor(rating, viewer);
  const hideUser =
    hideAuthor && rating.type === RatingType.CLIENT_TO_PROFESSIONAL;
  const hideProfessional =
    hideAuthor && rating.type !== RatingType.CLIENT_TO_PROFESSIONAL;

  // Lista cerrada de campos (S2-API3): auditoría interna (`checksum`, `changeSignature`,
  // `changedReason`, `lastChanged*`) nunca sale. `createdBy` guarda el id del AUTOR: con la
  // reseña anónima se oculta igual que `userId`/`professionalId` (DEF-BE-063). El motivo del
  // reporte es de moderación: solo lo ve un usuario privilegiado (H-11).
  return {
    referenceId: rating.referenceId,
    userReferenceId: hideUser ? null : (rating.user?.referenceId ?? null),
    userName: hideUser ? null : fullName(rating.user),
    professionalReferenceId: hideProfessional
      ? null
      : (rating.professional?.referenceId ?? null),
    professionalName: hideProfessional
      ? null
      : fullName(rating.professional?.user),
    // El servicio identifica a sus dos partes: en una reseña anónima delataría al autor (H-12).
    serviceId:
      !hideAuthor && rating.service ? rating.service.referenceId : null,
    type: rating.type,
    rating: rating.rating as RatingDetailResponseDTO['rating'],
    review: rating.review ?? null,
    criteria: (rating.criteria ?? null) as RatingDetailResponseDTO['criteria'],
    isAnonymous: rating.isAnonymous,
    isReported: rating.isReported ?? false,
    reportReason: viewer.isPrivileged ? (rating.reportReason ?? null) : null,
    isActive: rating.isActive ?? true,
    createdAt: rating.createdAt,
    createdBy: hideAuthor ? null : (rating.createdBy ?? null),
  };
}

export function mapRatingsToResponse(
  ratings: RawRating[],
  viewer: RatingViewerContext,
): RatingDetailResponseDTO[] {
  return ratings.map((r) => mapRatingToResponse(r, viewer));
}
