import { applyDecorators } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import {
  BudgetOptionInputDTO,
  SelectBudgetItemsRequestDTO,
} from '../dtos/request';
import {
  BudgetOptionResponseDTO,
  BudgetOptionsListResponseDTO,
} from '../dtos/response';

export function ApiReplaceBudgetOptions() {
  return applyDecorators(
    ApiBearerAuth('JWT-auth'),
    ApiOperation({
      summary: 'Reemplazar el set de opciones de presupuesto de una propuesta',
      description:
        'Solo el profesional autor, mientras la solicitud sigue pendiente. totalPrice/subtotal se recalculan server-side.',
    }),
    ApiResponse({ status: 200, type: BudgetOptionsListResponseDTO }),
    ApiResponse({
      status: 400,
      description:
        'Máximo de opciones excedido o ítem de catálogo inexistente.',
    }),
    ApiResponse({
      status: 403,
      description: 'No es el autor de la propuesta.',
    }),
  );
}

export function ApiGetBudgetOptions() {
  return applyDecorators(
    ApiBearerAuth('JWT-auth'),
    ApiOperation({
      summary: 'Listar las opciones de presupuesto de una propuesta',
      description:
        'Cliente dueño del servicio o profesional autor de la propuesta.',
    }),
    ApiResponse({ status: 200, type: BudgetOptionsListResponseDTO }),
  );
}

export function ApiSelectBudgetOption() {
  return applyDecorators(
    ApiBearerAuth('JWT-auth'),
    ApiOperation({
      summary: 'Elegir una opción de presupuesto',
      description:
        'Acepta la propuesta con esa opción — mismo efecto que aceptar una ServiceRequests (competidoras auto-rechazadas). El cliente indica los opcionales y la alternativa de cada grupo; el total lo calcula el servidor.',
    }),
    ApiBody({ type: SelectBudgetItemsRequestDTO, required: false }),
    ApiResponse({ status: 200, type: BudgetOptionResponseDTO }),
    ApiResponse({
      status: 400,
      description:
        'Selección inválida (BUDGET_SELECTION_UNKNOWN_ITEM, BUDGET_SELECTION_MISSING_ALTERNATIVE, BUDGET_SELECTION_MULTIPLE_ALTERNATIVES).',
    }),
    ApiResponse({
      status: 409,
      description: 'El servicio ya no acepta propuestas.',
    }),
  );
}

export function ApiCreateAdditionalBudget() {
  return applyDecorators(
    ApiBearerAuth('JWT-auth'),
    ApiOperation({
      summary: 'Enviar un presupuesto adicional',
      description:
        'Solo el profesional asignado, con el servicio ACCEPTED o IN_PROGRESS (trabajo real encontrado al llegar). Mismo esquema de ítems que las opciones; subtotales y total calculados por el servidor.',
    }),
    ApiBody({ type: BudgetOptionInputDTO }),
    ApiResponse({ status: 201, type: BudgetOptionResponseDTO }),
    ApiResponse({ status: 403, description: 'No es el profesional asignado.' }),
    ApiResponse({
      status: 409,
      description:
        'Estado del servicio no admite adicionales (ADDITIONAL_BUDGET_NOT_ALLOWED).',
    }),
  );
}

export function ApiListAdditionalBudgets() {
  return applyDecorators(
    ApiBearerAuth('JWT-auth'),
    ApiOperation({
      summary: 'Listar los presupuestos adicionales de un servicio',
      description: 'Cliente dueño o profesional asignado.',
    }),
    ApiResponse({ status: 200, type: BudgetOptionsListResponseDTO }),
  );
}

export function ApiAcceptAdditionalBudget() {
  return applyDecorators(
    ApiBearerAuth('JWT-auth'),
    ApiOperation({
      summary: 'Aceptar (total o parcialmente) un presupuesto adicional',
      description:
        'Solo el cliente dueño. Elige opcionales y una alternativa por grupo; el total lo calcula el servidor y se suma al monto final del servicio.',
    }),
    ApiBody({ type: SelectBudgetItemsRequestDTO, required: false }),
    ApiResponse({ status: 200, type: BudgetOptionResponseDTO }),
    ApiResponse({ status: 400, description: 'Selección inválida.' }),
    ApiResponse({ status: 403, description: 'No es el cliente dueño.' }),
    ApiResponse({
      status: 409,
      description: 'Ya respondido (ADDITIONAL_BUDGET_NOT_PENDING).',
    }),
  );
}

export function ApiRejectAdditionalBudget() {
  return applyDecorators(
    ApiBearerAuth('JWT-auth'),
    ApiOperation({
      summary: 'Rechazar un presupuesto adicional',
      description: 'Solo el cliente dueño; el monto del servicio no cambia.',
    }),
    ApiResponse({ status: 200, type: BudgetOptionResponseDTO }),
    ApiResponse({ status: 403, description: 'No es el cliente dueño.' }),
    ApiResponse({ status: 409, description: 'Ya respondido.' }),
  );
}
