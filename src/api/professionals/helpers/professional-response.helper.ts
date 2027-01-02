import { ProfessionalWithRelations } from '@modules/professionals-db/types/professionals-db.type';
import { obfuscateCoordinates } from '@api/locations/helpers/location-obfuscation.helper';
import { ProfessionalDetailResponseDTO } from '../dtos/response';

/**
 * Qué puede ver quien consulta un perfil profesional:
 *  - `includeContact`: email/teléfono del dueño del perfil (el propio profesional, gestión, o un
 *    cliente con un servicio en curso con él si el profesional comparte su contacto).
 *  - `includeAccountState`: si la cuenta está activa y el motivo de la última suspensión/rechazo.
 *  - `exactLocation`: coordenada exacta (mismo criterio que `GET /locations/professional/:ref`);
 *    si es `false` se devuelve la posición ofuscada de `/locations`.
 */
export interface ProfessionalViewOptions {
  includeContact: boolean;
  /** `isActive` y `changedReason` (motivo de la última transición): solo el propio profesional y gestión. */
  includeAccountState: boolean;
  exactLocation: boolean;
  obfuscationSecret: string;
  avatarUrl: string | null;
  now?: Date;
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

function mapLocation(
  professional: ProfessionalWithRelations,
  options: ProfessionalViewOptions,
): Pick<
  ProfessionalDetailResponseDTO,
  'currentLatitude' | 'currentLongitude' | 'isLocationApproximate'
> {
  const latitude = toNumberOrNull(professional.currentLatitude);
  const longitude = toNumberOrNull(professional.currentLongitude);
  if (latitude === null || longitude === null) {
    return {
      currentLatitude: null,
      currentLongitude: null,
      isLocationApproximate: false,
    };
  }
  if (options.exactLocation) {
    return {
      currentLatitude: latitude,
      currentLongitude: longitude,
      isLocationApproximate: false,
    };
  }
  const approx = obfuscateCoordinates(
    latitude,
    longitude,
    professional.id,
    options.obfuscationSecret,
    options.now,
  );
  return {
    currentLatitude: approx.latitude,
    currentLongitude: approx.longitude,
    isLocationApproximate: true,
  };
}

/**
 * Perfil profesional con lista cerrada de campos (S2-API3): la fila `Users` y los campos internos
 * de `Professionals` (`userId`, auditoría, `checksum`, `isActive`, etc.) nunca se copian enteros.
 */
export function mapProfessionalToResponse(
  professional: ProfessionalWithRelations,
  options: ProfessionalViewOptions,
): ProfessionalDetailResponseDTO {
  const { user, category } = professional;
  return {
    id: professional.id,
    referenceId: professional.referenceId,
    categoryId: professional.categoryId,
    description: professional.description,
    hourlyRate: Number(professional.hourlyRate),
    fixedRate: toNumberOrNull(professional.fixedRate),
    skills: professional.skills,
    certifications: professional.certifications,
    yearsOfExperience: professional.yearsOfExperience,
    status: professional.status,
    isAvailable: professional.isAvailable,
    isOnline: professional.isOnline,
    verificationStatus: professional.verificationStatus,
    requiredDocumentsVerified: professional.requiredDocumentsVerified,
    ...mapLocation(professional, options),
    lastLocationUpdate: professional.lastLocationUpdate,
    totalServices: professional.totalServices,
    averageRating: Number(professional.averageRating),
    totalRatings: professional.totalRatings,
    createdAt: professional.createdAt,
    user: {
      referenceId: user.referenceId,
      firstName: user.firstName,
      lastName: user.lastName,
      avatarUrl: options.avatarUrl,
      ...(options.includeContact
        ? { email: user.email, phoneNumber: user.phoneNumber }
        : {}),
    },
    ...(options.includeAccountState
      ? {
          isActive: professional.isActive,
          changedReason: professional.changedReason,
        }
      : {}),
    category: {
      id: category.id,
      name: category.name,
      slug: category.slug,
      icon: category.icon,
      color: category.color,
    },
  };
}
