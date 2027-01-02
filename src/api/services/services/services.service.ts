import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import {
  Prisma,
  ProfessionalStatus,
  ServiceStatus,
  RequestStatus,
} from '@prisma/client';
import { gridAlignedRadiusBox } from '@api/locations/helpers/location-obfuscation.helper';
import { ServicesDbService } from '@modules/services-db/services/services-db.service';
import { ServiceProgressDbService } from '@modules/service-progress-db/services/service-progress-db.service';
import { BudgetsDbService } from '@modules/budgets-db/services/budgets-db.service';
import { StorageAccessDbService } from '@modules/storage-access-db/services/storage-access-db.service';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { CreateServiceRequestDTO } from '../dtos/request/create-service.request.dto';
import { UpdateServiceRequestDTO } from '../dtos/request/update-service.request.dto';
import { CreateServiceRequestRequestDTO } from '../dtos/request/create-service-request.request.dto';
import { RespondServiceRequestRequestDTO } from '../dtos/request/respond-service-request.request.dto';
import { GetServicesListQueryDTO } from '../dtos/request/get-services-list.query.dto';
import {
  ServiceDetailResponseDTO,
  ServicesListResponseDTO,
  ServiceRequestDetailResponseDTO,
  ServiceRequestsListResponseDTO,
  ServiceStatsResponseDTO,
} from '../dtos/response';
import {
  mapServiceToResponse,
  mapServicesToResponse,
  mapServiceRequestToResponse,
  mapServiceRequestsToResponse,
  ServiceResponseView,
} from '../helpers/services-response.helper';
import { ConfigService } from '@nestjs/config';
import { resolveLocationObfuscationSecret } from '@api/locations/helpers/location-obfuscation.helper';

import { t } from '@common/i18n/i18n.helper';
const CANCELLABLE = new Set<ServiceStatus>([
  ServiceStatus.PENDING,
  ServiceStatus.ACCEPTED,
]);

type ServiceEntity = NonNullable<
  Awaited<ReturnType<ServicesDbService['findServiceByReferenceId']>>
>;

/** Quién consulta: id de `Users` y permisos del JWT (admin:all ve todo). */
export interface ServiceViewer {
  id: number;
  permissions?: string[];
}

