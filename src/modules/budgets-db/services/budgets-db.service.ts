import { Injectable } from '@nestjs/common';
import {
  AdditionalBudgetStatus,
  BudgetLineItemSelectionType,
  BudgetLineItemType,
  BudgetOptionKind,
  BudgetOptions,
  Prisma,
  RequestStatus,
  ServiceStatus,
} from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';

const optionInclude = {
  lineItems: { include: { catalogItem: { select: { referenceId: true } } } },
} satisfies Prisma.BudgetOptionsInclude;

export type BudgetOptionWithLineItems = Prisma.BudgetOptionsGetPayload<{
  include: typeof optionInclude;
}>;

const fullContextInclude = {
  lineItems: {
    include: { catalogItem: { select: { referenceId: true, name: true } } },
  },
  serviceRequest: {
    include: {
      service: { include: { category: true } },
      professional: { include: { user: true } },
    },
  },
} satisfies Prisma.BudgetOptionsInclude;

export type BudgetOptionWithFullContext = Prisma.BudgetOptionsGetPayload<{
  include: typeof fullContextInclude;
}>;

export interface BudgetLineItemInput {
  itemType: BudgetLineItemType;
  catalogItemId?: number;
  description: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  selectionType: BudgetLineItemSelectionType;
  alternativeGroup: string | null;
  isSelected: boolean;
}

/** H-06: resultado de la selección del cliente, calculado por el servidor. */
export interface BudgetSelectionInput {
  selectedItemReferenceIds: string[];
  totalPrice: number;
}

function lineItemsCreate(items: BudgetLineItemInput[]) {
  return items.map((item) => ({
    itemType: item.itemType,
    catalogItemId: item.catalogItemId,
    description: item.description,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    subtotal: item.subtotal,
    selectionType: item.selectionType,
    alternativeGroup: item.alternativeGroup,
    isSelected: item.isSelected,
  }));
}

/** Marca en la opción los ítems elegidos (y desmarca el resto) y fija el total calculado. */
async function applySelection(
  tx: Prisma.TransactionClient,
  optionId: number,
  selection: BudgetSelectionInput,
): Promise<void> {
  await tx.budgetLineItems.updateMany({
    where: {
      budgetOptionId: optionId,
      referenceId: { in: selection.selectedItemReferenceIds },
    },
    data: { isSelected: true },
  });
  await tx.budgetLineItems.updateMany({
    where: {
      budgetOptionId: optionId,
      referenceId: { notIn: selection.selectedItemReferenceIds },
    },
    data: { isSelected: false },
  });
  await tx.budgetOptions.update({
    where: { id: optionId },
    data: { totalPrice: selection.totalPrice },
  });
}

export interface BudgetOptionInput {
  label: string;
  description?: string;
  estimatedHours?: number;
  totalPrice: number;
  lineItems: BudgetLineItemInput[];
}

@Injectable()
export class BudgetsDbService {
  constructor(private readonly prisma: PrismaDatasource) {}

  async findByRequestId(
    serviceRequestId: number,
  ): Promise<BudgetOptionWithLineItems[]> {
    return this.prisma.extended.budgetOptions.findMany({
      where: {
        serviceRequestId,
        kind: BudgetOptionKind.PROPOSAL,
        isActive: true,
      },
      include: optionInclude,
      orderBy: { createdAt: 'asc' },
    });
  }

  async findByReferenceId(
    referenceId: string,
  ): Promise<BudgetOptionWithLineItems | null> {
    return this.prisma.extended.budgetOptions.findUnique({
      where: { referenceId },
      include: optionInclude,
    });
  }

  /**
   * Usado por `ContractsService.generateContract()` para armar el `contentSnapshot` — trae en una
   * sola query todo lo que el contrato necesita congelar (servicio, categoría, profesional,
   * cliente, línea de ítems), para no releer `BudgetOptions` en vivo después de creado el
   * contrato.
   */
  async findByReferenceIdWithFullContext(
    referenceId: string,
  ): Promise<BudgetOptionWithFullContext | null> {
    return this.prisma.extended.budgetOptions.findUnique({
      where: { referenceId },
      include: fullContextInclude,
    });
  }

  /**
   * Usado por `ServicesService.completeService()` — si el servicio se aceptó vía una opción de
   * presupuesto (en vez de tarifa por hora), `finalAmount` se alimenta de su `totalPrice`. Ver
   * decisión en `openspec/decisions.md`, Fase 0003.
   */
  async findSelectedOptionForService(
    serviceId: number,
  ): Promise<BudgetOptions | null> {
    return this.prisma.extended.budgetOptions.findFirst({
      where: {
        isSelected: true,
        kind: BudgetOptionKind.PROPOSAL,
        serviceRequest: { serviceId },
      },
    });
  }

  /**
   * Reemplaza el set completo de opciones de una propuesta — borra todas las anteriores y crea
   * las nuevas dentro de la misma transacción. Solo se llama mientras la `ServiceRequests` sigue
   * `PENDING` (validado en el service), así que nunca hay una opción ya seleccionada que preservar.
   */
  async replaceOptionsTransaction(
    serviceRequestId: number,
    createdBy: string,
    options: BudgetOptionInput[],
  ): Promise<BudgetOptionWithLineItems[]> {
    return this.prisma.extended.$transaction(async (tx) => {
      await tx.budgetOptions.deleteMany({ where: { serviceRequestId } });

      const created: BudgetOptionWithLineItems[] = [];
      for (const option of options) {
        const row = await tx.budgetOptions.create({
          data: {
            serviceRequestId,
            label: option.label,
            description: option.description,
            estimatedHours: option.estimatedHours,
            totalPrice: option.totalPrice,
            createdBy,
            lineItems: { create: lineItemsCreate(option.lineItems) },
          },
          include: optionInclude,
        });
        created.push(row);
      }
      return created;
    });
  }

