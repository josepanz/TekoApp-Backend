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
  professional?: { referenceId: string } | null;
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
    user: RawUserContact;
  } | null;
  category?: {
    id: number;
    referenceId: string;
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
    referenceId: request.referenceId,
    serviceId: serviceReferenceId,
    professionalReferenceId: request.professional?.referenceId ?? '',
    status: request.status,
    proposedPrice: toNumberOrNull(request.proposedPrice),
    proposedHours: toNumberOrNull(request.proposedHours),
    message: request.message ?? null,
    createdAt: request.createdAt,
  };
}

/**
 * Servicio con lista cerrada de campos. Solo viajan `referenceId` (UUID): el del servicio y los de
 * sus partes y categoría; nunca los ids internos. La fila `Users` nunca viaja entera (documento,
 * estado, `lastLogin`, auditoría, etc.).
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
    referenceId: service.referenceId,
    userReferenceId: service.users?.referenceId ?? '',
    professionalReferenceId: service.professional?.referenceId ?? null,
    categoryReferenceId: service.category?.referenceId ?? '',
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
          referenceId: service.professional.referenceId,
          user: mapUserSummary(service.professional.user, isFull),
        }
      : null;
  }
  if (service.category !== undefined) {
    response.category = service.category
      ? {
          referenceId: service.category.referenceId,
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

interface RawServiceRequestRow {
  id: number;
  referenceId: string;
  serviceId: number;
  status: RequestStatus;
  proposedPrice?: DecimalLike | null;
  proposedHours?: DecimalLike | null;
  message?: string | null;
  createdAt: Date;
  service?: { referenceId: string } | null;
  professional?: {
    referenceId: string;
    user?: { referenceId: string; firstName: string; lastName: string } | null;
  } | null;
  [key: string]: unknown;
}

/**
 * Mapea una solicitud (oferta) cruda a su DTO con lista cerrada de campos: la propia oferta, el
 * servicio padre (`serviceId` es su referenceId) y el profesional que oferta salen por
 * `referenceId`, nunca por la PK interna.
 */
export function mapServiceRequestToResponse(
  request: RawServiceRequestRow,
): ServiceRequestDetailResponseDTO {
  const response: ServiceRequestDetailResponseDTO = {
    referenceId: request.referenceId,
    serviceId: request.service?.referenceId ?? '',
    professionalReferenceId: request.professional?.referenceId ?? '',
    status: request.status,
    proposedPrice: toNumberOrNull(request.proposedPrice),
    proposedHours: toNumberOrNull(request.proposedHours),
    message: request.message ?? null,
    createdAt: request.createdAt,
  };
  if (request.professional?.user) {
    response.professional = {
      referenceId: request.professional.referenceId,
      user: {
        referenceId: request.professional.user.referenceId,
        firstName: request.professional.user.firstName,
        lastName: request.professional.user.lastName,
      },
    };
  }
  return response;
}

export function mapServiceRequestsToResponse(
  requests: RawServiceRequestRow[],
): ServiceRequestDetailResponseDTO[] {
  return requests.map((r) => mapServiceRequestToResponse(r));
}
