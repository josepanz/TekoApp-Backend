/**
 * Suite: RatingsService (alta, lectura, edición, borrado y reporte de calificaciones)
 * Casos: CP-BE-RAT-026 (ver test/qa/casos/CP-RAT.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: mocks de Prisma y de configuración
 * Trazabilidad: matriz S2 (S2-API3, H-11, H-12)
 */
import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, RatingType, ServiceStatus } from '@prisma/client';
import { RatingsService } from './ratings.service';
import { RatingsDbService } from '@modules/ratings-db/services/ratings-db.service';
import { PrismaErrorCodes } from '@common/enum/prisma-error-codes.enum';

const mockFindProfessionalByUserRef = jest.fn();
const mockFindProfessionalByUserId = jest.fn();
const mockFindUserByReferenceId = jest.fn();
const mockFindServiceByReferenceId = jest.fn();
const mockFindServiceForRating = jest.fn();
const mockFindDuplicate = jest.fn();
const mockCreate = jest.fn();
const mockCountReportsBySince = jest.fn();
const mockConfigGet = jest.fn();
const mockFindAll = jest.fn();
const mockFindRecent = jest.fn();
const mockFindByUser = jest.fn();
const mockFindByProfessional = jest.fn();
const mockFindClientRatings = jest.fn();
const mockFindProfessionalRatings = jest.fn();
const mockFindByServiceId = jest.fn();
const mockFindByReferenceId = jest.fn();
const mockUpdate = jest.fn();
const mockDeactivate = jest.fn();
const mockReport = jest.fn();
const mockAggregateUserStats = jest.fn();
const mockGetAggregateAndRatings = jest.fn();
const mockGroupTopRated = jest.fn();

// PK interna (Int) vs UUID público (referenceId, lo que viaja en la wire API).
const RATING_REF = 'rating-001';
const RATING_PK = 1;
const SERVICE_REF = 'svc-001';
const SERVICE_PK = 30;

const mockRating = {
  id: RATING_PK,
  referenceId: RATING_REF,
  userId: 1,
  professionalId: 5,
  serviceId: SERVICE_PK,
  service: { referenceId: SERVICE_REF },
  type: RatingType.CLIENT_TO_PROFESSIONAL,
  rating: 4.5,
  review: 'Excelente trabajo',
  isAnonymous: false,
  isActive: true,
  isReported: false,
  createdAt: new Date('2024-06-01'),
};

/** Construye un `IUserDataOnJwt` mínimo para pasar a los métodos del service (`viewer` real). */
function fakeUser(overrides: { id?: number; permissions?: string[] } = {}) {
  return {
    id: overrides.id ?? 1,
    referenceId: 'user-ref-001',
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    accessLevelId: 1,
    userStatus: 'ACTIVE',
    profileStatus: 'COMPLETE',
    permissions: overrides.permissions ?? [],
    roles: [],
  } as never;
}

