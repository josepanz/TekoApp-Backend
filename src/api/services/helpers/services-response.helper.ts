import { RequestStatus, ServiceStatus } from '@prisma/client';
import { obfuscateCoordinates } from '@api/locations/helpers/location-obfuscation.helper';
import {
  ServiceDetailResponseDTO,
  ServiceRequestDetailResponseDTO,
  ServiceUserSummaryResponseDTO,
} from '../dtos/response';

/** `Prisma.Decimal` o número: todo monto/coordenada se devuelve como `number`. */
type DecimalLike = number | { toString(): string };

interface RawUserContact {
  id: number;
  referenceId: string;
  firstName: string;
  lastName: string;
  email?: string;
  phoneNumber?: string | null;
  shareContactInfo?: boolean;
}

interface RawServiceRequest {
  id: number;
  referenceId: string;
  professionalId: number;
  status: RequestStatus;
  proposedPrice?: DecimalLike | null;
  proposedHours?: DecimalLike | null;
  message?: string | null;
  createdAt: Date;
}

export interface RawService {
  id: number;
  referenceId: string;
  userId: number;
  professionalId?: number | null;
  categoryId: number;
  serviceTypeId: number;
  title: string;
  description: string;
  status: ServiceStatus;
  estimatedHours?: DecimalLike | null;
  actualHours?: DecimalLike | null;
  hourlyRate?: DecimalLike | null;
  fixedPrice?: DecimalLike | null;
  totalAmount?: DecimalLike | null;
  finalAmount?: DecimalLike | null;
  latitude: DecimalLike;
  longitude: DecimalLike;
  address: string;
  additionalNotes?: string | null;
  images: string[];
  isUrgent: boolean;
  scheduledAt?: Date | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
  cancelledAt?: Date | null;
  cancellationReason?: string | null;
  createdAt: Date;
  users?: RawUserContact | null;
  professional?: {
    id: number;
    referenceId: string;
    user?: RawUserContact | null;
  } | null;
  category?: {
    id: number;
    name: string;
    slug: string;
    icon?: string | null;
    color?: string | null;
  } | null;
  requests?: RawServiceRequest[];
}

/**
 * Vista con la que se arma la respuesta (S2-API3):
 *  - `full`: cliente dueño, profesional asignado y admin. Dirección y coordenadas exactas; contacto
 *    de cada cuenta si su dueño lo comparte (`shareContactInfo`, tarea 8).
 *  - `marketplace`: profesional aprobado que explora solicitudes abiertas sin estar asignado. Del
 *    cliente solo nombre; dirección reducida a barrio/ciudad y coordenadas aproximadas con la misma
 *    ofuscación de `/locations`.
 */
export type ServiceResponseView =
  | { kind: 'full' }
  | { kind: 'marketplace'; obfuscationSecret: string; now?: Date };

const FULL_VIEW: ServiceResponseView = { kind: 'full' };