@Injectable()
export class ServicesService {
  constructor(
    private readonly db: ServicesDbService,
    private readonly serviceProgressDb: ServiceProgressDbService,
    private readonly budgetsDb: BudgetsDbService,
    private readonly notificationsService: NotificationsService,
    private readonly storageAccessDb: StorageAccessDbService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Vista de marketplace (S2-API3): un profesional que explora solicitudes abiertas sin estar
   * asignado ve del cliente solo el nombre, la dirección reducida y coordenadas aproximadas.
   */
  private marketplaceView(): ServiceResponseView {
    return {
      kind: 'marketplace',
      obfuscationSecret: resolveLocationObfuscationSecret(this.configService),
    };
  }

  /** Admin ve todo completo; el resto de quienes exploran, la vista de marketplace. */
  private browseView(viewer?: ServiceViewer): ServiceResponseView {
    return viewer && this.isAdmin(viewer)
      ? { kind: 'full' }
      : this.marketplaceView();
  }

  /** Las fotos se adjuntan por key: solo subidas propias nuevas (ver `findNonAttachableImageKeys`). */
  private async assertAttachableImages(
    images: string[] | undefined,
    alreadyAttached: string[] = [],
  ): Promise<void> {
    if (!images?.length) return;
    const rejected = await this.storageAccessDb.findNonAttachableImageKeys(
      images,
      alreadyAttached,
    );
    if (rejected.length > 0) {
      throw new BadRequestException(t('uploads.IMAGE_KEY_NOT_ATTACHABLE'));
    }
  }

  /**
   * Resuelve el UUID público (referenceId, recibido en la URL) a la entidad completa con su PK
   * interna (Int). Lanza NotFound si no existe. Todas las operaciones internas (updates, checks de
   * ownership, relaciones) usan `.id` numérico; el response nunca expone ese id.
   */
  private async getServiceEntityByRef(
    referenceId: string,
  ): Promise<ServiceEntity> {
    const service = await this.db.findServiceByReferenceId(referenceId);
    if (!service) throw new NotFoundException(t('services.NOT_FOUND'));
    return service;
  }

  /**
   * Solo un profesional APPROVED y activo puede aceptar o ofertar: sin este chequeo un profesional
   * PENDING, rechazado o suspendido (DEF-BE-022) seguía operando en el marketplace.
   */
  private assertProfessionalCanOperate(professional: {
    status: ProfessionalStatus;
    isActive: boolean;
  }): void {
    if (
      professional.status !== ProfessionalStatus.APPROVED ||
      !professional.isActive
    ) {
      throw new ForbiddenException(t('services.PROFESSIONAL_NOT_APPROVED'));
    }
  }

  private isAdmin(viewer: ServiceViewer): boolean {
    return viewer.permissions?.includes(PERMISSIONS.ADMIN.ALL) ?? false;
  }

  /** Profesional APPROVED y activo (el único perfil que explora el marketplace), o null. */
  private async findOperatingProfessional(viewer: ServiceViewer) {
    const professional = await this.db.findProfessionalByUserId(viewer.id);
    return professional &&
      professional.status === ProfessionalStatus.APPROVED &&
      professional.isActive
      ? professional
      : null;
  }

  /**
   * Autorización de lectura (DEF-BE-021): un servicio lo ve su cliente, el profesional asignado, un
   * admin, o cualquier profesional aprobado mientras esté PENDING (marketplace: necesita ver la
   * solicitud para ofertar). Cualquier otro usuario autenticado recibe 403.
   */
  private async assertCanViewService(
    service: ServiceEntity,
    viewer: ServiceViewer,
  ): Promise<void> {
    if (this.isAdmin(viewer) || service.userId === viewer.id) return;
    const professional = await this.findOperatingProfessional(viewer);
    if (
      professional &&
      (service.professionalId === professional.id ||
        service.status === ServiceStatus.PENDING)
    ) {
      return;
    }
    throw new ForbiddenException(t('services.UNAUTHORIZED_VIEW'));
  }

  /** Explorar el marketplace (listado/cercanos): admin o profesional aprobado. */
  private async assertCanBrowseMarketplace(
    viewer: ServiceViewer,
  ): Promise<void> {
    if (this.isAdmin(viewer)) return;
    if (!(await this.findOperatingProfessional(viewer))) {
      throw new ForbiddenException(t('services.UNAUTHORIZED_BROWSE'));
    }
  }

  /** La categoría llega por `referenceId`; la tabla guarda el id interno. 404 si no existe. */
  private async resolveCategoryId(
    categoryReferenceId: string,
  ): Promise<number> {
    const category =
      await this.db.findCategoryByReferenceId(categoryReferenceId);
    if (!category)
      throw new NotFoundException(t('services.CATEGORY_NOT_FOUND'));
    return category.id;
  }

  async createService(
    dto: CreateServiceRequestDTO,
    userId: number,
  ): Promise<ServiceDetailResponseDTO> {
    const categoryId = await this.resolveCategoryId(dto.categoryReferenceId);
    await this.assertAttachableImages(dto.images);

    const created = await this.db.createService({
      userId,
      title: dto.title,
      description: dto.description,
      categoryId,
      serviceTypeId: dto.serviceTypeId,
      estimatedHours: dto.estimatedHours,
      hourlyRate: dto.hourlyRate,
      fixedPrice: dto.fixedPrice,
      latitude: dto.latitude,
      longitude: dto.longitude,
      address: dto.address,
      additionalNotes: dto.additionalNotes,
      images: dto.images ?? [],
      isUrgent: dto.isUrgent ?? false,
      scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
      status: ServiceStatus.PENDING,
    });
    return mapServiceToResponse(created);
  }

  async getServices(
    filters: GetServicesListQueryDTO,
    viewer: ServiceViewer,
  ): Promise<ServicesListResponseDTO> {
    await this.assertCanBrowseMarketplace(viewer);
    const where: Prisma.ServicesWhereInput = {};
    // Un no-admin solo explora solicitudes abiertas: nunca los servicios ya asignados de otros.
    if (this.isAdmin(viewer)) {
      if (filters.status) where.status = filters.status;
    } else {
      where.status = ServiceStatus.PENDING;
    }
    if (filters.categoryReferenceId)
      where.category = { referenceId: filters.categoryReferenceId };

    if (filters.latitude && filters.longitude && filters.radius) {
      const box = gridAlignedRadiusBox(
        filters.latitude,
        filters.longitude,
        filters.radius,
      );
      where.latitude = box.latitude;
      where.longitude = box.longitude;
    }

    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 10;

    const [services, total] = await this.db.findManyWithCount(
      where,
      page,
      pageSize,
    );

    return {
      data: mapServicesToResponse(services, this.browseView(viewer)),
      pagination: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async getNearbyServices(
    latitude: number,
    longitude: number,
    radius = 10,
    categoryReferenceId?: string,
    viewer?: ServiceViewer,
  ): Promise<ServiceDetailResponseDTO[]> {
    if (viewer) await this.assertCanBrowseMarketplace(viewer);
    const box = gridAlignedRadiusBox(latitude, longitude, radius);

    const where: Prisma.ServicesWhereInput = {
      status: ServiceStatus.PENDING,
      latitude: box.latitude,
      longitude: box.longitude,
    };
    if (categoryReferenceId)
      where.category = { referenceId: categoryReferenceId };

    const services = await this.db.findNearby(where);
    return mapServicesToResponse(services, this.browseView(viewer));
  }

  /** Lectura autorizada (endpoint GET /services/:id). */
  async getServiceById(
    id: string,
    viewer: ServiceViewer,
  ): Promise<ServiceDetailResponseDTO> {
    const service = await this.getServiceEntityByRef(id);
    await this.assertCanViewService(service, viewer);
    if (this.isAdmin(viewer) || service.userId === viewer.id) {
      return mapServiceToResponse(service);
    }
    // Un profesional solo ve su propia oferta, igual que en GET /services/:id/requests (DEF-BE-053).
    const professional = await this.findOperatingProfessional(viewer);
    const isAssigned =
      professional !== null && service.professionalId === professional.id;
    return mapServiceToResponse(
      {
        ...service,
        requests: (service.requests ?? []).filter(
          (r) => professional !== null && r.professionalId === professional.id,
        ),
      },
      isAssigned ? { kind: 'full' } : this.marketplaceView(),
    );
  }

  /** Respuesta de un servicio ya autorizado por la operación que lo llama (sin chequeo de lectura). */
  private async getServiceResponse(
    id: string,
  ): Promise<ServiceDetailResponseDTO> {
    const service = await this.getServiceEntityByRef(id);
    return mapServiceToResponse(service);
  }

  async updateService(
    id: string,
    dto: UpdateServiceRequestDTO,
    userId: number,
  ): Promise<ServiceDetailResponseDTO> {
    const service = await this.getServiceEntityByRef(id);

    if (service.userId !== userId && service.professionalId !== null) {
      const professional =
        service.professionalId != null
          ? await this.db.findProfessionalById(service.professionalId)
          : null;
      if (!professional || professional.userId !== userId) {
        throw new ForbiddenException(t('services.UNAUTHORIZED_UPDATE'));
      }
    } else if (service.userId !== userId) {
      throw new ForbiddenException(t('services.UNAUTHORIZED_UPDATE'));
    }

    if (!CANCELLABLE.has(service.status)) {
      throw new ConflictException(t('services.CANNOT_UPDATE_IN_STATUS'));
    }
    this.assertPriceNotChangedAfterAccept(service, dto);
    await this.assertAttachableImages(dto.images, service.images);

    const { categoryReferenceId, ...fields } = dto;
    const updatedCount = await this.db.updateServiceConditional(
      service.id,
      Array.from(CANCELLABLE),
      categoryReferenceId
        ? {
            ...fields,
            categoryId: await this.resolveCategoryId(categoryReferenceId),
          }
        : fields,
    );
    if (updatedCount === 0) {
      throw new ConflictException(t('services.STATUS_CHANGED_BEFORE_UPDATE'));
    }
    return this.getServiceResponse(id);
  }

  /**
   * H-06: una vez aceptado el servicio, nadie (cliente ni profesional asignado) cambia los montos
   * pactados por `PUT /services/:id`; el monto solo se ajusta con un presupuesto adicional
   * aceptado por el cliente. Reenviar el mismo valor no es un cambio (formularios completos).
   */
  private assertPriceNotChangedAfterAccept(
    service: {
      status: ServiceStatus;
      hourlyRate: Prisma.Decimal | null;
      fixedPrice: Prisma.Decimal | null;
    },
    dto: UpdateServiceRequestDTO,
  ): void {
    if (service.status === ServiceStatus.PENDING) return;
    const changed = (
      incoming: number | null | undefined,
      current: Prisma.Decimal | null,
    ): boolean => {
      if (incoming === undefined) return false;
      if (incoming === null || current === null) {
        return incoming !== null || current !== null;
      }
      return Number(incoming) !== Number(current);
    };
    if (
      changed(dto.hourlyRate, service.hourlyRate) ||
      changed(dto.fixedPrice, service.fixedPrice)
    ) {
      throw new ConflictException({
        message: t('services.PRICE_LOCKED'),
        errorCode: 'SERVICE_PRICE_LOCKED',
      });
    }
  }

  async cancelService(
    id: string,
    reason: string,
    userId: number,
  ): Promise<ServiceDetailResponseDTO> {
    const service = await this.getServiceEntityByRef(id);

    if (!CANCELLABLE.has(service.status)) {
      throw new ConflictException(t('services.CANNOT_CANCEL_IN_STATUS'));
    }

    const isProfessionalOwner = service.professionalId
      ? await this.db
          .findProfessionalById(service.professionalId)
          .then((p) => p?.userId === userId)
      : false;

    if (service.userId !== userId && !isProfessionalOwner) {
      throw new ForbiddenException(t('services.UNAUTHORIZED_CANCEL'));
    }

    const updatedCount = await this.db.updateServiceConditional(
      service.id,
      Array.from(CANCELLABLE),
      {
        status: ServiceStatus.CANCELLED,
        cancelledAt: new Date(),
        cancellationReason: reason,
      },
    );
    if (updatedCount === 0) {
      throw new ConflictException(t('services.STATUS_CHANGED_BEFORE_CANCEL'));
    }

    // I-05 (#8, IMPRESCINDIBLE): avisar a la contraparte de quien canceló — después de
    // confirmar la transición (updatedCount > 0), nunca antes.
    if (isProfessionalOwner) {
      await this.notificationsService.create(
        {
          title: t('services.NOTIFICATION_CANCELLED_BY_PROFESSIONAL_TITLE'),
          message: t('services.NOTIFICATION_CANCELLED_BY_PROFESSIONAL_MESSAGE'),
          type: NotificationType.SERVICE_CANCELLED,
          channels: ['in_app', 'push'],
        },
        service.userId,
      );
    } else if (service.professionalId) {
      const professional = await this.db.findProfessionalById(
        service.professionalId,
      );
      if (professional) {
        await this.notificationsService.create(
          {
            title: t('services.NOTIFICATION_CANCELLED_BY_CLIENT_TITLE'),
            message: t('services.NOTIFICATION_CANCELLED_BY_CLIENT_MESSAGE'),
            type: NotificationType.SERVICE_CANCELLED,
            channels: ['in_app', 'push'],
          },
          professional.userId,
        );
      }
    }

    return this.getServiceResponse(id);
  }

  async acceptService(
    id: string,
    userId: number,
  ): Promise<ServiceDetailResponseDTO> {
    const service = await this.getServiceEntityByRef(id);
    if (service.status !== ServiceStatus.PENDING) {
      throw new ConflictException(t('services.CANNOT_BE_ACCEPTED_IN_STATUS'));
    }
    // `userId` es el id de `Users` (JWT) — se resuelve al `Professionals.id` correspondiente
    // antes de usarlo, igual que ya hacen `getMyServices`/`getDashboardStats` en este mismo
    // service. Antes se pasaba `req.user.id` directo como si ya fuera `Professionals.id`.
    const professional = await this.db.findProfessionalByUserId(userId);
    if (!professional)
      throw new ForbiddenException(t('services.USER_NOT_PROFESSIONAL'));
    this.assertProfessionalCanOperate(professional);

    const updatedCount = await this.db.updateServiceConditional(
      service.id,
      [ServiceStatus.PENDING],
      { status: ServiceStatus.ACCEPTED, professionalId: professional.id },
    );
    if (updatedCount === 0) {
      throw new ConflictException(t('services.NO_LONGER_PENDING'));
    }

    // I-05 (#5, IMPRESCINDIBLE): el cliente no sabe que ya tiene un profesional asignado a
    // menos que vuelva a abrir la app — avisar después de confirmar la transición.
    await this.notificationsService.create(
      {
        title: t('services.NOTIFICATION_SERVICE_ACCEPTED_TITLE'),
        message: t('services.NOTIFICATION_SERVICE_ACCEPTED_MESSAGE'),
        type: NotificationType.SERVICE_ACCEPTED,
        channels: ['in_app', 'push'],
      },
      service.userId,
    );

    return this.getServiceResponse(id);
  }

  async startService(
    id: string,
    userId: number,
  ): Promise<ServiceDetailResponseDTO> {
    const service = await this.getServiceEntityByRef(id);
    const professional = await this.db.findProfessionalByUserId(userId);
    if (!professional || service.professionalId !== professional.id) {
      throw new ForbiddenException(
        t('services.ONLY_ASSIGNED_PROFESSIONAL_CAN_START'),
      );
    }
    if (service.status !== ServiceStatus.ACCEPTED) {
      throw new ConflictException(t('services.CANNOT_BE_STARTED_IN_STATUS'));
    }

    const updatedCount = await this.db.updateServiceConditional(
      service.id,
      [ServiceStatus.ACCEPTED],
      { status: ServiceStatus.IN_PROGRESS, startedAt: new Date() },
    );
    if (updatedCount === 0) {
      throw new ConflictException(t('services.STATUS_CHANGED_BEFORE_START'));
    }
    return this.getServiceResponse(id);
  }

  async completeService(
    id: string,
    userId: number,
  ): Promise<ServiceDetailResponseDTO> {
    const service = await this.getServiceEntityByRef(id);
    const professional = await this.db.findProfessionalByUserId(userId);
    if (!professional || service.professionalId !== professional.id) {
      throw new ForbiddenException(
        t('services.ONLY_ASSIGNED_PROFESSIONAL_CAN_COMPLETE'),
      );
    }
    if (service.status !== ServiceStatus.IN_PROGRESS) {
      throw new ConflictException(t('services.CANNOT_BE_COMPLETED_IN_STATUS'));
    }

    if (service.category.requiresProgressLog) {
      const activeEntries = await this.serviceProgressDb.countActiveByServiceId(
        service.id,
      );
      if (activeEntries === 0) {
        throw new BadRequestException(t('services.PROGRESS_LOG_REQUIRED'));
      }
    }

    const completedAt = new Date();
    const data: Prisma.ServicesUncheckedUpdateInput = {
      status: ServiceStatus.COMPLETED,
      completedAt,
    };

    if (service.hourlyRate && service.startedAt) {
      const ms = completedAt.getTime() - new Date(service.startedAt).getTime();
      const actualHours = ms / (1000 * 60 * 60);
      const finalAmount = actualHours * Number(service.hourlyRate);
      data.actualHours = actualHours;
      data.finalAmount = finalAmount;
    } else {
      // Servicio aceptado vía una opción de presupuesto multi-opción (en vez de tarifa por hora)
      // — finalAmount se alimenta de esa BudgetOptions.totalPrice al completar, mismo momento y
      // mismo campo que la rama de arriba (decisión documentada en openspec/decisions.md, Fase
      // 0003: finalAmount sigue siendo la única fuente de verdad del monto final).
      const selectedOption = await this.budgetsDb.findSelectedOptionForService(
        service.id,
      );
      if (selectedOption) {
        data.finalAmount = Number(selectedOption.totalPrice);
      }
    }

    // H-06: los presupuestos adicionales aceptados por el cliente se suman al monto final (es el
    // único camino por el que cambia el monto después de aceptar).
    const additionalTotal =
      await this.budgetsDb.sumAcceptedAdditionalForService(service.id);
    if (additionalTotal > 0) {
      const base =
        data.finalAmount != null
          ? Number(data.finalAmount)
          : ((await this.budgetsDb.findAcceptedOfferPrice(service.id)) ??
            (service.fixedPrice != null ? Number(service.fixedPrice) : null) ??
            (service.totalAmount != null ? Number(service.totalAmount) : 0));
      data.finalAmount = Math.round((base + additionalTotal) * 100) / 100;
    }

    const updatedCount = await this.db.updateServiceConditional(
      service.id,
      [ServiceStatus.IN_PROGRESS],
      data,
    );
    if (updatedCount === 0) {
      throw new ConflictException(t('services.STATUS_CHANGED_BEFORE_COMPLETE'));
    }

    // I-05 (#7, IMPRESCINDIBLE): cierra el loop — el cliente necesita saber que terminó para
    // pagar y calificar.
    await this.notificationsService.create(
      {
        title: t('services.NOTIFICATION_SERVICE_COMPLETED_TITLE'),
        message: t('services.NOTIFICATION_SERVICE_COMPLETED_MESSAGE'),
        type: NotificationType.SERVICE_COMPLETED,
        channels: ['in_app', 'push'],
      },
      service.userId,
    );

    return this.getServiceResponse(id);
  }

  async createServiceRequest(
    serviceId: string,
    dto: CreateServiceRequestRequestDTO,
    userId: number,
  ): Promise<ServiceRequestDetailResponseDTO> {
    const service = await this.getServiceEntityByRef(serviceId);
    if (service.status !== ServiceStatus.PENDING) {
      throw new ConflictException(t('services.ONLY_PENDING_ACCEPT_REQUESTS'));
    }

    const professional = await this.db.findProfessionalByUserId(userId);
    if (!professional)
      throw new ForbiddenException(t('services.USER_NOT_PROFESSIONAL'));
    this.assertProfessionalCanOperate(professional);

    const existing = await this.db.findDuplicateRequest(
      service.id,
      professional.id,
    );
    if (existing)
      throw new ConflictException(t('services.REQUEST_ALREADY_SENT'));

    const created = await this.db.createServiceRequest({
      ...dto,
      serviceId: service.id,
      professionalId: professional.id,
      status: RequestStatus.PENDING,
    });
    return mapServiceRequestToResponse(created);
  }

  async getServiceRequests(
    serviceId: string,
    viewer: ServiceViewer,
  ): Promise<ServiceRequestsListResponseDTO> {
    const service = await this.getServiceEntityByRef(serviceId);
    // Las ofertas (precios, mensajes) son del cliente dueño del servicio y de admin.
    if (!this.isAdmin(viewer) && service.userId !== viewer.id) {
      // DEF-BE-053: un profesional ve SOLO sus propias ofertas sobre el servicio (necesita el
      // referenceId de su oferta para editar el presupuesto); nunca las de la competencia.
      const professional = await this.db.findProfessionalByUserId(viewer.id);
      if (!professional) {
        throw new ForbiddenException(t('services.UNAUTHORIZED_VIEW_REQUESTS'));
      }
      const own = await this.db.findServiceRequests(
        service.id,
        professional.id,
      );
      return { data: mapServiceRequestsToResponse(own) };
    }
    const data = await this.db.findServiceRequests(service.id);
    return { data: mapServiceRequestsToResponse(data) };
  }

  async respondToServiceRequest(
    serviceId: string,
    requestId: string,
    dto: RespondServiceRequestRequestDTO,
    userId: number,
  ): Promise<ServiceRequestDetailResponseDTO> {
    const service = await this.getServiceEntityByRef(serviceId);
    if (service.userId !== userId) {
      throw new ForbiddenException(
        t('services.ONLY_CLIENT_CAN_ANSWER_REQUESTS'),
      );
    }

    const request = await this.db.findServiceRequestByReferenceId(
      requestId,
      service.id,
    );
    if (!request) throw new NotFoundException(t('services.REQUEST_NOT_FOUND'));
    // Solo una oferta PENDING admite respuesta: sin esto, rechazar una oferta ya aceptada la dejaba
    // REJECTED mientras el servicio seguía ACCEPTED con ese profesional (DEF-BE-020).
    if (request.status !== RequestStatus.PENDING) {
      throw new ConflictException(t('services.REQUEST_ALREADY_ANSWERED'));
    }

    if (dto.status === RequestStatus.ACCEPTED) {
      const updatedCount = await this.db.acceptRequestTransaction(
        request.id,
        service.id,
        request.professionalId,
      );
      if (updatedCount === 0) {
        throw new ConflictException(t('services.NO_LONGER_ACCEPTING_REQUESTS'));
      }

      // I-05 (#2, IMPRESCINDIBLE): la transacción de Postgres ya commiteó (acceptRequestTransaction
      // resolvió) — el disparo va después, no puede participar de esa transacción (Mongo/Redis
      // son motores distintos, ver I-05-notification-triggers.md §"Dónde engancha").
      const professional = await this.db.findProfessionalById(
        request.professionalId,
      );
      if (professional) {
        await this.notificationsService.create(
          {
            title: t('services.NOTIFICATION_REQUEST_ACCEPTED_TITLE'),
            message: t('services.NOTIFICATION_REQUEST_ACCEPTED_MESSAGE'),
            type: NotificationType.SERVICE_ACCEPTED,
            channels: ['in_app', 'push'],
          },
          professional.userId,
        );
      }

      const accepted = await this.db.findServiceRequestById(request.id);
      if (!accepted)
        throw new NotFoundException(t('services.REQUEST_NOT_FOUND'));
      return mapServiceRequestToResponse(accepted);
    }

    const rejectedCount = await this.db.rejectPendingServiceRequest(request.id);
    if (rejectedCount === 0) {
      throw new ConflictException(t('services.REQUEST_ALREADY_ANSWERED'));
    }
    const rejected = await this.db.findServiceRequestById(request.id);
    if (!rejected) throw new NotFoundException(t('services.REQUEST_NOT_FOUND'));
    return mapServiceRequestToResponse(rejected);
  }

  async getMyServices(
    userId: number,
    status?: ServiceStatus,
    role?: 'client' | 'professional',
  ): Promise<ServiceDetailResponseDTO[]> {
    const where: Prisma.ServicesWhereInput = {};

    if (role === 'client') {
      where.userId = userId;
    } else if (role === 'professional') {
      const professional = await this.db.findProfessionalByUserId(userId);
      // Sin perfil profesional no hay servicios asignados: nunca se consulta sin filtro.
      if (!professional) return [];
      where.professionalId = professional.id;
    } else {
      const professional = await this.db.findProfessionalByUserId(userId);
      where.OR = [
        { userId },
        ...(professional ? [{ professionalId: professional.id }] : []),
      ];
    }

    if (status) where.status = status;

    const services = await this.db.findMyServices(where);
    return mapServicesToResponse(services);
  }

  async getDashboardStats(userId: number): Promise<ServiceStatsResponseDTO> {
    const user = await this.db.findUserById(userId);
    if (!user) throw new NotFoundException(t('services.USER_NOT_FOUND'));

    const professional = await this.db.findProfessionalByUserId(userId);
    const baseWhere: Prisma.ServicesWhereInput = professional
      ? { professionalId: professional.id }
      : { userId };

    const [total, pending, inProgress, completed, cancelled, earningsAgg] =
      await Promise.all([
        this.db.countServices(baseWhere),
        this.db.countServices({ ...baseWhere, status: ServiceStatus.PENDING }),
        this.db.countServices({
          ...baseWhere,
          status: ServiceStatus.IN_PROGRESS,
        }),
        this.db.countServices({
          ...baseWhere,
          status: ServiceStatus.COMPLETED,
        }),
        this.db.countServices({
          ...baseWhere,
          status: ServiceStatus.CANCELLED,
        }),
        professional
          ? this.db.aggregateEarnings(professional.id)
          : Promise.resolve({ _sum: { finalAmount: null } }),
      ]);

    return {
      total,
      pending,
      inProgress,
      completed,
      cancelled,
      totalEarnings: Number(earningsAgg._sum.finalAmount ?? 0),
    };
  }
}