describe('RatingsService', () => {
  let service: RatingsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RatingsService,
        {
          provide: RatingsDbService,
          useValue: {
            findProfessionalByUserRef: mockFindProfessionalByUserRef,
            findProfessionalByUserId: mockFindProfessionalByUserId,
            findUserByReferenceId: mockFindUserByReferenceId,
            findServiceByReferenceId: mockFindServiceByReferenceId,
            findServiceForRating: mockFindServiceForRating,
            findDuplicate: mockFindDuplicate,
            create: mockCreate,
            findAll: mockFindAll,
            findRecent: mockFindRecent,
            findByUser: mockFindByUser,
            findByProfessional: mockFindByProfessional,
            findClientRatings: mockFindClientRatings,
            findProfessionalRatings: mockFindProfessionalRatings,
            findByServiceId: mockFindByServiceId,
            findByReferenceId: mockFindByReferenceId,
            update: mockUpdate,
            deactivate: mockDeactivate,
            report: mockReport,
            countReportsBySince: mockCountReportsBySince,
            aggregateUserStats: mockAggregateUserStats,
            getAggregateAndRatings: mockGetAggregateAndRatings,
            groupTopRated: mockGroupTopRated,
          },
        },
        { provide: ConfigService, useValue: { get: mockConfigGet } },
      ],
    }).compile();

    service = module.get<RatingsService>(RatingsService);
    mockCountReportsBySince.mockResolvedValue(0);
    mockConfigGet.mockImplementation(
      (_key: string, fallback?: unknown) => fallback,
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    const PRO_REF = 'pro-user-ref-001';
    const dto = {
      professionalId: PRO_REF,
      serviceRequestId: SERVICE_REF,
      type: RatingType.CLIENT_TO_PROFESSIONAL,
      rating: 4.5,
      comment: 'Excelente',
      isAnonymous: false,
    } as never;
    const completedService = {
      id: SERVICE_PK,
      userId: 1,
      professionalId: 5,
      status: ServiceStatus.COMPLETED,
    };

    beforeEach(() => {
      mockFindProfessionalByUserRef.mockResolvedValue({ id: 5 });
      mockFindServiceForRating.mockResolvedValue(completedService);
      mockFindDuplicate.mockResolvedValue(null);
    });

    it('debe crear la calificación resolviendo profesional y servicio (UUID→PK) cuando no existe una previa', async () => {
      // Arrange
      mockCreate.mockResolvedValue(mockRating);

      // Act
      const result = await service.create(1, dto);

      // Assert
      expect(mockFindProfessionalByUserRef).toHaveBeenCalledWith(PRO_REF);
      expect(mockFindServiceForRating).toHaveBeenCalledWith(SERVICE_REF);
      expect(mockFindDuplicate).toHaveBeenCalledWith(
        1,
        5,
        SERVICE_PK,
        RatingType.CLIENT_TO_PROFESSIONAL,
      );
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          serviceId: SERVICE_PK,
          professionalId: 5,
          review: 'Excelente',
        }),
      );
      expect(result.referenceId).toBe(RATING_REF);
      expect(result.serviceId).toBe(SERVICE_REF);
    });

    it('DEF-BE-061: debe lanzar ConflictException (409) cuando ya existe una calificación para el mismo servicio y profesional', async () => {
      // Arrange
      mockFindDuplicate.mockResolvedValue(mockRating);

      // Act & Assert
      await expect(service.create(1, dto)).rejects.toThrow(ConflictException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('DEF-BE-061: debe traducir la colisión del unique constraint (carrera entre dos altas concurrentes) al mismo ConflictException (409)', async () => {
      // Arrange
      const prismaUniqueError = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        {
          code: PrismaErrorCodes.UniqueConstraintFailed,
          clientVersion: '5.0.0',
        },
      );
      mockCreate.mockRejectedValue(prismaUniqueError);

      // Act & Assert
      await expect(service.create(1, dto)).rejects.toThrow(ConflictException);
    });

    it('DEF-BE-062: debe rechazar con 400 el tipo PROFESSIONAL_TO_CLIENT por este endpoint', async () => {
      // Arrange
      const spoof = {
        ...(dto as object),
        type: RatingType.PROFESSIONAL_TO_CLIENT,
      };

      // Act & Assert
      await expect(service.create(1, spoof as never)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('DEF-BE-062: debe lanzar NotFoundException si el profesional no existe', async () => {
      // Arrange
      mockFindProfessionalByUserRef.mockResolvedValue(null);

      // Act & Assert
      await expect(service.create(1, dto)).rejects.toThrow(NotFoundException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('DEF-BE-062: debe lanzar NotFoundException si el servicio no existe', async () => {
      // Arrange
      mockFindServiceForRating.mockResolvedValue(null);

      // Act & Assert
      await expect(service.create(1, dto)).rejects.toThrow(NotFoundException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('DEF-BE-062: debe lanzar ForbiddenException si el servicio es de otro cliente', async () => {
      // Act & Assert
      await expect(service.create(99, dto)).rejects.toThrow(ForbiddenException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('DEF-BE-062: debe lanzar ForbiddenException si el profesional indicado no atendió el servicio', async () => {
      // Arrange
      mockFindProfessionalByUserRef.mockResolvedValue({ id: 6 });

      // Act & Assert
      await expect(service.create(1, dto)).rejects.toThrow(ForbiddenException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it.each([
      ServiceStatus.PENDING,
      ServiceStatus.ACCEPTED,
      ServiceStatus.IN_PROGRESS,
      ServiceStatus.CANCELLED,
    ])(
      'DEF-BE-062: debe lanzar ConflictException si el servicio está %s (no completado)',
      async (status) => {
        // Arrange
        mockFindServiceForRating.mockResolvedValue({
          ...completedService,
          status,
        });

        // Act & Assert
        await expect(service.create(1, dto)).rejects.toThrow(ConflictException);
        expect(mockCreate).not.toHaveBeenCalled();
      },
    );
  });

  describe('createProfessionalToClientRating', () => {
    const dto = {
      clientId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      serviceRequestId: SERVICE_REF,
      rating: 5,
      comment: 'Cliente puntual',
    } as never;
    const completedService = {
      id: SERVICE_PK,
      userId: 1,
      professionalId: 5,
      status: ServiceStatus.COMPLETED,
    };

    it('debe crear la calificación profesional→cliente cuando no existe una previa', async () => {
      // Arrange
      mockFindProfessionalByUserId.mockResolvedValue({ id: 5 });
      mockFindUserByReferenceId.mockResolvedValue({ id: 1 });
      mockFindServiceForRating.mockResolvedValue(completedService);
      mockFindDuplicate.mockResolvedValue(null);
      mockCreate.mockResolvedValue({
        ...mockRating,
        type: RatingType.PROFESSIONAL_TO_CLIENT,
      });

      // Act
      const result = await service.createProfessionalToClientRating(10, dto);

      // Assert
      expect(mockFindProfessionalByUserId).toHaveBeenCalledWith(10);
      expect(mockFindUserByReferenceId).toHaveBeenCalledWith(
        'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      );
      expect(mockFindDuplicate).toHaveBeenCalledWith(
        1,
        5,
        SERVICE_PK,
        RatingType.PROFESSIONAL_TO_CLIENT,
      );
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 1,
          professionalId: 5,
          serviceId: SERVICE_PK,
          type: RatingType.PROFESSIONAL_TO_CLIENT,
        }),
      );
      expect(result).toBeDefined();
    });

    it('debe lanzar ForbiddenException cuando el usuario autenticado no es profesional', async () => {
      // Arrange
      mockFindProfessionalByUserId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.createProfessionalToClientRating(10, dto),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('debe lanzar NotFoundException cuando el cliente no existe', async () => {
      // Arrange
      mockFindProfessionalByUserId.mockResolvedValue({ id: 5 });
      mockFindUserByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.createProfessionalToClientRating(10, dto),
      ).rejects.toThrow(NotFoundException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('DEF-BE-061: debe lanzar ConflictException (409) cuando ya existe una calificación para el mismo servicio', async () => {
      // Arrange
      mockFindProfessionalByUserId.mockResolvedValue({ id: 5 });
      mockFindUserByReferenceId.mockResolvedValue({ id: 1 });
      mockFindServiceForRating.mockResolvedValue(completedService);
      mockFindDuplicate.mockResolvedValue(mockRating);

      // Act & Assert
      await expect(
        service.createProfessionalToClientRating(10, dto),
      ).rejects.toThrow(ConflictException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it.each([
      ['otro profesional atendió el servicio', { professionalId: 9 }],
      ['el cliente indicado no es el dueño del servicio', { userId: 77 }],
    ])(
      'DEF-BE-062: debe lanzar ForbiddenException si %s',
      async (_n, override) => {
        // Arrange
        mockFindProfessionalByUserId.mockResolvedValue({ id: 5 });
        mockFindUserByReferenceId.mockResolvedValue({ id: 1 });
        mockFindServiceForRating.mockResolvedValue({
          ...completedService,
          ...override,
        });

        // Act & Assert
        await expect(
          service.createProfessionalToClientRating(10, dto),
        ).rejects.toThrow(ForbiddenException);
        expect(mockCreate).not.toHaveBeenCalled();
      },
    );

    it('DEF-BE-062: debe lanzar ConflictException si el servicio no está completado', async () => {
      // Arrange
      mockFindProfessionalByUserId.mockResolvedValue({ id: 5 });
      mockFindUserByReferenceId.mockResolvedValue({ id: 1 });
      mockFindServiceForRating.mockResolvedValue({
        ...completedService,
        status: ServiceStatus.IN_PROGRESS,
      });

      // Act & Assert
      await expect(
        service.createProfessionalToClientRating(10, dto),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('debe retornar todas las calificaciones con sus relaciones', async () => {
      // Arrange
      mockFindAll.mockResolvedValue([mockRating]);

      // Act
      const result = await service.findAll();

      // Assert
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(RATING_PK);
      expect(result[0].referenceId).toBe(RATING_REF);
      expect(mockFindAll).toHaveBeenCalled();
    });

    it('debe resolver userName/professionalName cuando las relaciones vienen incluidas (tarea 9)', async () => {
      // Arrange — findAll() es el único endpoint sin masking (permiso de auditoría), por eso el
      // viewer que arma el service es siempre isPrivileged=true.
      mockFindAll.mockResolvedValue([
        {
          ...mockRating,
          user: { firstName: 'Juan', lastName: 'Pérez' },
          professional: { user: { firstName: 'Ana', lastName: 'Gómez' } },
        },
      ]);

      // Act
      const result = await service.findAll();

      // Assert
      expect(result[0].userName).toBe('Juan Pérez');
      expect(result[0].professionalName).toBe('Ana Gómez');
    });
  });

  describe('findOne', () => {
    it('debe resolver la calificación por su referenceId y exponer id (PK) y referenceId (UUID) por separado', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(mockRating);

      // Act
      const result = await service.findOne(RATING_REF, fakeUser());

      // Assert
      expect(result.id).toBe(RATING_PK);
      expect(result.referenceId).toBe(RATING_REF);
      expect(mockFindByReferenceId).toHaveBeenCalledWith(RATING_REF);
    });

    it('DEF-BE-064: debe lanzar NotFoundException si la calificación fue borrada (isActive=false) y quien consulta no es staff', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        ...mockRating,
        isActive: false,
      });

      // Act & Assert
      await expect(service.findOne(RATING_REF, fakeUser())).rejects.toThrow(
        NotFoundException,
      );
    });

    it('DEF-BE-064: el staff de auditoría sí puede ver una calificación borrada', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        ...mockRating,
        isActive: false,
      });
      mockFindProfessionalByUserId.mockResolvedValue(null);

      // Act
      const result = await service.findOne(
        RATING_REF,
        fakeUser({ permissions: ['ratings.audit:read'] }),
      );

      // Assert
      expect(result.referenceId).toBe(RATING_REF);
    });

    it('debe lanzar NotFoundException cuando la calificación no existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.findOne('no-existe', fakeUser())).rejects.toThrow(
        NotFoundException,
      );
    });

    it('debe ocultar el userId (autor) cuando isAnonymous=true y quien consulta no es el autor ni tiene permiso de auditoría', async () => {
      // Arrange — CLIENT_TO_PROFESSIONAL: userId=1 es el autor (cliente), professionalId=5 es el
      // calificado — el profesional (viewer distinto de 1, sin permiso) no debe ver quién lo calificó.
      mockFindByReferenceId.mockResolvedValue({
        ...mockRating,
        isAnonymous: true,
      });

      // Act
      const result = await service.findOne(RATING_REF, fakeUser({ id: 99 }));

      // Assert
      expect(result.userId).toBeNull();
      expect(result.professionalId).toBe(5);
    });

    it('NO debe ocultar el userId cuando quien consulta es el propio autor de la calificación anónima', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        ...mockRating,
        isAnonymous: true,
      });

      // Act — viewer id=1 coincide con rating.userId=1 (es el autor)
      const result = await service.findOne(RATING_REF, fakeUser({ id: 1 }));

      // Assert
      expect(result.userId).toBe(1);
    });

    it('NO debe ocultar el userId cuando quien consulta tiene permiso de auditoría de ratings', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        ...mockRating,
        isAnonymous: true,
      });

      // Act
      const result = await service.findOne(
        RATING_REF,
        fakeUser({ id: 99, permissions: ['ratings.audit:read'] }),
      );

      // Assert
      expect(result.userId).toBe(1);
    });

    it('debe ocultar el professionalId (autor) cuando isAnonymous=true y type=PROFESSIONAL_TO_CLIENT, y quien consulta es el cliente calificado', async () => {
      // Arrange — PROFESSIONAL_TO_CLIENT: professionalId=5 es el autor, userId=1 es el cliente
      // calificado — el cliente (viewer id=1, que además NO tiene perfil profesional) no debe ver
      // qué profesional lo calificó.
      mockFindByReferenceId.mockResolvedValue({
        ...mockRating,
        type: RatingType.PROFESSIONAL_TO_CLIENT,
        isAnonymous: true,
      });
      mockFindProfessionalByUserId.mockResolvedValue(null);

      // Act
      const result = await service.findOne(RATING_REF, fakeUser({ id: 1 }));

      // Assert
      expect(result.professionalId).toBeNull();
      expect(result.userId).toBe(1);
    });

    it('NO debe ocultar el professionalId cuando quien consulta es el propio profesional autor', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        ...mockRating,
        type: RatingType.PROFESSIONAL_TO_CLIENT,
        isAnonymous: true,
      });
      mockFindProfessionalByUserId.mockResolvedValue({ id: 5 });

      // Act — viewer resuelve a professionalId=5, igual al autor de la calificación
      const result = await service.findOne(RATING_REF, fakeUser({ id: 10 }));

      // Assert
      expect(result.professionalId).toBe(5);
    });
  });

  describe('findByUser', () => {
    it('debe retornar las calificaciones del usuario', async () => {
      // Arrange
      mockFindByUser.mockResolvedValue([mockRating]);

      // Act
      const result = await service.findByUser(1, fakeUser());

      // Assert
      expect(result).toHaveLength(1);
      expect(mockFindByUser).toHaveBeenCalledWith(1);
    });

    it('DEF-BE-066: un tercero no ve las calificaciones anónimas que escribió el usuario consultado', async () => {
      // Arrange
      const anonymous = {
        ...mockRating,
        referenceId: 'anon',
        isAnonymous: true,
      };
      const received = {
        ...mockRating,
        referenceId: 'recibida',
        type: RatingType.PROFESSIONAL_TO_CLIENT,
        isAnonymous: true,
      };
      mockFindByUser.mockResolvedValue([mockRating, anonymous, received]);

      // Act
      const result = await service.findByUser(1, fakeUser({ id: 42 }));

      // Assert
      expect(result.map((r) => r.referenceId)).toEqual([
        RATING_REF,
        'recibida',
      ]);
    });

    it.each([
      ['el propio autor', { id: 1 }],
      [
        'el staff de auditoría',
        { id: 42, permissions: ['ratings.audit:read'] },
      ],
    ])('DEF-BE-066: %s sí ve sus calificaciones anónimas', async (_n, who) => {
      // Arrange
      const anonymous = {
        ...mockRating,
        referenceId: 'anon',
        isAnonymous: true,
      };
      mockFindByUser.mockResolvedValue([anonymous]);
      mockFindProfessionalByUserId.mockResolvedValue(null);

      // Act
      const result = await service.findByUser(1, fakeUser(who));

      // Assert
      expect(result.map((r) => r.referenceId)).toEqual(['anon']);
    });
  });

  describe('findByProfessional', () => {
    it('debe retornar las calificaciones activas del profesional', async () => {
      // Arrange
      mockFindByProfessional.mockResolvedValue([mockRating]);

      // Act
      const result = await service.findByProfessional(5, fakeUser());

      // Assert
      expect(result).toHaveLength(1);
      expect(mockFindByProfessional).toHaveBeenCalledWith(5);
    });
  });

  describe('findClientRatings', () => {
    it('debe retornar solo calificaciones de clientes hacia el profesional', async () => {
      // Arrange
      mockFindClientRatings.mockResolvedValue([mockRating]);

      // Act
      const result = await service.findClientRatings(5, fakeUser());

      // Assert
      expect(result).toBeDefined();
      expect(mockFindClientRatings).toHaveBeenCalledWith(5);
    });
  });

  describe('findProfessionalRatings', () => {
    it('debe retornar solo calificaciones de profesionales hacia usuarios', async () => {
      // Arrange
      mockFindProfessionalRatings.mockResolvedValue([]);

      // Act
      await service.findProfessionalRatings(1, fakeUser());

      // Assert
      expect(mockFindProfessionalRatings).toHaveBeenCalledWith(1);
    });
  });

  describe('findByServiceRequest', () => {
    it('debe resolver el servicio por UUID y retornar sus calificaciones', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({ id: SERVICE_PK });
      mockFindByServiceId.mockResolvedValue([mockRating]);

      // Act
      const result = await service.findByServiceRequest(
        SERVICE_REF,
        fakeUser(),
      );

      // Assert
      expect(result).toHaveLength(1);
      expect(mockFindServiceByReferenceId).toHaveBeenCalledWith(SERVICE_REF);
      expect(mockFindByServiceId).toHaveBeenCalledWith(SERVICE_PK);
    });

    it('debe lanzar NotFoundException cuando el servicio no existe', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.findByServiceRequest('no-existe', fakeUser()),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getUserRatingStats', () => {
    it('debe retornar estadísticas con userId como número', async () => {
      // Arrange
      mockAggregateUserStats.mockResolvedValue([
        { _count: { id: 10 }, _avg: { rating: 4.5 } },
        { _count: { id: 5 }, _avg: { rating: 4.2 } },
      ]);

      // Act
      const result = await service.getUserRatingStats(1);

      // Assert
      expect(result.givenRatings).toBe(10);
      expect(result.receivedRatings).toBe(5);
      expect(result.averageGivenRating).toBe(4.5);
      expect(result.averageReceivedRating).toBe(4.2);
    });

    it('debe retornar estadísticas con userId como string numérico', async () => {
      // Arrange
      mockAggregateUserStats.mockResolvedValue([
        { _count: { id: 3 }, _avg: { rating: null } },
        { _count: { id: 0 }, _avg: { rating: null } },
      ]);

      // Act
      const result = await service.getUserRatingStats('1');

      // Assert
      expect(result.averageGivenRating).toBe(0);
      expect(result.averageReceivedRating).toBe(0);
    });
  });

  describe('getUserRatingStatsAsViewer', () => {
    beforeEach(() => {
      mockFindProfessionalByUserId.mockResolvedValue(null);
      mockAggregateUserStats.mockResolvedValue([
        { _count: { id: 1 }, _avg: { rating: 4 } },
        { _count: { id: 2 }, _avg: { rating: 5 } },
      ]);
    });

    it.each<[string, { id: number; permissions?: string[] }]>([
      ['el propio usuario', { id: 7 }],
      ['staff de auditoría', { id: 1, permissions: ['ratings.audit:read'] }],
      ['un administrador', { id: 1, permissions: ['admin:all'] }],
    ])('debe entregar las estadísticas a %s', async (_who, viewer) => {
      const result = await service.getUserRatingStatsAsViewer(
        7,
        fakeUser(viewer),
      );

      expect(result.receivedRatings).toBe(2);
    });

    it('debe responder 403 al consultar las de otro usuario', async () => {
      await expect(
        service.getUserRatingStatsAsViewer(7, fakeUser({ id: 8 })),
      ).rejects.toThrow(ForbiddenException);
      expect(mockAggregateUserStats).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('debe actualizar la calificación (por PK interna) cuando el userId coincide y está dentro de la ventana de 24h', async () => {
      // Arrange
      const recentRating = { ...mockRating, createdAt: new Date() };
      mockFindByReferenceId.mockResolvedValue(recentRating);
      mockUpdate.mockResolvedValue({ ...recentRating, rating: 3 });
      const dto = { rating: 3 } as never;

      // Act
      const result = await service.update(RATING_REF, fakeUser(), dto);

      // Assert
      expect(mockUpdate).toHaveBeenCalledWith(RATING_PK, { rating: 3 });
      expect(result).toBeDefined();
    });

    it('DEF-BE-065: debe mapear comment a la columna review y descartar campos que no son columnas', async () => {
      // Arrange
      const recentRating = { ...mockRating, createdAt: new Date() };
      mockFindByReferenceId.mockResolvedValue(recentRating);
      mockUpdate.mockResolvedValue(recentRating);
      const dto = {
        rating: 2,
        comment: 'Cambié de opinión',
        isAnonymous: true,
        criteria: { quality: 2 },
        metadata: { origen: 'app' },
      } as never;

      // Act
      await service.update(RATING_REF, fakeUser(), dto);

      // Assert
      expect(mockUpdate).toHaveBeenCalledWith(RATING_PK, {
        rating: 2,
        review: 'Cambié de opinión',
        isAnonymous: true,
        criteria: { quality: 2 },
      });
    });

    it('debe lanzar ForbiddenException cuando el userId no es el autor de la calificación', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({ ...mockRating, userId: 99 });

      // Act & Assert
      await expect(service.update(RATING_REF, fakeUser(), {})).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('debe lanzar BadRequestException cuando han pasado más de 24 horas desde la creación', async () => {
      // Arrange
      const oldDate = new Date(Date.now() - 25 * 60 * 60 * 1000);
      mockFindByReferenceId.mockResolvedValue({
        ...mockRating,
        createdAt: oldDate,
      });

      // Act & Assert
      await expect(service.update(RATING_REF, fakeUser(), {})).rejects.toThrow(
        BadRequestException,
      );
    });

    it('DEF-BE-064: no se puede editar una calificación ya borrada (404)', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        ...mockRating,
        createdAt: new Date(),
        isActive: false,
      });

      // Act & Assert
      await expect(service.update(RATING_REF, fakeUser(), {})).rejects.toThrow(
        NotFoundException,
      );
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('debe desactivar (soft-delete) la calificación dentro de la ventana de 24h', async () => {
      // Arrange
      const recentRating = { ...mockRating, createdAt: new Date() };
      mockFindByReferenceId.mockResolvedValue(recentRating);
      mockDeactivate.mockResolvedValue(undefined);

      // Act
      await service.remove(RATING_REF, fakeUser());

      // Assert
      expect(mockDeactivate).toHaveBeenCalledWith(RATING_PK);
    });

    it('debe lanzar ForbiddenException cuando el userId no es el autor', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({ ...mockRating, userId: 99 });

      // Act & Assert
      await expect(service.remove(RATING_REF, fakeUser())).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('debe lanzar BadRequestException cuando han pasado más de 24 horas', async () => {
      // Arrange
      const oldDate = new Date(Date.now() - 25 * 60 * 60 * 1000);
      mockFindByReferenceId.mockResolvedValue({
        ...mockRating,
        createdAt: oldDate,
      });

      // Act & Assert
      await expect(service.remove(RATING_REF, fakeUser())).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('reportRating', () => {
    it('debe registrar el reporte a nombre de quien reporta (por PK interna)', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({ ...mockRating, userId: 99 });
      mockReport.mockResolvedValue({ ...mockRating, isReported: true });

      // Act
      const result = await service.reportRating(
        RATING_REF,
        fakeUser(),
        'Contenido inapropiado',
      );

      // Assert
      expect(mockReport).toHaveBeenCalledWith(
        RATING_PK,
        1,
        'Contenido inapropiado',
      );
      expect(result).toBeDefined();
    });

    it('debe devolver el motivo del reporte en null a quien no modera', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({ ...mockRating, userId: 99 });
      mockReport.mockResolvedValue({
        ...mockRating,
        userId: 99,
        isReported: true,
        reportReason: 'Contenido inapropiado',
      });

      // Act
      const result = await service.reportRating(
        RATING_REF,
        fakeUser(),
        'Contenido inapropiado',
      );

      // Assert
      expect(result.isReported).toBe(true);
      expect(result.reportReason).toBeNull();
    });

    it('debe responder 409 cuando el usuario ya reportó esa calificación', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({ ...mockRating, userId: 99 });
      mockReport.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('duplicado', {
          code: PrismaErrorCodes.UniqueConstraintFailed,
          clientVersion: 'test',
        }),
      );

      // Act & Assert
      await expect(
        service.reportRating(RATING_REF, fakeUser(), 'razón'),
      ).rejects.toThrow(ConflictException);
    });

    it('debe responder 429 cuando el usuario alcanzó el límite diario de reportes', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({ ...mockRating, userId: 99 });
      mockConfigGet.mockReturnValue(3);
      mockCountReportsBySince.mockResolvedValue(3);

      // Act
      const error = await service
        .reportRating(RATING_REF, fakeUser(), 'razón')
        .catch((e: unknown) => e);

      // Assert
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
      expect(mockReport).not.toHaveBeenCalled();
    });

    it('debe lanzar BadRequestException cuando el usuario intenta reportar su propia calificación', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({ ...mockRating, userId: 1 });

      // Act & Assert
      await expect(
        service.reportRating(RATING_REF, fakeUser(), 'razón'),
      ).rejects.toThrow(BadRequestException);
      expect(mockReport).not.toHaveBeenCalled();
    });
  });

  describe('getAverageRating', () => {
    it('debe retornar el rating promedio cuando hay calificaciones', async () => {
      // Arrange
      mockGetAggregateAndRatings.mockResolvedValue([
        { _avg: { rating: 4.5 }, _count: { id: 10 } },
        [
          { rating: 5, criteria: null },
          { rating: 4, criteria: { puntualidad: 5, calidad: 4 } },
        ],
      ]);

      // Act
      const result = await service.getAverageRating(5);

      // Assert
      expect(result.totalRatings).toBe(10);
      expect(result.averageRating).toBe(4.5);
    });

    it('debe retornar valores en cero cuando no hay calificaciones', async () => {
      // Arrange
      mockGetAggregateAndRatings.mockResolvedValue([
        { _avg: { rating: null }, _count: { id: 0 } },
        [],
      ]);

      // Act
      const result = await service.getAverageRating(5);

      // Assert
      expect(result.averageRating).toBe(0);
      expect(result.totalRatings).toBe(0);
      expect(result.ratingDistribution).toEqual({
        '1': 0,
        '2': 0,
        '3': 0,
        '4': 0,
        '5': 0,
      });
    });
  });

  describe('getTopRatedProfessionals', () => {
    it('debe retornar profesionales ordenados por rating con el limit indicado', async () => {
      // Arrange
      const grouped = [
        { professionalId: 5, _avg: { rating: 4.9 }, _count: { id: 20 } },
        { professionalId: 3, _avg: { rating: 4.7 }, _count: { id: 15 } },
      ];
      mockGroupTopRated.mockResolvedValue(grouped);

      // Act
      const result = await service.getTopRatedProfessionals(5);

      // Assert
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        professionalId: '5',
        averageRating: 4.9,
        totalRatings: 20,
      });
      expect(mockGroupTopRated).toHaveBeenCalledWith(5);
    });
  });

  describe('getRecentRatings', () => {
    it('debe retornar las calificaciones más recientes con el limit indicado', async () => {
      // Arrange
      mockFindRecent.mockResolvedValue([mockRating]);

      // Act
      const result = await service.getRecentRatings(20, fakeUser());

      // Assert
      expect(result).toHaveLength(1);
      expect(mockFindRecent).toHaveBeenCalledWith(20);
    });
  });
});
