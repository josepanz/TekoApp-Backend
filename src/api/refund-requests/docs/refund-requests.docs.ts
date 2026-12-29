import { applyDecorators, Type } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import {
  AdminRefundRequestResponseDTO,
  AdminRefundRequestsListResponseDTO,
  RefundRequestResponseDTO,
  RefundRequestsListResponseDTO,
} from '../dtos/response';

const doc = (
  summary: string,
  type: Type<unknown>,
  status = 200,
  errors: Record<number, string> = {},
) =>
  applyDecorators(
    ApiBearerAuth('JWT-auth'),
    ApiOperation({ summary }),
    ApiResponse({ status, type }),
    ...Object.entries(errors).map(([code, description]) =>
      ApiResponse({ status: Number(code), description }),
    ),
  );

const NOT_FOUND = 'No existe o no es del usuario.';
const NOT_PENDING = 'Ya no está pendiente o se está procesando.';

export const ApiCreateRefundRequest = () =>
  doc(
    'Solicitar el reembolso de un pago propio',
    RefundRequestResponseDTO,
    201,
    {
      400: 'Pago no reembolsable o monto mayor al saldo.',
      404: NOT_FOUND,
      409: 'El pago ya tiene una solicitud pendiente.',
    },
  );

export const ApiListMyRefundRequests = () =>
  doc('Mis solicitudes de reembolso', RefundRequestsListResponseDTO);

export const ApiCancelRefundRequest = () =>
  doc(
    'Cancelar una solicitud propia pendiente',
    RefundRequestResponseDTO,
    200,
    { 404: NOT_FOUND, 409: NOT_PENDING },
  );

export const ApiListRefundRequests = () =>
  doc('Solicitudes de reembolso (staff)', AdminRefundRequestsListResponseDTO);

export const ApiGetRefundRequest = () =>
  doc('Detalle de una solicitud (staff)', AdminRefundRequestResponseDTO, 200, {
    404: 'No existe.',
  });

export const ApiApproveRefundRequest = () =>
  doc('Aprobar y ejecutar el reembolso', AdminRefundRequestResponseDTO, 200, {
    400: 'El monto supera el saldo.',
    404: 'No existe.',
    409: NOT_PENDING,
  });

export const ApiRejectRefundRequest = () =>
  doc('Rechazar la solicitud', AdminRefundRequestResponseDTO, 200, {
    404: 'No existe.',
    409: NOT_PENDING,
  });