  /**
   * Extiende `ServicesDbService.acceptRequestTransaction` (mismo criterio: `updateMany`
   * condicional para evitar TOCTOU) con el marcado de la opción elegida — todo en una sola
   * transacción, no dos llamadas separadas.
   */
  async selectOptionTransaction(
    optionId: number,
    serviceRequestId: number,
    serviceId: number,
    professionalId: number,
    selection: BudgetSelectionInput,
  ): Promise<number> {
    // DEF-BE-032: la oferta también se transiciona de forma condicional (PENDING -> ACCEPTED) para
    // que un rechazo concurrente no deje al servicio asignado con una oferta REJECTED; si ya no
    // está PENDING se aborta la transacción completa (rollback del cambio del servicio).
    class RequestNoLongerPending extends Error {}
    try {
      return await this.prisma.extended.$transaction(async (tx) => {
        const serviceUpdateResult = await tx.services.updateMany({
          where: { id: serviceId, status: ServiceStatus.PENDING },
          data: { status: ServiceStatus.ACCEPTED, professionalId },
        });
        if (serviceUpdateResult.count === 0) {
          return 0;
        }

        const requestUpdateResult = await tx.serviceRequests.updateMany({
          where: { id: serviceRequestId, status: RequestStatus.PENDING },
          data: { status: RequestStatus.ACCEPTED },
        });
        if (requestUpdateResult.count === 0) {
          throw new RequestNoLongerPending();
        }
        await tx.serviceRequests.updateMany({
          where: {
            serviceId,
            status: RequestStatus.PENDING,
            id: { not: serviceRequestId },
          },
          data: { status: RequestStatus.REJECTED },
        });
        await tx.budgetOptions.updateMany({
          where: { serviceRequestId, id: { not: optionId } },
          data: { isSelected: false },
        });
        await tx.budgetOptions.update({
          where: { id: optionId },
          data: { isSelected: true },
        });
        await applySelection(
          tx as unknown as Prisma.TransactionClient,
          optionId,
          selection,
        );

        return serviceUpdateResult.count;
      });
    } catch (error) {
      if (error instanceof RequestNoLongerPending) return 0;
      throw error;
    }
  }

  // ─── H-06: presupuestos adicionales (después de aceptar el servicio) ─────────────────────────

  async createAdditional(
    serviceId: number,
    createdBy: string,
    option: BudgetOptionInput,
  ): Promise<BudgetOptionWithLineItems> {
    return this.prisma.extended.budgetOptions.create({
      data: {
        serviceId,
        kind: BudgetOptionKind.ADDITIONAL,
        additionalStatus: AdditionalBudgetStatus.PENDING,
        label: option.label,
        description: option.description,
        estimatedHours: option.estimatedHours,
        totalPrice: option.totalPrice,
        createdBy,
        lineItems: { create: lineItemsCreate(option.lineItems) },
      },
      include: optionInclude,
    });
  }

  async findAdditionalByService(
    serviceId: number,
  ): Promise<BudgetOptionWithLineItems[]> {
    return this.prisma.extended.budgetOptions.findMany({
      where: { serviceId, kind: BudgetOptionKind.ADDITIONAL, isActive: true },
      include: optionInclude,
      orderBy: { createdAt: 'asc' },
    });
  }

  /**
   * Responde un adicional de forma condicional (solo si sigue PENDING, evita doble respuesta
   * concurrente). Con `selection` (aceptación) fija los ítems elegidos y el total calculado.
   * Devuelve 0 si ya no estaba pendiente.
   */
  async answerAdditionalTransaction(
    optionId: number,
    status: 'ACCEPTED' | 'REJECTED',
    changedBy: string,
    selection?: BudgetSelectionInput,
  ): Promise<number> {
    return this.prisma.extended.$transaction(async (tx) => {
      const result = await tx.budgetOptions.updateMany({
        where: {
          id: optionId,
          kind: BudgetOptionKind.ADDITIONAL,
          additionalStatus: AdditionalBudgetStatus.PENDING,
        },
        data: {
          additionalStatus: AdditionalBudgetStatus[status],
          isSelected: status === 'ACCEPTED',
          lastChangedAt: new Date(),
          lastChangedBy: changedBy,
        },
      });
      if (result.count === 0) return 0;
      if (selection)
        await applySelection(
          tx as unknown as Prisma.TransactionClient,
          optionId,
          selection,
        );
      return result.count;
    });
  }

  /** Suma de los adicionales ACEPTADOS del servicio (ya con la selección del cliente). */
  async sumAcceptedAdditionalForService(serviceId: number): Promise<number> {
    const result = await this.prisma.extended.budgetOptions.aggregate({
      where: {
        serviceId,
        kind: BudgetOptionKind.ADDITIONAL,
        additionalStatus: AdditionalBudgetStatus.ACCEPTED,
        isActive: true,
      },
      _sum: { totalPrice: true },
    });
    return Number(result._sum.totalPrice ?? 0);
  }

  /** Precio propuesto de la oferta ACEPTADA del servicio (base del cobro sin presupuesto). */
  async findAcceptedOfferPrice(serviceId: number): Promise<number | null> {
    const request = await this.prisma.extended.serviceRequests.findFirst({
      where: { serviceId, status: RequestStatus.ACCEPTED },
      select: { proposedPrice: true },
    });
    return request?.proposedPrice == null
      ? null
      : Number(request.proposedPrice);
  }
}
