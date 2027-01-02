import { ConfigService } from '@nestjs/config';
import { StorageAccessDbService } from '@modules/storage-access-db/services/storage-access-db.service';
import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import {
  ProfessionalStatus,
  ServiceStatus,
  RequestStatus,
  Prisma,
} from '@prisma/client';
import { ServicesService } from './services.service';
import { ServicesDbService } from '@modules/services-db/services/services-db.service';
import { ServiceProgressDbService } from '@modules/service-progress-db/services/service-progress-db.service';
import { BudgetsDbService } from '@modules/budgets-db/services/budgets-db.service';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';

const mockFindNonAttachable = jest.fn().mockResolvedValue([]);
const mockFindCategoryByReferenceId = jest.fn();
const mockCreateService = jest.fn();
const mockFindManyWithCount = jest.fn();
const mockFindNearby = jest.fn();
const mockFindServiceByReferenceId = jest.fn();
const mockUpdateServiceConditional = jest.fn();
const mockFindMyServices = jest.fn();
const mockFindProfessionalById = jest.fn();
const mockFindProfessionalByUserId = jest.fn();
const mockFindUserById = jest.fn();
const mockCountServices = jest.fn();
const mockAggregateEarnings = jest.fn();
const mockFindDuplicateRequest = jest.fn();
const mockCreateServiceRequest = jest.fn();
const mockFindServiceRequests = jest.fn();
const mockFindServiceRequestByReferenceId = jest.fn();
const mockFindServiceRequestById = jest.fn();
const mockRejectPendingServiceRequest = jest.fn();
const mockAcceptRequestTransaction = jest.fn();
const mockCountActiveByServiceId = jest.fn();
const mockFindSelectedOptionForService = jest.fn();
const mockSumAcceptedAdditional = jest.fn().mockResolvedValue(0);
const mockFindAcceptedOfferPrice = jest.fn().mockResolvedValue(null);
const mockNotificationsCreate = jest.fn();

// PK interna (Int) = 100; UUID público (referenceId) = SERVICE_REF (el valor que viaja en la URL).
const SERVICE_REF = '3f1c2b4a-8d6e-4f7a-9b2c-1e5d7a9c0b3f';
const SERVICE_PK = 100;
const CATEGORY_REF = '6a2e9d41-3b7c-4e8f-a1d5-9c0b2f4e7a63';
const PROFESSIONAL_REF = '9b7d3e12-5c4a-4f6b-b8e9-0a1c2d3e4f5a';
const UNKNOWN_CATEGORY_REF = 'c4d8e2f1-7a3b-4c9d-8e1f-2b5a6d9c0e47';

const mockService = {
  id: SERVICE_PK,
  referenceId: SERVICE_REF,
  userId: 1,
  professionalId: null,
  title: 'Reparación de cañería',
  status: ServiceStatus.PENDING,
  hourlyRate: null,
  startedAt: null,
  latitude: -25.2637,
  longitude: -57.5759,
  address: 'Av. España 1234, Villa Morra, Asunción',
  images: [],
  category: { requiresProgressLog: false },
};

// Quién consulta: el dueño del mockService (userId 1), un admin y un tercero sin perfil profesional.
const OWNER = { id: 1, permissions: [] as string[] };
const ADMIN = { id: 99, permissions: ['admin:all'] };
const STRANGER = { id: 77, permissions: [] as string[] };

const mockProfessional = {
  id: 5,
  userId: 10,
  status: ProfessionalStatus.APPROVED,
  isActive: true,
};
const mockCategory = { id: 2, referenceId: CATEGORY_REF, name: 'Plomería' };

