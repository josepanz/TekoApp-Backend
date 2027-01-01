import { applyDecorators } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import {
  CheckoutSessionResponseDTO,
  PaymentStatusResponseDTO,
  PaymentDetailResponseDTO,
  PaymentMethodDetailResponseDTO,
  PaymentSummaryResponseDTO,
  PaymentTrendsResponseDTO,
  ReceivedPaymentResponseDTO,
  ReceivedPaymentsListResponseDTO,
} from '../dtos/response';

export const ApiCreatePayment = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Crear un nuevo pago',
      description:
        'El MONTO lo calcula el servidor (DEF-BE-058): precio acordado del servicio (finalAmount, ' +
        'oferta aceptada o precio fijo) menos el descuento de la promoción indicada en `promotionCode` ' +
        '(aplicada antes con POST /promotions/apply). `amount` es opcional/deprecado: si se envía y no ' +
        'coincide -> 409 PAYMENT_AMOUNT_MISMATCH (details.expectedAmount). La comisión y los impuestos ' +
        'se calculan sobre ese monto. Un pago FAILED o CANCELLED no bloquea crear uno nuevo para el ' +
        'mismo servicio (DEF-BE-055); PENDING/PROCESSING/COMPLETED/PAID/REFUNDED sí (400).',
    }),
    ApiResponse({
      status: 201,
      description: 'Pago creado exitosamente',
      type: PaymentDetailResponseDTO,
    }),
    ApiResponse({
      status: 400,
      description:
        'Ya existe un pago activo o cobrado para este servicio, o medio de pago vencido',
    }),
    ApiResponse({
      status: 409,
      description:
        'Servicio no completado, o errorCode PAYMENT_AMOUNT_MISMATCH / PAYMENT_PROMOTION_NOT_APPLICABLE / ' +
        'PAYMENT_AMOUNT_NOT_PAYABLE / SERVICE_AMOUNT_UNKNOWN',
    }),
  );

export const ApiGetPayments = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Obtener lista de pagos con filtros' }),
    ApiResponse({
      status: 200,
      description: 'Lista de pagos obtenida',
      type: [PaymentDetailResponseDTO],
    }),
  );

export const ApiExportPayments = () =>
  applyDecorators(
    ApiBearerAuth('JWT-auth'),
    ApiOperation({
      summary: 'Exportar pagos a CSV (staff)',
      description: 'Mismos filtros que el listado admin, sin paginar.',
    }),
    ApiResponse({ status: 200, description: 'Archivo CSV de pagos' }),
  );

export const ApiGetMyPayments = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Obtener los pagos propios del usuario autenticado',
    }),
    ApiResponse({
      status: 200,
      description: 'Lista de pagos del usuario autenticado',
      type: [PaymentDetailResponseDTO],
    }),
  );

export const ApiGetPaymentSummary = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Obtener resumen de métricas de pagos' }),
    ApiResponse({
      status: 200,
      description: 'Resumen obtenido',
      type: PaymentSummaryResponseDTO,
    }),
  );

export const ApiGetPaymentTrends = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Obtener tendencias de pagos' }),
    ApiResponse({
      status: 200,
      description: 'Tendencias obtenidas',
      type: PaymentTrendsResponseDTO,
    }),
  );

export const ApiGetPaymentById = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Obtener un pago por ID' }),
    ApiResponse({
      status: 200,
      description: 'Pago encontrado',
      type: PaymentDetailResponseDTO,
    }),
    ApiResponse({ status: 404, description: 'Pago no encontrado' }),
  );

export const ApiUpdatePayment = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Actualizar un pago' }),
    ApiResponse({
      status: 200,
      description: 'Pago actualizado',
      type: PaymentDetailResponseDTO,
    }),
    ApiResponse({
      status: 400,
      description: 'Solo se pueden actualizar pagos pendientes',
    }),
    ApiResponse({
      status: 409,
      description:
        'errorCode PAYMENT_AMOUNT_IMMUTABLE: amount, fee, platformFee, tax, totalAmount y currencyCode ' +
        'no se pueden editar en un pago creado; reembolsar y crear uno nuevo (DEF-BE-050)',
    }),
  );

export const ApiCancelPayment = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Cancelar un pago' }),
    ApiResponse({
      status: 200,
      description: 'Pago cancelado',
      type: PaymentDetailResponseDTO,
    }),
    ApiResponse({
      status: 403,
      description: 'No tienes permisos para cancelar este pago',
    }),
  );

