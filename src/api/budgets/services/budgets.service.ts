import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AdditionalBudgetStatus,
  BudgetLineItemSelectionType,
  RequestStatus,
  ServiceStatus,
} from '@prisma/client';
import { BudgetsDbService } from '@modules/budgets-db/services/budgets-db.service';
import { ServicesDbService } from '@modules/services-db/services/services-db.service';
import { MaterialCatalogDbService } from '@modules/material-catalog-db/services/material-catalog-db.service';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';
import { t } from '@common/i18n/i18n.helper';
import {
  BudgetLineItemInputDTO,
  BudgetOptionInputDTO,
  ReplaceBudgetOptionsRequestDTO,
  SelectBudgetItemsRequestDTO,
} from '../dtos/request';
import {
  BudgetOptionInput,
  BudgetOptionWithLineItems,
} from '@modules/budgets-db/services/budgets-db.service';
import {
  BudgetOptionResponseDTO,
  BudgetOptionsListResponseDTO,
} from '../dtos/response';
import {
  mapOptionsToResponse,
  mapOptionToResponse,
} from '../helpers/budgets-response.helper';
import {
  assertValidItemStructure,
  defaultSelectionFlags,
  normalizeGroup,
  resolveSelection,
  roundCurrency,
} from '../helpers/budget-selection.helper';

/** Estados del servicio en los que el profesional asignado puede enviar un adicional. */
const ADDITIONAL_BUDGET_STATUSES = new Set<ServiceStatus>([
  ServiceStatus.ACCEPTED,
  ServiceStatus.IN_PROGRESS,
]);

/** Subtotales y selección por defecto calculados server-side (nunca se confía en el cliente). */
function buildOptionInput(
  option: BudgetOptionInputDTO,
  resolveCatalogId: (item: BudgetLineItemInputDTO) => number | undefined,
): BudgetOptionInput {
  const shaped = option.lineItems.map((item) => {
    const selectionType =
      item.selectionType ?? BudgetLineItemSelectionType.REQUIRED;
    return {
      selectionType,
      alternativeGroup: normalizeGroup(selectionType, item.alternativeGroup),
    };
  });
  assertValidItemStructure(shaped);
  const flags = defaultSelectionFlags(shaped);
  const lineItems = option.lineItems.map((item, index) => ({
    itemType: item.itemType,
    catalogItemId: resolveCatalogId(item),
    description: item.description,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    subtotal: roundCurrency(item.quantity * item.unitPrice),
    selectionType: shaped[index].selectionType,
    alternativeGroup: shaped[index].alternativeGroup,
    isSelected: flags[index],
  }));
  const totalPrice = roundCurrency(
    lineItems
      .filter((item) => item.isSelected)
      .reduce((sum, item) => sum + item.subtotal, 0),
  );
  return {
    label: option.label,
    description: option.description,
    estimatedHours: option.estimatedHours,
    totalPrice,
    lineItems,
  };
}

function selectableItems(option: BudgetOptionWithLineItems) {
  return option.lineItems.map((item) => ({
    referenceId: item.referenceId,
    selectionType: item.selectionType,
    alternativeGroup: item.alternativeGroup,
    subtotal: Number(item.subtotal),
  }));
}