describe('ServicesService', () => {
  let service: ServicesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServicesService,
        {
          provide: ServicesDbService,
          useValue: {
            findCategoryByReferenceId: mockFindCategoryByReferenceId,
            createService: mockCreateService,
            findManyWithCount: mockFindManyWithCount,
            findNearby: mockFindNearby,
            findServiceByReferenceId: mockFindServiceByReferenceId,
            updateServiceConditional: mockUpdateServiceConditional,
            findMyServices: mockFindMyServices,
            findProfessionalById: mockFindProfessionalById,
            findProfessionalByUserId: mockFindProfessionalByUserId,
            findUserById: mockFindUserById,
            countServices: mockCountServices,
            aggregateEarnings: mockAggregateEarnings,
            findDuplicateRequest: mockFindDuplicateRequest,
            createServiceRequest: mockCreateServiceRequest,
            findServiceRequests: mockFindServiceRequests,
            findServiceRequestByReferenceId:
              mockFindServiceRequestByReferenceId,
            findServiceRequestById: mockFindServiceRequestById,
            rejectPendingServiceRequest: mockRejectPendingServiceRequest,
            acceptRequestTransaction: mockAcceptRequestTransaction,
          },
        },
        {
          provide: ServiceProgressDbService,
          useValue: { countActiveByServiceId: mockCountActiveByServiceId },
        },
        {
          provide: BudgetsDbService,
          useValue: {
            findSelectedOptionForService: mockFindSelectedOptionForService,
            sumAcceptedAdditionalForService: mockSumAcceptedAdditional,
            findAcceptedOfferPrice: mockFindAcceptedOfferPrice,
          },
        },
        {
          provide: NotificationsService,
          useValue: { create: mockNotificationsCreate },
        },
        {
          provide: StorageAccessDbService,
          useValue: { findNonAttachableImageKeys: mockFindNonAttachable },
        },
        {
          provide: ConfigService,
          useValue: { get: () => 'secreto-de-prueba' },
        },
      ],
    }).compile();

    service = module.get<ServicesService>(ServicesService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('createService', () => {
    it('debe crear el servicio resolviendo la categoría por referenceId y exponer solo el referenceId, nunca la PK', async () => {
      // Arrange
      const dto = {
        categoryReferenceId: CATEGORY_REF,
        title: 'Reparación',
        description: 'desc',
        images: [],
      } as never;
      mockFindCategoryByReferenceId.mockResolvedValue(mockCategory);
      mockCreateService.mockResolvedValue(mockService);

      // Act
      const result = await service.createService(dto, 1);

      // Assert
      expect(mockFindCategoryByReferenceId).toHaveBeenCalledWith(CATEGORY_REF);
      expect(mockCreateService).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 1, categoryId: mockCategory.id }),
      );
      expect(result).not.toHaveProperty('id');
      expect(result.referenceId).toBe(SERVICE_REF);
    });

    it('debe lanzar BadRequestException y no crear cuando una foto no es una subida adjuntable', async () => {
      // Arrange
      const dto = {
        categoryReferenceId: CATEGORY_REF,
        title: 'Reparación',
        images: ['onboarding/merchants/otro/1/doc.jpg'],
      } as never;
      mockFindCategoryByReferenceId.mockResolvedValue(mockCategory);
      mockFindNonAttachable.mockResolvedValueOnce([
        'onboarding/merchants/otro/1/doc.jpg',
      ]);

      // Act & Assert
      await expect(service.createService(dto, 1)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockCreateService).not.toHaveBeenCalled();
    });

    it('debe lanzar NotFoundException cuando la categoría no existe', async () => {
      // Arrange
      const dto = { categoryReferenceId: UNKNOWN_CATEGORY_REF } as never;
      mockFindCategoryByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.createService(dto, 1)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockCreateService).not.toHaveBeenCalled();
    });
  });

  describe('getServices', () => {
    it('debe retornar lista de servicios con paginación por defecto', async () => {
      // Arrange
      mockFindManyWithCount.mockResolvedValue([[mockService], 1]);

      // Act
      const result = await service.getServices({} as never, ADMIN);

      // Assert
      expect(result.data).toHaveLength(1);
      expect(result.data[0]).not.toHaveProperty('id');
      expect(result.data[0].referenceId).toBe(SERVICE_REF);
      expect(result.pagination.total).toBe(1);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.pageSize).toBe(10);
    });

    it('debe aplicar filtros de status y categoría cuando se proveen', async () => {
      // Arrange
      const filters = {
        status: ServiceStatus.PENDING,
        categoryReferenceId: CATEGORY_REF,
        page: 2,
        pageSize: 5,
      } as never;
      mockFindManyWithCount.mockResolvedValue([[], 0]);

      // Act
      await service.getServices(filters, ADMIN);

      // Assert
      expect(mockFindManyWithCount).toHaveBeenCalledWith(
        expect.objectContaining({
          status: ServiceStatus.PENDING,
          category: { referenceId: CATEGORY_REF },
        }),
        2,
        5,
      );
    });
  });

  describe('getServices (autorización, DEF-BE-021)', () => {
    it('debe rechazar con ForbiddenException a un usuario sin perfil profesional', async () => {
      // Arrange
      mockFindProfessionalByUserId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getServices({} as never, STRANGER)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockFindManyWithCount).not.toHaveBeenCalled();
    });

    it('debe forzar status PENDING a un profesional aunque pida otro estado', async () => {
      // Arrange
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockFindManyWithCount.mockResolvedValue([[], 0]);

      // Act
      await service.getServices({ status: ServiceStatus.COMPLETED } as never, {
        id: 10,
        permissions: [],
      });

      // Assert
      expect(mockFindManyWithCount).toHaveBeenCalledWith(
        expect.objectContaining({ status: ServiceStatus.PENDING }),
        1,
        10,
      );
    });
  });

  describe('getNearbyServices', () => {
    it('debe filtrar los cercanos por el referenceId de la categoría cuando se provee', async () => {
      // Arrange
      mockFindNearby.mockResolvedValue([]);

      // Act
      await service.getNearbyServices(-25.2867, -57.647, 10, CATEGORY_REF);

      // Assert
      expect(mockFindNearby).toHaveBeenCalledWith(
        expect.objectContaining({ category: { referenceId: CATEGORY_REF } }),
      );
    });

    it('debe retornar servicios cercanos en estado PENDING', async () => {
      // Arrange
      mockFindNearby.mockResolvedValue([mockService]);

      // Act
      const result = await service.getNearbyServices(-25.2867, -57.647, 10);

      // Assert
      expect(result).toHaveLength(1);
      expect(mockFindNearby).toHaveBeenCalledWith(
        expect.objectContaining({ status: ServiceStatus.PENDING }),
      );
    });

    it('S2-API3: un profesional ve los cercanos en vista de marketplace; admin, completa', async () => {
      // Arrange
      mockFindNearby.mockResolvedValue([mockService]);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);

      // Act
      const [asPro] = await service.getNearbyServices(
        -25.2867,
        -57.647,
        10,
        undefined,
        {
          id: 10,
          permissions: [],
        },
      );
      const [asAdmin] = await service.getNearbyServices(
        -25.2867,
        -57.647,
        10,
        undefined,
        ADMIN,
      );

      // Assert
      expect(asPro.isLocationApproximate).toBe(true);
      expect(asPro.address).toBe('Villa Morra, Asunción');
      expect(asAdmin.isLocationApproximate).toBe(false);
      expect(asAdmin.address).toBe(mockService.address);
    });
  });

  describe('getServiceById', () => {
    it('debe resolver el servicio por su referenceId y exponer solo el referenceId, nunca la PK', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);

      // Act
      const result = await service.getServiceById(SERVICE_REF, OWNER);

      // Assert
      expect(result).not.toHaveProperty('id');
      expect(result.referenceId).toBe(SERVICE_REF);
      expect(mockFindServiceByReferenceId).toHaveBeenCalledWith(SERVICE_REF);
    });

    it('debe lanzar NotFoundException cuando el servicio no existe', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getServiceById('no-existe', OWNER)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getServiceById (autorización, DEF-BE-021)', () => {
    it('debe rechazar con ForbiddenException a un tercero sin perfil profesional', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindProfessionalByUserId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.getServiceById(SERVICE_REF, STRANGER),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe permitir a admin, a un profesional aprobado en PENDING y al profesional asignado', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);

      // Act & Assert
      await expect(
        service.getServiceById(SERVICE_REF, ADMIN),
      ).resolves.toBeDefined();
      await expect(
        service.getServiceById(SERVICE_REF, { id: 10, permissions: [] }),
      ).resolves.toBeDefined();
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.ACCEPTED,
        professionalId: mockProfessional.id,
      });
      await expect(
        service.getServiceById(SERVICE_REF, { id: 10, permissions: [] }),
      ).resolves.toBeDefined();
    });

    it('debe mostrarle a un profesional solo su propia oferta; el cliente dueño las ve todas', async () => {
      // Arrange
      const requests = [
        { id: 1, referenceId: 'r1', professionalId: mockProfessional.id },
        { id: 2, referenceId: 'r2', professionalId: 444 },
      ];
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        requests,
      });
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);

      // Act
      const asPro = (await service.getServiceById(SERVICE_REF, {
        id: 10,
        permissions: [],
      })) as unknown as { requests: { referenceId: string }[] };
      const asOwner = (await service.getServiceById(
        SERVICE_REF,
        OWNER,
      )) as unknown as { requests: unknown[] };

      // Assert
      expect(asPro.requests.map((r) => r.referenceId)).toEqual(['r1']);
      expect(asOwner.requests).toHaveLength(2);
    });

    it('S2-API3: un profesional no asignado ve la vista de marketplace (sin contacto, dirección reducida, coordenadas aproximadas)', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        users: {
          id: 1,
          referenceId: 'cli-ref',
          firstName: 'Juan',
          lastName: 'Pérez',
          email: 'cliente@example.com',
          phoneNumber: '+595981234567',
          documentNumber: '1234567',
          shareContactInfo: true,
        },
      });
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);

      // Act
      const asPro = await service.getServiceById(SERVICE_REF, {
        id: 10,
        permissions: [],
      });
      const asOwner = await service.getServiceById(SERVICE_REF, OWNER);

      // Assert
      expect(asPro.isLocationApproximate).toBe(true);
      expect(asPro.address).toBe('Villa Morra, Asunción');
      expect(asPro.latitude).not.toBe(mockService.latitude);
      expect(Math.abs(asPro.latitude - mockService.latitude)).toBeLessThan(
        0.0031,
      );
      expect(asPro.users).toEqual({
        referenceId: 'cli-ref',
        firstName: 'Juan',
        lastName: 'Pérez',
      });
      expect(JSON.stringify(asPro)).not.toContain('1234567');
      expect(asOwner.isLocationApproximate).toBe(false);
      expect(asOwner.address).toBe(mockService.address);
      expect(asOwner.latitude).toBe(mockService.latitude);
      expect(asOwner.users.email).toBe('cliente@example.com');
      expect(JSON.stringify(asOwner)).not.toContain('documentNumber');
    });

    it('S2-API3: el profesional asignado ve la vista completa', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.ACCEPTED,
        professionalId: mockProfessional.id,
      });
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);

      // Act
      const result = await service.getServiceById(SERVICE_REF, {
        id: 10,
        permissions: [],
      });

      // Assert
      expect(result.isLocationApproximate).toBe(false);
      expect(result.address).toBe(mockService.address);
    });

    it('debe rechazar a un profesional ajeno cuando el servicio ya no está PENDING', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.ACCEPTED,
        professionalId: 999,
      });
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);

      // Act & Assert
      await expect(
        service.getServiceById(SERVICE_REF, { id: 10, permissions: [] }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe rechazar a un profesional PENDING aunque el servicio esté PENDING', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindProfessionalByUserId.mockResolvedValue({
        ...mockProfessional,
        status: ProfessionalStatus.PENDING,
      });

      // Act & Assert
      await expect(
        service.getServiceById(SERVICE_REF, { id: 10, permissions: [] }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('updateService', () => {
    describe('H-06: precio bloqueado después de aceptar', () => {
      const svcAccepted = {
        ...mockService,
        status: ServiceStatus.ACCEPTED,
        userId: 1,
        professionalId: 5,
        hourlyRate: new Prisma.Decimal(50000),
        fixedPrice: null,
      };

      it('el cliente no puede bajar la tarifa con el servicio ACCEPTED (409 SERVICE_PRICE_LOCKED)', async () => {
        // Arrange
        mockFindServiceByReferenceId.mockResolvedValue(svcAccepted);

        // Act & Assert
        await expect(
          service.updateService(SERVICE_REF, { hourlyRate: 1000 }, 1),
        ).rejects.toMatchObject({
          response: { errorCode: 'SERVICE_PRICE_LOCKED' },
        });
        expect(mockUpdateServiceConditional).not.toHaveBeenCalled();
      });

      it('el profesional asignado no puede subir el precio fijo con el servicio ACCEPTED', async () => {
        // Arrange
        mockFindServiceByReferenceId.mockResolvedValue(svcAccepted);
        mockFindProfessionalById.mockResolvedValue(mockProfessional);

        // Act & Assert
        await expect(
          service.updateService(SERVICE_REF, { fixedPrice: 9999999 }, 10),
        ).rejects.toMatchObject({
          response: { errorCode: 'SERVICE_PRICE_LOCKED' },
        });
        expect(mockUpdateServiceConditional).not.toHaveBeenCalled();
      });

      it('reenviar el mismo monto junto a otros cambios no cuenta como cambio de precio', async () => {
        // Arrange
        mockFindServiceByReferenceId.mockResolvedValue(svcAccepted);
        mockUpdateServiceConditional.mockResolvedValue(1);

        // Act
        await service.updateService(
          SERVICE_REF,
          {
            hourlyRate: 50000,
            fixedPrice: null,
            title: 'Otro título',
          },
          1,
        );

        // Assert
        expect(mockUpdateServiceConditional).toHaveBeenCalled();
      });

      it('con el servicio PENDING el dueño sí puede cambiar el precio', async () => {
        // Arrange
        mockFindServiceByReferenceId.mockResolvedValue({
          ...svcAccepted,
          status: ServiceStatus.PENDING,
          professionalId: null,
        });
        mockUpdateServiceConditional.mockResolvedValue(1);

        // Act
        await service.updateService(SERVICE_REF, { hourlyRate: 1000 }, 1);

        // Assert
        expect(mockUpdateServiceConditional).toHaveBeenCalled();
      });
    });

    it('debe actualizar el servicio (usando la PK interna) cuando el userId es el dueño y el estado es modificable', async () => {
      // Arrange
      const svcPending = {
        ...mockService,
        status: ServiceStatus.PENDING,
        userId: 1,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svcPending);
      mockUpdateServiceConditional.mockResolvedValue(1);
      const dto = { title: 'Nuevo título' } as never;

      // Act
      const result = await service.updateService(SERVICE_REF, dto, 1);

      // Assert
      expect(mockUpdateServiceConditional).toHaveBeenCalledWith(
        SERVICE_PK,
        [ServiceStatus.PENDING, ServiceStatus.ACCEPTED],
        dto,
      );
      expect(result).toBeDefined();
    });

    it('debe resolver la nueva categoría por referenceId y guardar su PK interna al actualizar', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.PENDING,
        userId: 1,
      });
      mockFindCategoryByReferenceId.mockResolvedValue(mockCategory);
      mockUpdateServiceConditional.mockResolvedValue(1);
      const dto = {
        title: 'Nuevo título',
        categoryReferenceId: CATEGORY_REF,
      } as never;

      // Act
      await service.updateService(SERVICE_REF, dto, 1);

      // Assert
      expect(mockFindCategoryByReferenceId).toHaveBeenCalledWith(CATEGORY_REF);
      expect(mockUpdateServiceConditional).toHaveBeenCalledWith(
        SERVICE_PK,
        [ServiceStatus.PENDING, ServiceStatus.ACCEPTED],
        { title: 'Nuevo título', categoryId: mockCategory.id },
      );
    });

    it('debe lanzar NotFoundException y no actualizar cuando la nueva categoría no existe', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.PENDING,
        userId: 1,
      });
      mockFindCategoryByReferenceId.mockResolvedValue(null);
      const dto = { categoryReferenceId: UNKNOWN_CATEGORY_REF } as never;

      // Act & Assert
      await expect(service.updateService(SERVICE_REF, dto, 1)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockUpdateServiceConditional).not.toHaveBeenCalled();
    });

    it('debe lanzar ForbiddenException cuando el userId no es el dueño', async () => {
      // Arrange
      const svc = { ...mockService, userId: 99, professionalId: null };
      mockFindServiceByReferenceId.mockResolvedValue(svc);

      // Act & Assert
      await expect(service.updateService(SERVICE_REF, {}, 1)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockUpdateServiceConditional).not.toHaveBeenCalled();
    });

    it('debe lanzar ConflictException cuando el estado no es modificable (COMPLETED)', async () => {
      // Arrange
      const svcCompleted = {
        ...mockService,
        status: ServiceStatus.COMPLETED,
        userId: 1,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svcCompleted);

      // Act & Assert
      await expect(service.updateService(SERVICE_REF, {}, 1)).rejects.toThrow(
        ConflictException,
      );
    });

    it('debe lanzar ConflictException cuando el estado cambió antes de poder actualizarlo', async () => {
      // Arrange
      const svcPending = {
        ...mockService,
        status: ServiceStatus.PENDING,
        userId: 1,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svcPending);
      mockUpdateServiceConditional.mockResolvedValue(0);

      // Act & Assert
      await expect(service.updateService(SERVICE_REF, {}, 1)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('cancelService', () => {
    it('debe cancelar el servicio cuando el dueño lo solicita y el estado es cancelable', async () => {
      // Arrange
      const svc = {
        ...mockService,
        status: ServiceStatus.PENDING,
        userId: 1,
        professionalId: null,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svc);
      mockUpdateServiceConditional.mockResolvedValue(1);

      // Act
      await service.cancelService(SERVICE_REF, 'Ya no lo necesito', 1);

      // Assert
      expect(mockUpdateServiceConditional).toHaveBeenCalledWith(
        SERVICE_PK,
        [ServiceStatus.PENDING, ServiceStatus.ACCEPTED],
        expect.objectContaining({ status: ServiceStatus.CANCELLED }),
      );
      // I-05 (#8): sin profesional asignado no hay a quién avisar.
      expect(mockNotificationsCreate).not.toHaveBeenCalled();
    });

    it('debe avisar al profesional asignado cuando el cliente cancela (I-05 #8)', async () => {
      // Arrange
      const svc = {
        ...mockService,
        status: ServiceStatus.ACCEPTED,
        userId: 1,
        professionalId: 5,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svc);
      mockFindProfessionalById.mockResolvedValue(mockProfessional);
      mockUpdateServiceConditional.mockResolvedValue(1);

      // Act
      await service.cancelService(SERVICE_REF, 'Ya no lo necesito', 1);

      // Assert
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.SERVICE_CANCELLED }),
        mockProfessional.userId,
      );
    });

    it('debe avisar al cliente cuando el profesional cancela (I-05 #8)', async () => {
      // Arrange
      const svc = {
        ...mockService,
        status: ServiceStatus.ACCEPTED,
        userId: 1,
        professionalId: 5,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svc);
      mockFindProfessionalById.mockResolvedValue(mockProfessional);
      mockUpdateServiceConditional.mockResolvedValue(1);

      // Act — llama el userId del profesional (10), no el del cliente
      await service.cancelService(SERVICE_REF, 'No puedo asistir', 10);

      // Assert
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.SERVICE_CANCELLED }),
        svc.userId,
      );
    });

    it('debe lanzar ConflictException cuando el servicio ya está completado', async () => {
      // Arrange
      const svcCompleted = { ...mockService, status: ServiceStatus.COMPLETED };
      mockFindServiceByReferenceId.mockResolvedValue(svcCompleted);

      // Act & Assert
      await expect(
        service.cancelService(SERVICE_REF, 'razón', 1),
      ).rejects.toThrow(ConflictException);
    });

    it('debe lanzar ForbiddenException cuando ni el cliente ni el profesional son el solicitante', async () => {
      // Arrange
      const svc = {
        ...mockService,
        status: ServiceStatus.PENDING,
        userId: 99,
        professionalId: 5,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svc);
      mockFindProfessionalById.mockResolvedValue({ id: 5, userId: 88 });

      // Act & Assert
      await expect(
        service.cancelService(SERVICE_REF, 'razón', 1),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe lanzar ConflictException cuando el estado cambió antes de poder cancelarlo', async () => {
      // Arrange
      const svc = {
        ...mockService,
        status: ServiceStatus.PENDING,
        userId: 1,
        professionalId: null,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svc);
      mockUpdateServiceConditional.mockResolvedValue(0);

      // Act & Assert
      await expect(
        service.cancelService(SERVICE_REF, 'razón', 1),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('acceptService', () => {
    it('debe aceptar el servicio y asignar al profesional resuelto desde el userId', async () => {
      // Arrange
      const svcPending = { ...mockService, status: ServiceStatus.PENDING };
      mockFindServiceByReferenceId.mockResolvedValue(svcPending);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockUpdateServiceConditional.mockResolvedValue(1);

      // Act
      const result = await service.acceptService(SERVICE_REF, 10);

      // Assert
      expect(mockFindProfessionalByUserId).toHaveBeenCalledWith(10);
      expect(mockUpdateServiceConditional).toHaveBeenCalledWith(
        SERVICE_PK,
        [ServiceStatus.PENDING],
        expect.objectContaining({
          status: ServiceStatus.ACCEPTED,
          professionalId: 5,
        }),
      );
      expect(result).toBeDefined();
      // I-05 (#5, IMPRESCINDIBLE): el cliente se entera de que ya tiene profesional asignado.
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.SERVICE_ACCEPTED }),
        svcPending.userId,
      );
    });

    it.each([
      ProfessionalStatus.PENDING,
      ProfessionalStatus.REJECTED,
      ProfessionalStatus.SUSPENDED,
    ])(
      'DEF-BE-022: debe lanzar ForbiddenException si el profesional está %s, sin tocar el servicio',
      async (status) => {
        // Arrange
        mockFindServiceByReferenceId.mockResolvedValue({
          ...mockService,
          status: ServiceStatus.PENDING,
        });
        mockFindProfessionalByUserId.mockResolvedValue({
          ...mockProfessional,
          status,
        });

        // Act & Assert
        await expect(service.acceptService(SERVICE_REF, 10)).rejects.toThrow(
          ForbiddenException,
        );
        expect(mockUpdateServiceConditional).not.toHaveBeenCalled();
      },
    );

    it('DEF-BE-022: debe lanzar ForbiddenException si el profesional está inactivo', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.PENDING,
      });
      mockFindProfessionalByUserId.mockResolvedValue({
        ...mockProfessional,
        isActive: false,
      });

      // Act & Assert
      await expect(service.acceptService(SERVICE_REF, 10)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('debe lanzar ConflictException cuando el servicio no está en estado PENDING', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.ACCEPTED,
      });

      // Act & Assert
      await expect(service.acceptService(SERVICE_REF, 10)).rejects.toThrow(
        ConflictException,
      );
    });

    it('debe lanzar ForbiddenException cuando el usuario no tiene perfil profesional', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindProfessionalByUserId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.acceptService(SERVICE_REF, 999)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('debe lanzar ConflictException cuando otro profesional ya aceptó el servicio primero', async () => {
      // Arrange
      const svcPending = { ...mockService, status: ServiceStatus.PENDING };
      mockFindServiceByReferenceId.mockResolvedValue(svcPending);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockUpdateServiceConditional.mockResolvedValue(0);

      // Act & Assert
      await expect(service.acceptService(SERVICE_REF, 10)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('startService', () => {
    it('debe iniciar el servicio cuando el profesional asignado lo solicita', async () => {
      // Arrange
      const svcAccepted = {
        ...mockService,
        status: ServiceStatus.ACCEPTED,
        professionalId: 5,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svcAccepted);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockUpdateServiceConditional.mockResolvedValue(1);

      // Act
      await service.startService(SERVICE_REF, 10);

      // Assert
      expect(mockUpdateServiceConditional).toHaveBeenCalledWith(
        SERVICE_PK,
        [ServiceStatus.ACCEPTED],
        expect.objectContaining({ status: ServiceStatus.IN_PROGRESS }),
      );
    });

    it('debe lanzar ConflictException cuando el estado cambió antes de poder iniciarlo', async () => {
      // Arrange
      const svcAccepted = {
        ...mockService,
        status: ServiceStatus.ACCEPTED,
        professionalId: 5,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svcAccepted);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockUpdateServiceConditional.mockResolvedValue(0);

      // Act & Assert
      await expect(service.startService(SERVICE_REF, 10)).rejects.toThrow(
        ConflictException,
      );
    });

    it('debe lanzar ForbiddenException cuando otro profesional intenta iniciar el servicio', async () => {
      // Arrange
      const svc = {
        ...mockService,
        status: ServiceStatus.ACCEPTED,
        professionalId: 5,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svc);
      mockFindProfessionalByUserId.mockResolvedValue({ id: 77, userId: 99 });

      // Act & Assert
      await expect(service.startService(SERVICE_REF, 99)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('debe lanzar ConflictException cuando el servicio no está ACCEPTED', async () => {
      // Arrange
      const svc = {
        ...mockService,
        status: ServiceStatus.PENDING,
        professionalId: 5,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svc);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);

      // Act & Assert
      await expect(service.startService(SERVICE_REF, 10)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('completeService', () => {
    it('H-06: suma los presupuestos adicionales aceptados al total de la opción elegida', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.IN_PROGRESS,
        professionalId: 5,
      });
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockFindSelectedOptionForService.mockResolvedValue({
        id: 1,
        totalPrice: 150000,
      });
      mockSumAcceptedAdditional.mockResolvedValueOnce(30000);
      mockUpdateServiceConditional.mockResolvedValue(1);

      // Act
      await service.completeService(SERVICE_REF, 10);

      // Assert
      expect(mockUpdateServiceConditional).toHaveBeenCalledWith(
        SERVICE_PK,
        [ServiceStatus.IN_PROGRESS],
        expect.objectContaining({ finalAmount: 180000 }),
      );
    });

    it('H-06: sin presupuesto ni tarifa, el adicional se suma al precio de la oferta aceptada', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.IN_PROGRESS,
        professionalId: 5,
      });
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockFindSelectedOptionForService.mockResolvedValue(null);
      mockSumAcceptedAdditional.mockResolvedValueOnce(20000);
      mockFindAcceptedOfferPrice.mockResolvedValueOnce(100000);
      mockUpdateServiceConditional.mockResolvedValue(1);

      // Act
      await service.completeService(SERVICE_REF, 10);

      // Assert
      expect(mockUpdateServiceConditional).toHaveBeenCalledWith(
        SERVICE_PK,
        [ServiceStatus.IN_PROGRESS],
        expect.objectContaining({ finalAmount: 120000 }),
      );
    });

    it('debe completar el servicio cuando el profesional asignado lo solicita', async () => {
      // Arrange
      const svcInProgress = {
        ...mockService,
        status: ServiceStatus.IN_PROGRESS,
        professionalId: 5,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svcInProgress);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockUpdateServiceConditional.mockResolvedValue(1);

      // Act
      await service.completeService(SERVICE_REF, 10);

      // Assert
      expect(mockUpdateServiceConditional).toHaveBeenCalledWith(
        SERVICE_PK,
        [ServiceStatus.IN_PROGRESS],
        expect.objectContaining({ status: ServiceStatus.COMPLETED }),
      );
      // I-05 (#7, IMPRESCINDIBLE): el cliente necesita saber que terminó para pagar/calificar.
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.SERVICE_COMPLETED }),
        svcInProgress.userId,
      );
    });

    it('debe usar el totalPrice de la opción de presupuesto seleccionada cuando el servicio no tiene tarifa por hora', async () => {
      // Arrange
      const svcInProgress = {
        ...mockService,
        status: ServiceStatus.IN_PROGRESS,
        professionalId: 5,
        hourlyRate: null,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svcInProgress);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockFindSelectedOptionForService.mockResolvedValue({
        id: 1,
        totalPrice: 150000,
      });
      mockUpdateServiceConditional.mockResolvedValue(1);

      // Act
      await service.completeService(SERVICE_REF, 10);

      // Assert
      expect(mockUpdateServiceConditional).toHaveBeenCalledWith(
        SERVICE_PK,
        [ServiceStatus.IN_PROGRESS],
        expect.objectContaining({
          status: ServiceStatus.COMPLETED,
          finalAmount: 150000,
        }),
      );
    });

    it('no debe setear finalAmount si el servicio no tiene tarifa por hora ni una opción de presupuesto seleccionada', async () => {
      // Arrange
      const svcInProgress = {
        ...mockService,
        status: ServiceStatus.IN_PROGRESS,
        professionalId: 5,
        hourlyRate: null,
      };
      mockFindServiceByReferenceId.mockResolvedValue(svcInProgress);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockFindSelectedOptionForService.mockResolvedValue(null);
      mockUpdateServiceConditional.mockResolvedValue(1);

      // Act
      await service.completeService(SERVICE_REF, 10);

      // Assert
      expect(mockUpdateServiceConditional).toHaveBeenCalledWith(
        SERVICE_PK,
        [ServiceStatus.IN_PROGRESS],
        expect.not.objectContaining({
          finalAmount: expect.anything() as number,
        }),
      );
    });

    it('debe lanzar ConflictException cuando el estado cambió antes de poder completarlo', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.IN_PROGRESS,
        professionalId: 5,
      });
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockUpdateServiceConditional.mockResolvedValue(0);

      // Act & Assert
      await expect(service.completeService(SERVICE_REF, 10)).rejects.toThrow(
        ConflictException,
      );
    });

    it('debe lanzar ForbiddenException cuando otro profesional intenta completar el servicio', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.IN_PROGRESS,
        professionalId: 5,
      });
      mockFindProfessionalByUserId.mockResolvedValue({ id: 77, userId: 99 });

      // Act & Assert
      await expect(service.completeService(SERVICE_REF, 99)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('debe lanzar ConflictException cuando el servicio no está IN_PROGRESS', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.ACCEPTED,
        professionalId: 5,
      });
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);

      // Act & Assert
      await expect(service.completeService(SERVICE_REF, 10)).rejects.toThrow(
        ConflictException,
      );
    });

    it('debe lanzar BadRequestException si la categoría exige bitácora y no hay ninguna entrada activa', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.IN_PROGRESS,
        professionalId: 5,
        category: { requiresProgressLog: true },
      });
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockCountActiveByServiceId.mockResolvedValue(0);

      // Act & Assert
      await expect(service.completeService(SERVICE_REF, 10)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockUpdateServiceConditional).not.toHaveBeenCalled();
    });

    it('debe completar el servicio si la categoría exige bitácora y existe al menos una entrada activa', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.IN_PROGRESS,
        professionalId: 5,
        category: { requiresProgressLog: true },
      });
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockCountActiveByServiceId.mockResolvedValue(1);
      mockUpdateServiceConditional.mockResolvedValue(1);

      // Act
      await service.completeService(SERVICE_REF, 10);

      // Assert
      expect(mockUpdateServiceConditional).toHaveBeenCalledWith(
        SERVICE_PK,
        [ServiceStatus.IN_PROGRESS],
        expect.objectContaining({ status: ServiceStatus.COMPLETED }),
      );
    });
  });

  describe('createServiceRequest', () => {
    it('DEF-BE-022: debe lanzar ForbiddenException si el profesional no está APPROVED, sin crear la solicitud', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindProfessionalByUserId.mockResolvedValue({
        ...mockProfessional,
        status: ProfessionalStatus.SUSPENDED,
      });

      // Act & Assert
      await expect(
        service.createServiceRequest(SERVICE_REF, {}, 10),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCreateServiceRequest).not.toHaveBeenCalled();
    });

    it('debe crear la solicitud de servicio (usando la PK interna del servicio) cuando el profesional no ha enviado una antes', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockFindDuplicateRequest.mockResolvedValue(null);
      mockCreateServiceRequest.mockResolvedValue({
        id: 200,
        referenceId: 'req-001',
        serviceId: SERVICE_PK,
        professionalId: 5,
        service: { referenceId: SERVICE_REF },
        professional: { referenceId: PROFESSIONAL_REF },
      });
      const dto = { proposedPrice: 50000, message: 'Puedo hacerlo' } as never;

      // Act
      const result = await service.createServiceRequest(SERVICE_REF, dto, 10);

      // Assert
      expect(mockCreateServiceRequest).toHaveBeenCalledWith(
        expect.objectContaining({ serviceId: SERVICE_PK, professionalId: 5 }),
      );
      expect(result).not.toHaveProperty('id');
      expect(result).not.toHaveProperty('professionalId');
      expect(result.referenceId).toBe('req-001');
      expect(result.serviceId).toBe(SERVICE_REF);
      expect(result.professionalReferenceId).toBe(PROFESSIONAL_REF);
    });

    it('debe lanzar ConflictException cuando el servicio no está en estado PENDING', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        status: ServiceStatus.ACCEPTED,
      });

      // Act & Assert
      await expect(
        service.createServiceRequest(SERVICE_REF, {}, 10),
      ).rejects.toThrow(ConflictException);
    });

    it('debe lanzar ForbiddenException cuando el usuario no tiene perfil profesional', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindProfessionalByUserId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.createServiceRequest(SERVICE_REF, {}, 999),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe lanzar ConflictException cuando el profesional ya envió una solicitud', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockFindDuplicateRequest.mockResolvedValue({ id: 999 });

      // Act & Assert
      await expect(
        service.createServiceRequest(SERVICE_REF, {}, 10),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('getServiceRequests', () => {
    it('debe retornar las solicitudes de un servicio resuelto por referenceId', async () => {
      // Arrange
      const mockRequest = {
        id: 200,
        referenceId: 'req-001',
        serviceId: SERVICE_PK,
        professionalId: 5,
        service: { referenceId: SERVICE_REF },
        professional: { referenceId: PROFESSIONAL_REF },
      };
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindServiceRequests.mockResolvedValue([mockRequest]);

      // Act
      const result = await service.getServiceRequests(SERVICE_REF, OWNER);

      // Assert
      expect(result.data).toHaveLength(1);
      expect(result.data[0]).not.toHaveProperty('id');
      expect(result.data[0].referenceId).toBe('req-001');
      expect(result.data[0].serviceId).toBe(SERVICE_REF);
      expect(result.data[0].professionalReferenceId).toBe(PROFESSIONAL_REF);
      expect(mockFindServiceRequests).toHaveBeenCalledWith(SERVICE_PK);
    });
  });

  describe('getServiceRequests (autorización, DEF-BE-021)', () => {
    it('DEF-BE-053: un profesional ve solo sus propias ofertas (filtra por su professionalId)', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindProfessionalByUserId.mockResolvedValue({ id: 5 });
      mockFindServiceRequests.mockResolvedValue([
        {
          id: 200,
          referenceId: 'req-own',
          serviceId: SERVICE_PK,
          professionalId: 5,
          service: { referenceId: SERVICE_REF },
        },
      ]);

      // Act
      const result = await service.getServiceRequests(SERVICE_REF, STRANGER);

      // Assert
      expect(mockFindServiceRequests).toHaveBeenCalledWith(SERVICE_PK, 5);
      expect(result.data.map((r) => r.referenceId)).toEqual(['req-own']);
    });

    it('debe rechazar con ForbiddenException a quien no es el dueño ni admin ni profesional, y permitir a admin', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindServiceRequests.mockResolvedValue([]);
      mockFindProfessionalByUserId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.getServiceRequests(SERVICE_REF, STRANGER),
      ).rejects.toThrow(ForbiddenException);
      expect(mockFindServiceRequests).not.toHaveBeenCalled();
      await expect(
        service.getServiceRequests(SERVICE_REF, ADMIN),
      ).resolves.toEqual({ data: [] });
    });
  });

  describe('respondToServiceRequest', () => {
    const mockRequest = {
      id: 200,
      referenceId: 'req-001',
      serviceId: SERVICE_PK,
      professionalId: 5,
      status: RequestStatus.PENDING,
      service: { referenceId: SERVICE_REF },
    };

    it('debe aceptar la solicitud usando la transacción con las PK internas', async () => {
      // Arrange
      const svc = { ...mockService, userId: 1 };
      mockFindServiceByReferenceId.mockResolvedValue(svc);
      mockFindServiceRequestByReferenceId.mockResolvedValue(mockRequest);
      mockAcceptRequestTransaction.mockResolvedValue(1);
      mockFindProfessionalById.mockResolvedValue(mockProfessional);
      mockFindServiceRequestById.mockResolvedValue({
        ...mockRequest,
        status: RequestStatus.ACCEPTED,
      });
      const dto = { status: RequestStatus.ACCEPTED } as never;

      // Act
      const result = await service.respondToServiceRequest(
        SERVICE_REF,
        'req-001',
        dto,
        1,
      );

      // Assert
      expect(mockFindServiceRequestByReferenceId).toHaveBeenCalledWith(
        'req-001',
        SERVICE_PK,
      );
      expect(mockAcceptRequestTransaction).toHaveBeenCalledWith(
        200,
        SERVICE_PK,
        5,
      );
      expect(result).not.toHaveProperty('id');
      expect(result.referenceId).toBe('req-001');
      // I-05 (#2, IMPRESCINDIBLE): el profesional se entera de que su solicitud fue aceptada.
      expect(mockFindProfessionalById).toHaveBeenCalledWith(5);
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.SERVICE_ACCEPTED }),
        mockProfessional.userId,
      );
    });

    it.each([RequestStatus.ACCEPTED, RequestStatus.REJECTED])(
      'DEF-BE-020: debe lanzar ConflictException al responder una oferta ya %s, sin tocar la oferta',
      async (answered) => {
        // Arrange
        const svc = { ...mockService, userId: 1 };
        mockFindServiceByReferenceId.mockResolvedValue(svc);
        mockFindServiceRequestByReferenceId.mockResolvedValue({
          ...mockRequest,
          status: answered,
        });
        const dto = { status: RequestStatus.REJECTED } as never;

        // Act & Assert
        await expect(
          service.respondToServiceRequest(SERVICE_REF, 'req-001', dto, 1),
        ).rejects.toThrow(ConflictException);
        expect(mockRejectPendingServiceRequest).not.toHaveBeenCalled();
        expect(mockAcceptRequestTransaction).not.toHaveBeenCalled();
      },
    );

    it('debe lanzar ConflictException cuando el servicio ya no está disponible para aceptar la solicitud', async () => {
      // Arrange
      const svc = { ...mockService, userId: 1 };
      mockFindServiceByReferenceId.mockResolvedValue(svc);
      mockFindServiceRequestByReferenceId.mockResolvedValue(mockRequest);
      mockAcceptRequestTransaction.mockResolvedValue(0);
      const dto = { status: RequestStatus.ACCEPTED } as never;

      // Act & Assert
      await expect(
        service.respondToServiceRequest(SERVICE_REF, 'req-001', dto, 1),
      ).rejects.toThrow(ConflictException);
    });

    it('debe rechazar la solicitud con una escritura condicionada a PENDING', async () => {
      // Arrange
      const svc = { ...mockService, userId: 1 };
      mockFindServiceByReferenceId.mockResolvedValue(svc);
      mockFindServiceRequestByReferenceId.mockResolvedValue(mockRequest);
      mockRejectPendingServiceRequest.mockResolvedValue(1);
      mockFindServiceRequestById.mockResolvedValue({
        ...mockRequest,
        status: RequestStatus.REJECTED,
      });
      const dto = { status: RequestStatus.REJECTED } as never;

      // Act
      await service.respondToServiceRequest(SERVICE_REF, 'req-001', dto, 1);

      // Assert
      expect(mockRejectPendingServiceRequest).toHaveBeenCalledWith(200);
    });

    it('si la oferta dejó de estar PENDING entre la lectura y el rechazo -> 409', async () => {
      // Arrange: otra respuesta concurrente (aceptar) ganó la carrera
      const svc = { ...mockService, userId: 1 };
      mockFindServiceByReferenceId.mockResolvedValue(svc);
      mockFindServiceRequestByReferenceId.mockResolvedValue(mockRequest);
      mockRejectPendingServiceRequest.mockResolvedValue(0);
      const dto = { status: RequestStatus.REJECTED } as never;

      // Act & Assert
      await expect(
        service.respondToServiceRequest(SERVICE_REF, 'req-001', dto, 1),
      ).rejects.toThrow(ConflictException);
    });

    it('debe lanzar ForbiddenException cuando quien responde no es el dueño del servicio', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        userId: 99,
      });

      // Act & Assert
      await expect(
        service.respondToServiceRequest(SERVICE_REF, 'req-001', {} as never, 1),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe lanzar NotFoundException cuando la solicitud no existe', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...mockService,
        userId: 1,
      });
      mockFindServiceRequestByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.respondToServiceRequest(
          SERVICE_REF,
          'req-no-existe',
          {} as never,
          1,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getMyServices', () => {
    it('debe retornar servicios del cliente cuando role=client', async () => {
      // Arrange
      mockFindMyServices.mockResolvedValue([mockService]);

      // Act
      const result = await service.getMyServices(1, undefined, 'client');

      // Assert
      expect(result).toHaveLength(1);
      expect(mockFindMyServices).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 1 }),
      );
    });

    it('debe buscar el perfil profesional cuando role=professional', async () => {
      // Arrange
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockFindMyServices.mockResolvedValue([]);

      // Act
      await service.getMyServices(10, undefined, 'professional');

      // Assert
      expect(mockFindProfessionalByUserId).toHaveBeenCalledWith(10);
    });

    it('debe devolver una lista vacía sin consultar cuando role=professional y no hay perfil profesional', async () => {
      // Arrange
      mockFindProfessionalByUserId.mockResolvedValue(null);

      // Act
      const result = await service.getMyServices(1, undefined, 'professional');

      // Assert
      expect(result).toEqual([]);
      expect(mockFindMyServices).not.toHaveBeenCalled();
    });

    it('debe aplicar filtro de status cuando se provee', async () => {
      // Arrange
      mockFindMyServices.mockResolvedValue([]);

      // Act
      await service.getMyServices(1, ServiceStatus.COMPLETED, 'client');

      // Assert
      expect(mockFindMyServices).toHaveBeenCalledWith(
        expect.objectContaining({ status: ServiceStatus.COMPLETED }),
      );
    });
  });

  describe('getDashboardStats', () => {
    it('debe retornar estadísticas del dashboard para el usuario dado', async () => {
      // Arrange
      mockFindUserById.mockResolvedValue({ id: 1 });
      mockFindProfessionalByUserId.mockResolvedValue(null);
      mockCountServices
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(1);

      // Act
      const result = await service.getDashboardStats(1);

      // Assert
      expect(result).toBeDefined();
      expect(mockFindUserById).toHaveBeenCalledWith(1);
    });

    it('debe lanzar NotFoundException cuando el usuario no existe', async () => {
      // Arrange
      mockFindUserById.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getDashboardStats(999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