function toNumberOrNull(value: DecimalLike | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

/**
 * Resumen del usuario con lista cerrada de campos. `email`/`phoneNumber` no viajan (la clave no
 * existe, no un `null` que confirme que el dato existe) si `withContact` es falso o si el dueño de
 * la cuenta desactivó `shareContactInfo`.
 */
function mapUserSummary(
  user: RawUserContact,
  withContact: boolean,
): ServiceUserSummaryResponseDTO {
  const summary: ServiceUserSummaryResponseDTO = {
    id: user.id,
    referenceId: user.referenceId,
    firstName: user.firstName,
    lastName: user.lastName,
  };
  if (withContact && user.shareContactInfo !== false) {
    summary.email = user.email;
    summary.phoneNumber = user.phoneNumber ?? null;
  }
  return summary;
}

/**
 * Dirección reducida para el marketplace: se descarta el primer tramo (calle y número) y cualquier
 * palabra con dígitos (números de casa, códigos postales). "Av. España 1234, Villa Morra, Asunción"
 * -> "Villa Morra, Asunción". Con un único tramo queda el nombre de la calle sin número.
 */
export function approximateAddress(address: string): string {
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const area = parts.length > 1 ? parts.slice(1) : parts;
  return area
    .map((p) =>
      p
        .split(/\s+/)
        .filter((token) => !/\d/.test(token))
        .join(' '),
    )
    .filter(Boolean)
    .join(', ');
}

function mapRequest(
  request: RawServiceRequest,
  serviceReferenceId: string,
): ServiceRequestDetailResponseDTO {
  return {
    id: request.id,
    referenceId: request.referenceId,
    serviceId: serviceReferenceId,
    professionalId: request.professionalId,
    status: request.status,
    proposedPrice: toNumberOrNull(request.proposedPrice),
    proposedHours: toNumberOrNull(request.proposedHours),
    message: request.message ?? null,
    createdAt: request.createdAt,
  };
}

/**
 * Servicio con lista cerrada de campos. `id` (Int) y `referenceId` (UUID) se exponen ambos: `id` es
 * solo para ordenamiento, `referenceId` es la clave pública real. La fila `Users` nunca viaja
 * entera (documento, estado, `lastLogin`, auditoría, etc.).
 */
export function mapServiceToResponse(
  service: RawService,
  view: ServiceResponseView = FULL_VIEW,
): ServiceDetailResponseDTO {
  const isFull = view.kind === 'full';
  let latitude = Number(service.latitude);
  let longitude = Number(service.longitude);
  if (view.kind === 'marketplace') {
    const approx = obfuscateCoordinates(
      latitude,
      longitude,
      `service:${service.referenceId}`,
      view.obfuscationSecret,
      view.now,
    );
    latitude = approx.latitude;
    longitude = approx.longitude;
  }

  const response: Omit<ServiceDetailResponseDTO, 'users'> &
    Partial<Pick<ServiceDetailResponseDTO, 'users'>> = {
    id: service.id,
    referenceId: service.referenceId,
    userId: service.userId,
    professionalId: service.professionalId ?? null,
    categoryId: service.categoryId,
    serviceTypeId: service.serviceTypeId,
    title: service.title,
    description: service.description,
    status: service.status,
    estimatedHours: toNumberOrNull(service.estimatedHours),
    actualHours: toNumberOrNull(service.actualHours),
    hourlyRate: toNumberOrNull(service.hourlyRate),
    fixedPrice: toNumberOrNull(service.fixedPrice),
    totalAmount: toNumberOrNull(service.totalAmount),
    finalAmount: toNumberOrNull(service.finalAmount),
    latitude,
    longitude,
    address: isFull ? service.address : approximateAddress(service.address),
    isLocationApproximate: !isFull,
    additionalNotes: service.additionalNotes ?? null,
    images: service.images,
    isUrgent: service.isUrgent,
    scheduledAt: service.scheduledAt ?? null,
    startedAt: service.startedAt ?? null,
    completedAt: service.completedAt ?? null,
    cancelledAt: service.cancelledAt ?? null,
    cancellationReason: service.cancellationReason ?? null,
    createdAt: service.createdAt,
  };
  // `createService` devuelve la fila sin relaciones: en ese caso `users` no viaja.
  if (service.users) response.users = mapUserSummary(service.users, isFull);

  if (service.professional !== undefined) {
    response.professional = service.professional
      ? {
          id: service.professional.id,
          referenceId: service.professional.referenceId,
          ...(service.professional.user
            ? { user: mapUserSummary(service.professional.user, isFull) }
            : {}),
        }
      : null;
  }
  if (service.category !== undefined) {
    response.category = service.category
      ? {
          id: service.category.id,
          name: service.category.name,
          slug: service.category.slug,
          icon: service.category.icon ?? null,
          color: service.category.color ?? null,
        }
      : null;
  }
  if (service.requests) {
    response.requests = service.requests.map((r) =>
      mapRequest(r, service.referenceId),
    );
  }
  return response as ServiceDetailResponseDTO;
}

export function mapServicesToResponse(
  services: RawService[],
  view: ServiceResponseView = FULL_VIEW,
): ServiceDetailResponseDTO[] {
  return services.map((s) => mapServiceToResponse(s, view));
}

/**
 * Mapea una solicitud de servicio cruda a su DTO. `id`/`referenceId` de la solicitud se exponen
 * ambos tal cual. `serviceId` sigue siendo el referenceId (UUID) del servicio padre — nunca la PK
 * interna — esto es independiente del id/referenceId de la propia solicitud.
 */
export function mapServiceRequestToResponse(request: {
  id: number;
  referenceId: string;
  serviceId: number;
  service?: { referenceId: string } | null;
  [key: string]: unknown;
}): ServiceRequestDetailResponseDTO {
  const rest: Record<string, unknown> = { ...request };
  delete rest.service;
  rest.serviceId = request.service?.referenceId ?? '';
  return rest as unknown as ServiceRequestDetailResponseDTO;
}

export function mapServiceRequestsToResponse(
  requests: {
    id: number;
    referenceId: string;
    serviceId: number;
    service?: { referenceId: string } | null;
    [key: string]: unknown;
  }[],
): ServiceRequestDetailResponseDTO[] {
  return requests.map((r) => mapServiceRequestToResponse(r));
}