@Injectable()
export class BudgetsService {
  constructor(
    private readonly budgetsDb: BudgetsDbService,
    private readonly servicesDb: ServicesDbService,
    private readonly materialCatalogDb: MaterialCatalogDbService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private async resolveServiceAndRequest(
    serviceReferenceId: string,
    requestReferenceId: string,
  ) {
    const service =
      await this.servicesDb.findServiceByReferenceId(serviceReferenceId);
    if (!service) throw new NotFoundException(t('budgets.SERVICE_NOT_FOUND'));

    const request = await this.servicesDb.findServiceRequestByReferenceId(
      requestReferenceId,
      service.id,
    );
    if (!request) throw new NotFoundException(t('budgets.REQUEST_NOT_FOUND'));

    return { service, request };
  }

  /** Valida que los ítems de catálogo referenciados existan y devuelve el resolvedor de ids. */
  private async loadCatalogResolver(
    options: BudgetOptionInputDTO[],
  ): Promise<(item: BudgetLineItemInputDTO) => number | undefined> {
    const referencedCatalogIds = [
      ...new Set(
        options
          .flatMap((option) => option.lineItems)
          .map((item) => item.catalogItemReferenceId)
          .filter((ref): ref is string => !!ref),
      ),
    ];
    const catalogItems = referencedCatalogIds.length
      ? await this.materialCatalogDb.findManyByReferenceIds(
          referencedCatalogIds,
        )
      : [];
    const catalogById = new Map(
      catalogItems.map((item) => [item.referenceId, item]),
    );
    for (const ref of referencedCatalogIds) {
      if (!catalogById.has(ref)) {
        throw new BadRequestException(t('budgets.CATALOG_ITEM_NOT_FOUND'));
      }
    }
    return (item) =>
      item.catalogItemReferenceId
        ? catalogById.get(item.catalogItemReferenceId).id
        : undefined;
  }

  async replaceOptions(
    serviceReferenceId: string,
    requestReferenceId: string,
    dto: ReplaceBudgetOptionsRequestDTO,
    userId: number,
    createdBy: string,
  ): Promise<BudgetOptionsListResponseDTO> {
    const { service, request } = await this.resolveServiceAndRequest(
      serviceReferenceId,
      requestReferenceId,
    );

    const professional = await this.servicesDb.findProfessionalByUserId(userId);
    if (!professional || request.professionalId !== professional.id) {
      throw new ForbiddenException(t('budgets.ONLY_REQUEST_AUTHOR_CAN_EDIT'));
    }
    if (request.status !== RequestStatus.PENDING) {
      throw new BadRequestException(t('budgets.REQUEST_NOT_EDITABLE'));
    }

    const maxOptions = service.category.maxBudgetOptionsPerRequest;
    if (dto.options.length > maxOptions) {
      throw new BadRequestException(
        t('budgets.MAX_OPTIONS_EXCEEDED', { max: maxOptions }),
      );
    }

    const resolveCatalogId = await this.loadCatalogResolver(dto.options);
    const options = dto.options.map((option) =>
      buildOptionInput(option, resolveCatalogId),
    );

    const created = await this.budgetsDb.replaceOptionsTransaction(
      request.id,
      createdBy,
      options,
    );

    // I-05 (#9, IMPRESCINDIBLE): el cliente no sabe que ya puede revisar opciones a menos que
    // vuelva a abrir la app — avisar después de que la transacción ya commiteó.
    await this.notificationsService.create(
      {
        title: t('budgets.NOTIFICATION_OPTIONS_READY_TITLE'),
        message: t('budgets.NOTIFICATION_OPTIONS_READY_MESSAGE'),
        type: NotificationType.BUDGET_OPTIONS_READY,
        channels: ['in_app', 'push'],
      },
      service.userId,
    );

    return { data: mapOptionsToResponse(created) };
  }

  async listOptions(
    serviceReferenceId: string,
    requestReferenceId: string,
    userId: number,
  ): Promise<BudgetOptionsListResponseDTO> {
    const { service, request } = await this.resolveServiceAndRequest(
      serviceReferenceId,
      requestReferenceId,
    );

    const professional = await this.servicesDb.findProfessionalByUserId(userId);
    const isOwner = service.userId === userId;
    const isAuthor =
      !!professional && request.professionalId === professional.id;
    if (!isOwner && !isAuthor) {
      throw new ForbiddenException(t('budgets.NOT_AUTHORIZED'));
    }

    const options = await this.budgetsDb.findByRequestId(request.id);
    return { data: mapOptionsToResponse(options) };
  }

  async selectOption(
    serviceReferenceId: string,
    requestReferenceId: string,
    optionReferenceId: string,
    userId: number,
    dto: SelectBudgetItemsRequestDTO = {},
  ): Promise<BudgetOptionResponseDTO> {
    const { service, request } = await this.resolveServiceAndRequest(
      serviceReferenceId,
      requestReferenceId,
    );
    if (service.userId !== userId) {
      throw new ForbiddenException(t('budgets.ONLY_CLIENT_CAN_SELECT'));
    }

    const option = await this.budgetsDb.findByReferenceId(optionReferenceId);
    if (!option || option.serviceRequestId !== request.id) {
      throw new NotFoundException(t('budgets.OPTION_NOT_FOUND'));
    }

    // DEF-BE-032: una oferta ya rechazada (o aceptada) no admite que se elija una de sus opciones;
    // antes solo se miraba el estado del servicio, así que elegir una opción de una oferta
    // REJECTED asignaba igual al profesional que el cliente había descartado.
    if (request.status !== RequestStatus.PENDING) {
      throw new ConflictException(t('budgets.NO_LONGER_AVAILABLE'));
    }

    // H-06: el cliente elige opcionales y una alternativa por grupo; el total lo calcula el
    // servidor a partir de los subtotales guardados.
    const selection = resolveSelection(
      selectableItems(option),
      dto.selectedItemReferenceIds,
    );

    const updatedCount = await this.budgetsDb.selectOptionTransaction(
      option.id,
      request.id,
      service.id,
      request.professionalId,
      {
        selectedItemReferenceIds: [...selection.selectedReferenceIds],
        totalPrice: selection.totalPrice,
      },
    );
    if (updatedCount === 0) {
      throw new ConflictException(t('budgets.NO_LONGER_AVAILABLE'));
    }

    // I-05 (#10, IMPRESCINDIBLE): ruta de asignación equivalente a #2 cuando el servicio pasó
    // por presupuestos — avisar al profesional autor de la opción elegida, después del commit.
    const professional = await this.servicesDb.findProfessionalById(
      request.professionalId,
    );
    if (professional) {
      await this.notificationsService.create(
        {
          title: t('budgets.NOTIFICATION_OPTION_SELECTED_TITLE'),
          message: t('budgets.NOTIFICATION_OPTION_SELECTED_MESSAGE'),
          type: NotificationType.BUDGET_OPTION_SELECTED,
          channels: ['in_app', 'push'],
        },
        professional.userId,
      );
    }

    const refreshedOptions = await this.budgetsDb.findByRequestId(request.id);
    const selected = refreshedOptions.find(
      (o) => o.referenceId === optionReferenceId,
    );
    if (!selected) throw new NotFoundException(t('budgets.OPTION_NOT_FOUND'));
    return mapOptionToResponse(selected);
  }

  // ─── H-06: presupuestos adicionales ───────────────────────────────────────────────────────────

  private async findServiceOr404(serviceReferenceId: string) {
    const service =
      await this.servicesDb.findServiceByReferenceId(serviceReferenceId);
    if (!service) throw new NotFoundException(t('budgets.SERVICE_NOT_FOUND'));
    return service;
  }

  private async isAssignedProfessional(
    service: { professionalId: number | null },
    userId: number,
  ): Promise<boolean> {
    if (service.professionalId == null) return false;
    const professional = await this.servicesDb.findProfessionalByUserId(userId);
    return !!professional && professional.id === service.professionalId;
  }

  async createAdditionalBudget(
    serviceReferenceId: string,
    dto: BudgetOptionInputDTO,
    userId: number,
    createdBy: string,
  ): Promise<BudgetOptionResponseDTO> {
    const service = await this.findServiceOr404(serviceReferenceId);
    if (!(await this.isAssignedProfessional(service, userId))) {
      throw new ForbiddenException(
        t('budgets.ONLY_ASSIGNED_PROFESSIONAL_CAN_SEND_ADDITIONAL'),
      );
    }
    if (!ADDITIONAL_BUDGET_STATUSES.has(service.status)) {
      throw new ConflictException({
        message: t('budgets.ADDITIONAL_NOT_ALLOWED_IN_STATUS'),
        errorCode: 'ADDITIONAL_BUDGET_NOT_ALLOWED',
      });
    }

    const resolveCatalogId = await this.loadCatalogResolver([dto]);
    const created = await this.budgetsDb.createAdditional(
      service.id,
      createdBy,
      buildOptionInput(dto, resolveCatalogId),
    );

    await this.notificationsService.create(
      {
        title: t('budgets.NOTIFICATION_ADDITIONAL_SENT_TITLE'),
        message: t('budgets.NOTIFICATION_ADDITIONAL_SENT_MESSAGE'),
        type: NotificationType.BUDGET_ADDITIONAL_SENT,
        channels: ['in_app', 'push'],
      },
      service.userId,
    );

    return mapOptionToResponse(created);
  }

  async listAdditionalBudgets(
    serviceReferenceId: string,
    userId: number,
  ): Promise<BudgetOptionsListResponseDTO> {
    const service = await this.findServiceOr404(serviceReferenceId);
    const isOwner = service.userId === userId;
    if (!isOwner && !(await this.isAssignedProfessional(service, userId))) {
      throw new ForbiddenException(t('budgets.NOT_AUTHORIZED'));
    }
    const options = await this.budgetsDb.findAdditionalByService(service.id);
    return { data: mapOptionsToResponse(options) };
  }

  private async loadAdditionalForClient(
    serviceReferenceId: string,
    budgetReferenceId: string,
    userId: number,
  ) {
    const service = await this.findServiceOr404(serviceReferenceId);
    if (service.userId !== userId) {
      throw new ForbiddenException(
        t('budgets.ONLY_CLIENT_CAN_ANSWER_ADDITIONAL'),
      );
    }
    const option = await this.budgetsDb.findByReferenceId(budgetReferenceId);
    if (!option || option.serviceId !== service.id) {
      throw new NotFoundException(t('budgets.OPTION_NOT_FOUND'));
    }
    if (
      option.additionalStatus !== AdditionalBudgetStatus.PENDING ||
      !ADDITIONAL_BUDGET_STATUSES.has(service.status)
    ) {
      throw new ConflictException({
        message: t('budgets.ADDITIONAL_ALREADY_ANSWERED'),
        errorCode: 'ADDITIONAL_BUDGET_NOT_PENDING',
      });
    }
    return { service, option };
  }

  private async notifyAdditionalAnswered(
    professionalId: number | null,
    accepted: boolean,
  ): Promise<void> {
    if (professionalId == null) return;
    const professional =
      await this.servicesDb.findProfessionalById(professionalId);
    if (!professional) return;
    await this.notificationsService.create(
      {
        title: t(
          accepted
            ? 'budgets.NOTIFICATION_ADDITIONAL_ACCEPTED_TITLE'
            : 'budgets.NOTIFICATION_ADDITIONAL_REJECTED_TITLE',
        ),
        message: t(
          accepted
            ? 'budgets.NOTIFICATION_ADDITIONAL_ACCEPTED_MESSAGE'
            : 'budgets.NOTIFICATION_ADDITIONAL_REJECTED_MESSAGE',
        ),
        type: NotificationType.BUDGET_ADDITIONAL_ANSWERED,
        channels: ['in_app', 'push'],
      },
      professional.userId,
    );
  }

  async acceptAdditionalBudget(
    serviceReferenceId: string,
    budgetReferenceId: string,
    dto: SelectBudgetItemsRequestDTO,
    userId: number,
    changedBy: string,
  ): Promise<BudgetOptionResponseDTO> {
    const { service, option } = await this.loadAdditionalForClient(
      serviceReferenceId,
      budgetReferenceId,
      userId,
    );
    const selection = resolveSelection(
      selectableItems(option),
      dto.selectedItemReferenceIds,
    );
    const updated = await this.budgetsDb.answerAdditionalTransaction(
      option.id,
      'ACCEPTED',
      changedBy,
      {
        selectedItemReferenceIds: [...selection.selectedReferenceIds],
        totalPrice: selection.totalPrice,
      },
    );
    if (updated === 0) {
      throw new ConflictException({
        message: t('budgets.ADDITIONAL_ALREADY_ANSWERED'),
        errorCode: 'ADDITIONAL_BUDGET_NOT_PENDING',
      });
    }
    await this.notifyAdditionalAnswered(service.professionalId, true);
    return mapOptionToResponse(
      await this.budgetsDb.findByReferenceId(budgetReferenceId),
    );
  }

  async rejectAdditionalBudget(
    serviceReferenceId: string,
    budgetReferenceId: string,
    userId: number,
    changedBy: string,
  ): Promise<BudgetOptionResponseDTO> {
    const { service, option } = await this.loadAdditionalForClient(
      serviceReferenceId,
      budgetReferenceId,
      userId,
    );
    const updated = await this.budgetsDb.answerAdditionalTransaction(
      option.id,
      'REJECTED',
      changedBy,
    );
    if (updated === 0) {
      throw new ConflictException({
        message: t('budgets.ADDITIONAL_ALREADY_ANSWERED'),
        errorCode: 'ADDITIONAL_BUDGET_NOT_PENDING',
      });
    }
    await this.notifyAdditionalAnswered(service.professionalId, false);
    return mapOptionToResponse(
      await this.budgetsDb.findByReferenceId(budgetReferenceId),
    );
  }
}