export const ApiRefundPayment = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Reembolsar un pago',
      description:
        'Reembolso agnóstico a la pasarela: si el provider puede (tipo, ventana y primer reembolso) ' +
        'lo ejecuta (refund.method=GATEWAY, COMPLETED). Si no, se registra un reembolso MANUAL ' +
        '(refund.method=MANUAL, status PENDING_MANUAL) con refund.reason = PROVIDER_NO_PARTIAL | ' +
        'PROVIDER_NO_MULTIPLE | OUTSIDE_REFUND_WINDOW | ... hasta que staff lo confirme en ' +
        'POST /admin/payments/:id/refunds/:refundId/confirm. Reglas: parciales consecutivos, nunca ' +
        'por encima del total.',
    }),
    ApiResponse({
      status: 200,
      description: 'Reembolso procesado (campo refund con method y reason)',
      type: PaymentDetailResponseDTO,
    }),
    ApiResponse({
      status: 400,
      description: 'El monto del reembolso excede el disponible',
    }),
  );

export const ApiGetPaymentMethods = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Obtener los métodos de pago propios' }),
    ApiResponse({
      status: 200,
      description: 'Lista de métodos de pago activos del usuario autenticado',
      type: [PaymentMethodDetailResponseDTO],
    }),
  );

export const ApiCreatePaymentMethod = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Crear un método de pago' }),
    ApiResponse({
      status: 201,
      description: 'Método de pago creado',
      type: PaymentMethodDetailResponseDTO,
    }),
  );

export const ApiUpdatePaymentMethod = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Actualizar un método de pago' }),
    ApiResponse({
      status: 200,
      description: 'Método de pago actualizado',
      type: PaymentMethodDetailResponseDTO,
    }),
    ApiResponse({ status: 404, description: 'Método de pago no encontrado' }),
  );

export const ApiDeletePaymentMethod = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Eliminar un método de pago' }),
    ApiResponse({ status: 204, description: 'Método de pago eliminado' }),
    ApiResponse({
      status: 400,
      description: 'No se puede eliminar el único método de pago',
    }),
  );

// `ApiHandleWebhook` removido 2026-09-04 junto con la ruta del webhook (auditoría, Fase A).
// El webhook de Dinelco Checkout traerá su propio decorador de documentación cuando se implemente
// — ver openspec/changes/0014-dinelco-checkout-integration.md.

export const ApiCreateCheckoutSession = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Crear la sesión de checkout embebido de un pago PENDING',
      description:
        'Solo el dueño del pago. Devuelve integrityToken (un solo uso), sessionId, expirationDate, ' +
        'checkoutFormAction (action del form POST con campo JWT hacia el iframe) y checkoutOrigin ' +
        '(validar event.origin del postMessage). Cada llamada crea una sesión nueva. La ' +
        'confirmación real llega por callback y se consulta con GET /payments/:id/status.',
    }),
    ApiResponse({ status: 201, type: CheckoutSessionResponseDTO }),
    ApiResponse({ status: 403, description: 'No es el dueño del pago' }),
    ApiResponse({
      status: 409,
      description: 'errorCode PAYMENT_NOT_PENDING: el pago ya no está PENDING',
    }),
    ApiResponse({
      status: 503,
      description: 'errorCode PAYMENT_GATEWAY_NOT_CONFIGURED',
    }),
    ApiResponse({
      status: 502,
      description:
        'errorCode PAYMENT_GATEWAY_UNAVAILABLE | _UNAUTHORIZED | _REJECTED_REQUEST (504 _TIMEOUT)',
    }),
  );

export const ApiGetPaymentStatus = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Estado liviano de un pago (polling del frontend)',
      description:
        'Dueño o staff. PENDING hasta que la pasarela confirme; COMPLETED o FAILED son terminales. ' +
        'Si el pago sigue PENDING con sesión, verifica contra la pasarela (con throttle de 3 s).',
    }),
    ApiResponse({ status: 200, type: PaymentStatusResponseDTO }),
    ApiResponse({ status: 403, description: 'Ni dueño ni staff' }),
  );

export const ApiListReceivedPayments = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({
      summary: 'Cobros recibidos por el profesional autenticado',
      description: 'Paginado. No incluye datos del pagador.',
    }),
    ApiResponse({ status: 200, type: ReceivedPaymentsListResponseDTO }),
    ApiResponse({ status: 403, description: 'El usuario no es profesional' }),
  );

export const ApiGetReceivedPayment = () =>
  applyDecorators(
    ApiBearerAuth(),
    ApiOperation({ summary: 'Detalle de un cobro propio del profesional' }),
    ApiResponse({ status: 200, type: ReceivedPaymentResponseDTO }),
    ApiResponse({ status: 403, description: 'El usuario no es profesional' }),
    ApiResponse({ status: 404, description: 'Cobro inexistente o ajeno' }),
  );
