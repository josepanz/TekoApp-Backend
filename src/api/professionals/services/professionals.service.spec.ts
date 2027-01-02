import { Test, TestingModule } from '@nestjs/testing';
import { auditStorage } from '@core/database/services/prisma.service';
import {
  BadRequestException,
  ForbiddenException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { ProfessionalsService } from './professionals.service';
import { mapProfessionalToResponse } from '../helpers/professional-response.helper';
import { ProfessionalsDbService } from '@modules/professionals-db/services/professionals-db.service';
import { ProfessionalPositionDbService } from '@modules/professional-position-db/services/professional-position-db.service';
import { LivePositionDbService } from '@modules/live-position-db/services/live-position-db.service';
import { LocationHistoryDbService } from '@modules/location-history-db/services/location-history-db.service';
import { ReportService } from '@modules/report/services/report.service';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { UploadsService } from '@api/uploads/services/uploads.service';
import { ConfigService } from '@nestjs/config';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';

const mockCreate = jest.fn();
const mockFindMany = jest.fn();
const mockFindAllForExport = jest.fn();
const mockFindNearby = jest.fn();
const mockFindById = jest.fn();
const mockFindByUserId = jest.fn();
const mockFindProfessionalIdByUserId = jest.fn();
const mockFindProfessionalByReferenceId = jest.fn();
const mockUpdate = jest.fn();
const mockUpdateConditional = jest.fn();
const mockFindStatusHistory = jest.fn();
const mockFindServices = jest.fn();
const mockFindReviews = jest.fn();
const mockGetStats = jest.fn();
const mockSearchBySkills = jest.fn();
const mockGetTopRated = jest.fn();
const mockGenerate = jest.fn();
const mockHasActiveServiceWith = jest.fn();
const mockNotificationsCreate = jest.fn();

const mockGetPresignedUrl = jest.fn();
const mockFindIdByReferenceId = jest.fn();
const mockFindCategoryIdByReferenceId = jest.fn();
const SECRET = 'secreto-de-prueba';

// Identificadores públicos ficticios (UUID v4).
const PROFESSIONAL_REFERENCE_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const CATEGORY_REFERENCE_ID = '1b4e28ba-2fa1-41d2-883f-0016d3cca427';
const CLIENT_REFERENCE_ID = '6fa459ea-ee8a-4ca4-894e-db77e160355e';

const mockProfessional = {
  id: 1,
  referenceId: PROFESSIONAL_REFERENCE_ID,
  userId: 10,
  categoryId: 2,
  description: 'Plomero',
  hourlyRate: 50000,
  fixedRate: null,
  skills: ['plomería'],
  certifications: [],
  yearsOfExperience: 5,
  isAvailable: true,
  isOnline: false,
  status: 'APPROVED',
  isActive: true,
  verificationStatus: 'VERIFIED',
  requiredDocumentsVerified: true,
  currentLatitude: -25.2637,
  currentLongitude: -57.5759,
  lastLocationUpdate: null,
  totalServices: 3,
  averageRating: 4.5,
  totalRatings: 2,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  checksum: 'interno',
  createdBy: 'sistema',
  user: {
    id: 10,
    referenceId: 'user-ref-10',
    firstName: 'Ana',
    lastName: 'Gómez',
    email: 'ana@example.com',
    phoneNumber: '+595981111111',
    documentNumber: 'DOC-998877',
    status: 'ACTIVE',
    lastLogin: new Date('2026-12-01T00:00:00Z'),
    shareContactInfo: true,
    avatarKey: null as string | null,
  },
  category: {
    id: 2,
    referenceId: CATEGORY_REFERENCE_ID,
    name: 'Plomería',
    slug: 'plomeria',
    icon: null,
    color: null,
    status: 'ACTIVE',
  },
};

/** Respuesta esperada para el propio profesional / gestión (contacto y ubicación exacta). */
function fullView(p: unknown = mockProfessional) {
  return mapProfessionalToResponse(p as never, {
    includeContact: true,
    includeAccountState: true,
    exactLocation: true,
    obfuscationSecret: SECRET,
    avatarUrl: null,
  });
}

/** Cliente con un servicio en curso: contacto (si se comparte) y ubicación exacta, sin estado de cuenta. */
function linkedView(p: unknown = mockProfessional) {
  return mapProfessionalToResponse(p as never, {
    includeContact: true,
    includeAccountState: false,
    exactLocation: true,
    obfuscationSecret: SECRET,
    avatarUrl: null,
  });
}

/** Respuesta esperada para un tercero sin vínculo (sin contacto, ubicación aproximada). */
function publicView(p: unknown = mockProfessional) {
  return mapProfessionalToResponse(p as never, {
    includeContact: false,
    includeAccountState: false,
    exactLocation: false,
    obfuscationSecret: SECRET,
    avatarUrl: null,
  });
}

function fakeUser(
  overrides: { id?: number; referenceId?: string; permissions?: string[] } = {},
) {
  return {
    id: overrides.id ?? 1,
    referenceId: overrides.referenceId ?? 'ref-viewer',
    permissions: overrides.permissions ?? [],
  } as never;
}

const mockLiveUpsert = jest.fn();
const mockHistoryRecord = jest.fn();

const ADMIN = { id: 99, referenceId: 'admin-ref-99' };

const mockFindManyForAdmin = jest.fn();

describe('ProfessionalsService', () => {
  let service: ProfessionalsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProfessionalsService,
        {
          provide: ProfessionalsDbService,
          useValue: {
            create: mockCreate,
            findMany: mockFindMany,
            findAllForExport: mockFindAllForExport,
            findManyForAdmin: mockFindManyForAdmin,
            findNearby: mockFindNearby,
            findById: mockFindById,
            findByUserId: mockFindByUserId,
            findProfessionalIdByUserId: mockFindProfessionalIdByUserId,
            findProfessionalByReferenceId: mockFindProfessionalByReferenceId,
            findIdByReferenceId: mockFindIdByReferenceId,
            findCategoryIdByReferenceId: mockFindCategoryIdByReferenceId,
            update: mockUpdate,
            updateConditional: mockUpdateConditional,
            findStatusHistory: mockFindStatusHistory,
            findServices: mockFindServices,
            findReviews: mockFindReviews,
            getStats: mockGetStats,
            searchBySkills: mockSearchBySkills,
            getTopRated: mockGetTopRated,
          },
        },
        {
          provide: ProfessionalPositionDbService,
          useValue: { hasActiveServiceWith: mockHasActiveServiceWith },
        },
        {
          provide: LivePositionDbService,
          useValue: { upsert: mockLiveUpsert },
        },
        {
          provide: LocationHistoryDbService,
          useValue: { record: mockHistoryRecord },
        },
        {
          provide: ReportService,
          useValue: { generate: mockGenerate },
        },
        {
          provide: NotificationsService,
          useValue: { create: mockNotificationsCreate },
        },
        {
          provide: UploadsService,
          useValue: { getPresignedUrl: mockGetPresignedUrl },
        },
        {
          provide: ConfigService,
          useValue: { get: () => SECRET },
        },
      ],
    }).compile();

    service = module.get<ProfessionalsService>(ProfessionalsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
    mockHasActiveServiceWith.mockReset();
    mockGetPresignedUrl.mockReset();
  });

  describe('registerProfessional', () => {
    it('debe retornar el profesional creado desde la base de datos', async () => {
      // Arrange
      const dto = {
        categoryReferenceId: CATEGORY_REFERENCE_ID,
        bio: 'Plomero experto',
      } as never;
      mockCreate.mockResolvedValue(mockProfessional);

      // Act
      const result = await service.registerProfessional(dto, 10);

      // Assert
      expect(mockCreate).toHaveBeenCalledWith(dto, 10);
      expect(result).toEqual(fullView());
    });
  });

  describe('getProfessionals', () => {
    it('debe retornar lista de profesionales con filtros aplicados', async () => {
      // Arrange
      const query = {
        categoryReferenceId: CATEGORY_REFERENCE_ID,
        minRating: 4,
        isAvailable: true,
        page: 1,
        pageSize: 10,
      } as never;
      const mockResult = { data: [mockProfessional], pagination: { total: 1 } };
      mockFindMany.mockResolvedValue(mockResult);

      // Act
      const result = await service.getProfessionals(query, fakeUser());

      // Assert
      expect(mockFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          categoryReferenceId: CATEGORY_REFERENCE_ID,
          minRating: 4,
          isAvailable: true,
        }),
        query,
      );
      expect(result).toEqual({
        data: [publicView()],
        pagination: { total: 1 },
      });
    });

    it('debe pasar el filtro search tal cual (W-03)', async () => {
      // Arrange
      const query = { search: 'Juan Perez', page: 1, pageSize: 10 } as never;
      const mockResult = { data: [], pagination: { total: 0 } };
      mockFindMany.mockResolvedValue(mockResult);

      // Act
      await service.getProfessionals(query, fakeUser());

      // Assert
      expect(mockFindMany).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'Juan Perez' }),
        query,
      );
    });
  });

  describe('exportToCsv', () => {
    it('debe pedir los profesionales con los mismos filtros que getProfessionals, sin paginar', async () => {
      // Arrange
      const query = {
        categoryReferenceId: CATEGORY_REFERENCE_ID,
        minRating: 4,
        isAvailable: true,
      } as never;
      mockFindAllForExport.mockResolvedValue([
        {
          referenceId: mockProfessional.referenceId,
          user: {
            firstName: 'Juan',
            lastName: 'Pérez',
            email: 'juan@example.com',
          },
          category: { name: 'Plomería' },
          status: 'APPROVED',
          verificationStatus: 'VERIFIED',
          isAvailable: true,
          averageRating: 4.5,
          totalRatings: 10,
          hourlyRate: 50000,
          createdAt: new Date('2026-01-01'),
        },
      ]);
      mockGenerate.mockResolvedValue(Buffer.from('csv-content'));

      // Act
      const result = await service.exportToCsv(query);

      // Assert
      expect(mockFindAllForExport).toHaveBeenCalledWith(
        expect.objectContaining({
          categoryReferenceId: CATEGORY_REFERENCE_ID,
          minRating: 4,
          isAvailable: true,
        }),
      );
      expect(mockGenerate).toHaveBeenCalledWith(
        expect.objectContaining({
          items: [
            expect.objectContaining({
              referenceId: mockProfessional.referenceId,
              firstName: 'Juan',
              lastName: 'Pérez',
              category: 'Plomería',
            }),
          ],
        }),
        { format: 'csv' },
      );
      expect(result.format).toBe('csv');
      expect(result.filename).toMatch(/^profesionales-\d{4}-\d{2}-\d{2}\.csv$/);
    });
  });

  describe('getNearbyProfessionals', () => {
    it('debe retornar profesionales cercanos al punto geográfico indicado', async () => {
      // Arrange
      const query = {
        latitude: -25.2867,
        longitude: -57.647,
        radius: 10,
        categoryReferenceId: CATEGORY_REFERENCE_ID,
      };
      mockFindNearby.mockResolvedValue([mockProfessional]);

      // Act
      const result = await service.getNearbyProfessionals(query, fakeUser());

      // Assert
      expect(mockFindNearby).toHaveBeenCalledWith(
        query.latitude,
        query.longitude,
        query.radius,
        query.categoryReferenceId,
        true,
      );
      expect(result).toEqual([publicView()]);
    });
  });

  describe('campos de respuesta (S2-API3, H-02)', () => {
    it('a un tercero no le devuelve contacto, documento, ids internos ni la ubicación exacta', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue({
        ...mockProfessional,
        user: {
          ...mockProfessional.user,
          avatarKey: 'avatars/user-ref-10/a.jpg',
        },
      });
      mockHasActiveServiceWith.mockResolvedValue(false);
      mockGetPresignedUrl.mockResolvedValue('https://s3/firmada');

      // Act
      const result = await service.getProfessionalByReference(
        PROFESSIONAL_REFERENCE_ID,
        fakeUser({ id: 2 }),
      );
      const json = JSON.stringify(result);

      // Assert
      expect(Object.keys(result.user).sort()).toEqual(
        ['avatarUrl', 'firstName', 'lastName', 'referenceId'].sort(),
      );
      expect(result.user.avatarUrl).toBe('https://s3/firmada');
      expect(result).not.toHaveProperty('id');
      expect(result).not.toHaveProperty('userId');
      expect(result).not.toHaveProperty('categoryId');
      expect(result.category).not.toHaveProperty('id');
      expect(result.category.referenceId).toBe(CATEGORY_REFERENCE_ID);
      expect(result.referenceId).toBe(PROFESSIONAL_REFERENCE_ID);
      expect(result).not.toHaveProperty('isActive');
      expect(result).not.toHaveProperty('changedReason');
      expect(result.isLocationApproximate).toBe(true);
      expect(result.currentLatitude).not.toBe(mockProfessional.currentLatitude);
      for (const secret of [
        'ana@example.com',
        '+595981111111',
        'DOC-998877',
        'lastLogin',
        'checksum',
        'avatars/',
      ]) {
        expect(json).not.toContain(secret);
      }
    });

    it('a un cliente con servicio en curso le da la ubicación exacta, pero sin contacto si el profesional no lo comparte', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue({
        ...mockProfessional,
        user: { ...mockProfessional.user, shareContactInfo: false },
      });
      mockHasActiveServiceWith.mockResolvedValue(true);

      // Act
      const result = await service.getProfessionalByReference(
        PROFESSIONAL_REFERENCE_ID,
        fakeUser({ id: 2, referenceId: 'cliente-vinculado' }),
      );

      // Assert
      expect(result.isLocationApproximate).toBe(false);
      expect(result.currentLatitude).toBe(mockProfessional.currentLatitude);
      expect(result.user).not.toHaveProperty('email');
      expect(result.user).not.toHaveProperty('phoneNumber');
    });

    it('el propio profesional ve su contacto y su ubicación exacta sin consultar vínculos', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);

      // Act
      const result = await service.getProfessionalByReference(
        PROFESSIONAL_REFERENCE_ID,
        fakeUser({ id: 10 }),
      );

      // Assert
      expect(result.user.email).toBe('ana@example.com');
      expect(result.isLocationApproximate).toBe(false);
      expect(mockHasActiveServiceWith).not.toHaveBeenCalled();
    });

    it('los listados nunca traen contacto de terceros ni consultan vínculos por ítem; admin ve la ubicación exacta', async () => {
      // Arrange
      mockFindMany.mockResolvedValue({
        data: [mockProfessional],
        pagination: {},
      });
      mockGetTopRated.mockResolvedValue([mockProfessional]);

      // Act
      const asClient = await service.getProfessionals(
        {} as never,
        fakeUser({ id: 2 }),
      );
      const asAdmin = await service.getTopRatedProfessionals(
        {} as never,
        fakeUser({ id: 3, permissions: [PERMISSIONS.ADMIN.ALL] }),
      );

      // Assert
      expect(asClient.data[0].user).not.toHaveProperty('email');
      expect(asClient.data[0].isLocationApproximate).toBe(true);
      expect(asAdmin[0].isLocationApproximate).toBe(false);
      expect(mockHasActiveServiceWith).not.toHaveBeenCalled();
    });

    it('si firmar la URL del avatar falla, responde igual con avatarUrl null', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue({
        ...mockProfessional,
        user: { ...mockProfessional.user, avatarKey: 'avatars/x.jpg' },
      });
      mockGetPresignedUrl.mockRejectedValue(new Error('S3 caído'));

      // Act
      const result = await service.getProfessionalByReference(
        PROFESSIONAL_REFERENCE_ID,
        fakeUser({ id: 10 }),
      );

      // Assert
      expect(result.user.avatarUrl).toBeNull();
    });
  });

  describe('getProfessionalByReference', () => {
    it('debe retornar el profesional cuando el referenceId existe', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);

      // Act
      const result = await service.getProfessionalByReference(
        PROFESSIONAL_REFERENCE_ID,
        fakeUser(),
      );

      // Assert
      expect(mockFindProfessionalByReferenceId).toHaveBeenCalledWith(
        PROFESSIONAL_REFERENCE_ID,
      );
      expect(result).toEqual(publicView());
    });
  });

  describe('updateProfessionalByReference', () => {
    it('debe actualizar el profesional cuando el userId coincide con el dueño del perfil', async () => {
      // Arrange
      const dto = { bio: 'Nueva bio' } as never;
      const updatedProfessional = { ...mockProfessional, bio: 'Nueva bio' };
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);
      mockUpdate.mockResolvedValue(updatedProfessional);

      // Act
      const result = await service.updateProfessionalByReference(
        PROFESSIONAL_REFERENCE_ID,
        dto,
        10,
      );

      // Assert
      expect(mockFindProfessionalByReferenceId).toHaveBeenCalledWith(
        PROFESSIONAL_REFERENCE_ID,
      );
      expect(mockUpdate).toHaveBeenCalledWith(1, dto);
      expect(result).toEqual(fullView(updatedProfessional));
    });

    it('debe lanzar ForbiddenException cuando el userId no coincide con el dueño del perfil', async () => {
      // Arrange
      const dto = { bio: 'Bio intento' } as never;
      mockFindProfessionalByReferenceId.mockResolvedValue({
        ...mockProfessional,
        userId: 99,
      });

      // Act & Assert
      await expect(
        service.updateProfessionalByReference(
          PROFESSIONAL_REFERENCE_ID,
          dto,
          10,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });

  describe('updateProfessionalByReference (categoría por referenceId)', () => {
    it('debe resolver la categoría por su referenceId y conectarla por su id interno', async () => {
      // Arrange
      const dto = {
        description: 'Nueva descripción',
        categoryReferenceId: CATEGORY_REFERENCE_ID,
      } as never;
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);
      mockFindCategoryIdByReferenceId.mockResolvedValue(7);
      mockUpdate.mockResolvedValue(mockProfessional);

      // Act
      await service.updateProfessionalByReference(
        PROFESSIONAL_REFERENCE_ID,
        dto,
        10,
      );

      // Assert
      expect(mockFindCategoryIdByReferenceId).toHaveBeenCalledWith(
        CATEGORY_REFERENCE_ID,
      );
      expect(mockUpdate).toHaveBeenCalledWith(1, {
        description: 'Nueva descripción',
        category: { connect: { id: 7 } },
      });
    });

    it('no debe resolver categoría cuando el body no trae categoryReferenceId', async () => {
      // Arrange
      const dto = { description: 'Solo descripción' } as never;
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);
      mockUpdate.mockResolvedValue(mockProfessional);

      // Act
      await service.updateProfessionalByReference(
        PROFESSIONAL_REFERENCE_ID,
        dto,
        10,
      );

      // Assert
      expect(mockFindCategoryIdByReferenceId).not.toHaveBeenCalled();
      expect(mockUpdate).toHaveBeenCalledWith(1, {
        description: 'Solo descripción',
      });
    });

    it('debe propagar BadRequestException y no escribir cuando la categoría no existe', async () => {
      // Arrange
      const dto = { categoryReferenceId: CATEGORY_REFERENCE_ID } as never;
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);
      mockFindCategoryIdByReferenceId.mockRejectedValue(
        new BadRequestException('La categoría no existe'),
      );

      // Act & Assert
      await expect(
        service.updateProfessionalByReference(
          PROFESSIONAL_REFERENCE_ID,
          dto,
          10,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });

  describe('getMyProfessionalProfile', () => {
    it('debe retornar el perfil profesional del usuario autenticado', async () => {
      // Arrange
      mockFindByUserId.mockResolvedValue(mockProfessional);

      // Act
      const result = await service.getMyProfessionalProfile(10);

      // Assert
      expect(mockFindByUserId).toHaveBeenCalledWith(10);
      expect(result).toEqual(fullView());
    });
  });

  describe('updateAvailability', () => {
    it('debe actualizar la disponibilidad cuando el userId coincide', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);
      mockUpdate.mockResolvedValue({ ...mockProfessional, isAvailable: false });

      // Act
      const result = await service.updateAvailability(
        PROFESSIONAL_REFERENCE_ID,
        false,
        10,
      );

      // Assert
      expect(mockUpdate).toHaveBeenCalledWith(1, { isAvailable: false });
      expect(result).toBeDefined();
    });

    it('debe lanzar ForbiddenException cuando el userId no es el dueño', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue({
        ...mockProfessional,
        userId: 55,
      });

      // Act & Assert
      await expect(
        service.updateAvailability(PROFESSIONAL_REFERENCE_ID, true, 10),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('updateLocation', () => {
    it('debe actualizar la ubicación cuando el userId coincide', async () => {
      // Arrange
      const dto = { latitude: -25.3, longitude: -57.65 };
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);
      mockUpdate.mockResolvedValue(mockProfessional);

      // Act
      await service.updateLocation(PROFESSIONAL_REFERENCE_ID, dto, 10);

      // Assert
      expect(mockUpdate).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          currentLatitude: dto.latitude,
          currentLongitude: dto.longitude,
        }),
      );
      expect(mockLiveUpsert).toHaveBeenCalledWith(
        1,
        dto.latitude,
        dto.longitude,
      );
      expect(mockHistoryRecord).toHaveBeenCalledWith(
        1,
        dto.latitude,
        dto.longitude,
      );
    });

    it('debe lanzar ForbiddenException cuando el userId no es el dueño', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue({
        ...mockProfessional,
        userId: 55,
      });
      const dto = { latitude: -25.3, longitude: -57.65 };

      // Act & Assert
      await expect(
        service.updateLocation(PROFESSIONAL_REFERENCE_ID, dto, 10),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('visibilidad de profesionales no aprobados (DEF-BE-023)', () => {
    const pending = { ...mockProfessional, status: 'PENDING' };

    it('debe responder NotFoundException a un cliente por referenceId si el profesional no está APPROVED', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue(pending);

      // Act & Assert
      await expect(
        service.getProfessionalByReference(
          PROFESSIONAL_REFERENCE_ID,
          fakeUser({ id: 99 }),
        ),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.getProfessionalStats(
          PROFESSIONAL_REFERENCE_ID,
          fakeUser({ id: 99 }),
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe seguir mostrando a un SUSPENDED al cliente con servicio activo con él (DEF-BE-030) y 404 a los demás', async () => {
      // Arrange
      const suspended = {
        ...mockProfessional,
        status: 'SUSPENDED',
        isActive: false,
      };
      mockFindProfessionalByReferenceId.mockResolvedValue(suspended);
      mockHasActiveServiceWith.mockImplementation((ref: string) =>
        Promise.resolve(ref === 'cliente-con-servicio'),
      );
      const linked = fakeUser({ id: 99, referenceId: 'cliente-con-servicio' });
      const other = fakeUser({ id: 98, referenceId: 'otro' });

      // Act & Assert
      // El cliente vinculado ve contacto (comparte) y la ubicación exacta.
      await expect(
        service.getProfessionalByReference(PROFESSIONAL_REFERENCE_ID, linked),
      ).resolves.toEqual(linkedView(suspended));
      await expect(
        service.getProfessionalByReference(PROFESSIONAL_REFERENCE_ID, other),
      ).rejects.toThrow(NotFoundException);
      expect(mockHasActiveServiceWith).toHaveBeenCalledWith(
        'cliente-con-servicio',
        suspended.id,
      );
    });

    it('debe tratar como no visible a un profesional APPROVED pero inactivo', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue({
        ...mockProfessional,
        isActive: false,
      });

      // Act & Assert
      await expect(
        service.getProfessionalByReference(
          PROFESSIONAL_REFERENCE_ID,
          fakeUser({ id: 99 }),
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe permitirlo a admin, a un gestor de profesionales y al propio profesional', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue(pending);

      // Act & Assert
      for (const viewer of [
        fakeUser({ id: 99, permissions: ['admin:all'] }),
        fakeUser({
          id: 99,
          permissions: ['professionals.verification:manage'],
        }),
        fakeUser({ id: mockProfessional.userId }),
      ]) {
        await expect(
          service.getProfessionalByReference(PROFESSIONAL_REFERENCE_ID, viewer),
        ).resolves.toBeDefined();
      }
    });

    it('debe pedir todos los estados (onlyApproved=false) a admin y solo APPROVED a un cliente', async () => {
      // Arrange
      mockFindMany.mockResolvedValue({ data: [], pagination: {} });
      mockFindNearby.mockResolvedValue([]);
      mockSearchBySkills.mockResolvedValue({ data: [], pagination: {} });
      mockGetTopRated.mockResolvedValue([]);
      const admin = fakeUser({ id: 1, permissions: ['admin:all'] });
      const client = fakeUser({ id: 2 });

      // Act
      await service.getProfessionals({} as never, admin);
      await service.getProfessionals({} as never, client);
      await service.searchBySkills({ skills: 'a' } as never, admin);
      await service.getTopRatedProfessionals({} as never, admin);

      // Assert
      expect(mockFindMany).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ onlyApproved: false }),
        {},
      );
      expect(mockFindMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ onlyApproved: true }),
        {},
      );
      expect(mockSearchBySkills).toHaveBeenCalledWith(
        ['a'],
        { skills: 'a' },
        false,
      );
      expect(mockGetTopRated).toHaveBeenCalledWith(undefined, undefined, false);
    });
  });

  describe('getProfessionalServices', () => {
    it('debe retornar los servicios del profesional paginados', async () => {
      // Arrange
      const query = { page: 1, pageSize: 10, status: 'COMPLETED' };
      const mockResult = { data: [], pagination: { total: 0 } };
      mockFindServices.mockResolvedValue(mockResult);
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);

      // Act
      const result = await service.getProfessionalServices(
        PROFESSIONAL_REFERENCE_ID,
        query as never,
        fakeUser({ id: mockProfessional.userId }),
      );

      // Assert
      expect(mockFindServices).toHaveBeenCalledWith(1, query, query.status);
      expect(result).toEqual(mockResult);
    });

    it('debe permitir el listado a quien gestiona profesionales', async () => {
      // Arrange
      mockFindServices.mockResolvedValue({ data: [], pagination: {} });
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);

      // Act & Assert
      await expect(
        service.getProfessionalServices(
          PROFESSIONAL_REFERENCE_ID,
          {} as never,
          fakeUser({ id: 99, permissions: [PERMISSIONS.ADMIN.ALL] }),
        ),
      ).resolves.toBeDefined();
    });

    it('debe responder NotFoundException a otro usuario aunque el profesional esté APPROVED', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);

      // Act & Assert
      await expect(
        service.getProfessionalServices(
          PROFESSIONAL_REFERENCE_ID,
          {} as never,
          fakeUser({ id: 99 }),
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockFindServices).not.toHaveBeenCalled();
    });
  });

  describe('getProfessionalReviews', () => {
    const pagination = { total: 0, page: 1, pageSize: 5, totalPages: 0 };

    it('debe retornar las reseñas del profesional mapeadas (sin exponer la fila cruda de Users)', async () => {
      // Arrange
      const query = { page: 1, pageSize: 5 } as never;
      mockFindReviews.mockResolvedValue({
        data: [
          {
            referenceId: 'rating-uuid-1',
            userId: 3,
            professionalId: 1,
            type: 'CLIENT_TO_PROFESSIONAL',
            rating: 4.5,
            review: 'Excelente',
            isAnonymous: false,
            createdAt: new Date('2026-01-01'),
            user: {
              id: 3,
              referenceId: CLIENT_REFERENCE_ID,
              email: 'cliente@example.com',
              firstName: 'Juan',
              lastName: 'Pérez',
              phoneNumber: null,
              password: 'nunca-deberia-salir',
            },
          },
        ],
        pagination,
      });
      mockFindProfessionalIdByUserId.mockResolvedValue(null);
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);

      // Act
      const result = await service.getProfessionalReviews(
        PROFESSIONAL_REFERENCE_ID,
        query,
        fakeUser({ id: 99 }),
      );

      // Assert
      expect(mockFindReviews).toHaveBeenCalledWith(1, query);
      expect(result.pagination).toEqual(pagination);
      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toEqual({
        id: 'rating-uuid-1',
        userReferenceId: CLIENT_REFERENCE_ID,
        rating: 4.5,
        review: 'Excelente',
        type: 'CLIENT_TO_PROFESSIONAL',
        isAnonymous: false,
        createdAt: new Date('2026-01-01'),
        user: { firstName: 'Juan', lastName: 'Pérez' },
      });
    });

    it('debe ocultar el usuario cuando la reseña es anónima y quien consulta no es el autor ni tiene permiso de auditoría', async () => {
      // Arrange
      mockFindReviews.mockResolvedValue({
        data: [
          {
            referenceId: 'rating-uuid-2',
            userId: 3,
            professionalId: 1,
            type: 'CLIENT_TO_PROFESSIONAL',
            rating: 5,
            review: null,
            isAnonymous: true,
            createdAt: new Date('2026-01-01'),
            user: {
              id: 3,
              referenceId: CLIENT_REFERENCE_ID,
              email: 'cliente@example.com',
              firstName: 'Juan',
              lastName: 'Pérez',
              phoneNumber: null,
            },
          },
        ],
        pagination,
      });
      mockFindProfessionalIdByUserId.mockResolvedValue(null);
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);

      // Act — viewer id=99, sin permiso de auditoría, no es el autor (autor es userId=3)
      const result = await service.getProfessionalReviews(
        PROFESSIONAL_REFERENCE_ID,
        {} as never,
        fakeUser({ id: 99 }),
      );

      // Assert
      expect(result.data[0].user).toBeNull();
      expect(result.data[0].userReferenceId).toBeNull();
    });

    it('NO debe ocultar el usuario cuando quien consulta tiene permiso de auditoría de ratings', async () => {
      // Arrange
      mockFindReviews.mockResolvedValue({
        data: [
          {
            referenceId: 'rating-uuid-3',
            userId: 3,
            professionalId: 1,
            type: 'CLIENT_TO_PROFESSIONAL',
            rating: 3,
            review: null,
            isAnonymous: true,
            createdAt: new Date('2026-01-01'),
            user: {
              id: 3,
              referenceId: CLIENT_REFERENCE_ID,
              email: 'cliente@example.com',
              firstName: 'Juan',
              lastName: 'Pérez',
              phoneNumber: null,
            },
          },
        ],
        pagination,
      });
      mockFindProfessionalIdByUserId.mockResolvedValue(null);
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);

      // Act
      const result = await service.getProfessionalReviews(
        PROFESSIONAL_REFERENCE_ID,
        {} as never,
        fakeUser({ id: 99, permissions: ['ratings.audit:read'] }),
      );

      // Assert
      expect(result.data[0].user).not.toBeNull();
    });
  });

  describe('getProfessionalStats', () => {
    it('debe retornar las estadísticas del profesional', async () => {
      // Arrange
      const mockStats = {
        totalServices: 50,
        completedServices: 45,
        averageRating: 4.8,
      };
      mockGetStats.mockResolvedValue(mockStats);
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);

      // Act
      const result = await service.getProfessionalStats(
        PROFESSIONAL_REFERENCE_ID,
        fakeUser({ id: mockProfessional.userId }),
      );

      // Assert
      expect(mockGetStats).toHaveBeenCalledWith(1);
      expect(result).toEqual(mockStats);
    });

    it('debe responder NotFoundException a otro usuario aunque el profesional esté APPROVED', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);

      // Act & Assert
      await expect(
        service.getProfessionalStats(
          PROFESSIONAL_REFERENCE_ID,
          fakeUser({ id: 99 }),
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockGetStats).not.toHaveBeenCalled();
    });
  });

  describe('searchBySkills', () => {
    it('debe buscar profesionales por skills separadas por coma', async () => {
      // Arrange
      const query = {
        skills: 'plomería, electricidad, pintura',
        page: 1,
      } as never;
      mockSearchBySkills.mockResolvedValue({
        data: [mockProfessional],
        pagination: { total: 1 },
      });

      // Act
      const result = await service.searchBySkills(query, fakeUser());

      // Assert
      expect(mockSearchBySkills).toHaveBeenCalledWith(
        ['plomería', 'electricidad', 'pintura'],
        query,
        true,
      );
      expect(result).toEqual({
        data: [publicView()],
        pagination: { total: 1 },
      });
    });

    it('debe manejar una skill única sin comas', async () => {
      // Arrange
      const query = { skills: 'plomería', page: 1 } as never;
      mockSearchBySkills.mockResolvedValue({ data: [], pagination: {} });

      // Act
      await service.searchBySkills(query, fakeUser());

      // Assert
      expect(mockSearchBySkills).toHaveBeenCalledWith(
        ['plomería'],
        query,
        true,
      );
    });
  });

  describe('getTopRatedProfessionals', () => {
    it('debe retornar los profesionales mejor calificados con limit aplicado', async () => {
      // Arrange
      const query = { categoryReferenceId: CATEGORY_REFERENCE_ID, limit: 5 };
      mockGetTopRated.mockResolvedValue([mockProfessional]);

      // Act
      const result = await service.getTopRatedProfessionals(query, fakeUser());

      // Assert
      expect(mockGetTopRated).toHaveBeenCalledWith(
        query.categoryReferenceId,
        query.limit,
        true,
      );
      expect(result).toEqual([publicView()]);
    });
  });

  describe('verifyProfessional', () => {
    const pendingProfessional = {
      ...mockProfessional,
      status: 'PENDING',
      verificationStatus: 'UNVERIFIED',
    };

    it.each(['APPROVED', 'SUSPENDED'])(
      'debe lanzar ConflictException (DEF-BE-028) y no escribir si el profesional está %s',
      async (status) => {
        mockFindProfessionalByReferenceId.mockResolvedValue({
          ...mockProfessional,
          status,
        });

        await expect(
          service.verifyProfessional(
            PROFESSIONAL_REFERENCE_ID,
            { isVerified: true },
            ADMIN,
          ),
        ).rejects.toThrow(ConflictException);
        expect(mockUpdateConditional).not.toHaveBeenCalled();
        expect(mockNotificationsCreate).not.toHaveBeenCalled();
      },
    );

    it('debe permitir revisar de nuevo un profesional REJECTED', async () => {
      mockFindProfessionalByReferenceId.mockResolvedValue({
        ...mockProfessional,
        status: 'REJECTED',
      });
      mockFindById.mockResolvedValue(mockProfessional);
      mockUpdateConditional.mockResolvedValue(1);

      await service.verifyProfessional(
        PROFESSIONAL_REFERENCE_ID,
        { isVerified: true },
        ADMIN,
      );

      expect(mockUpdateConditional).toHaveBeenCalledWith(
        1,
        ['REJECTED'],
        expect.objectContaining({ status: 'APPROVED' }),
      );
    });

    it('debe marcar el profesional como verificado cuando isVerified=true', async () => {
      // Arrange
      const dto = { isVerified: true, notes: 'Documentos válidos' } as never;
      mockFindProfessionalByReferenceId.mockResolvedValue(pendingProfessional);
      mockFindById.mockResolvedValue({
        ...pendingProfessional,
        verificationStatus: 'VERIFIED',
        status: 'APPROVED',
      });
      mockUpdateConditional.mockResolvedValue(1);

      // Act
      const result = await service.verifyProfessional(
        PROFESSIONAL_REFERENCE_ID,
        dto,
        ADMIN,
      );

      // Assert
      expect(mockUpdateConditional).toHaveBeenCalledWith(
        1,
        [pendingProfessional.status],
        expect.objectContaining({
          verificationStatus: 'VERIFIED',
          status: 'APPROVED',
          changedReason: 'Documentos válidos',
        }),
      );
      expect(result).toEqual(
        expect.objectContaining({
          status: 'APPROVED',
          verificationStatus: 'VERIFIED',
        }),
      );
      expect(mockFindProfessionalByReferenceId).toHaveBeenCalledWith(
        PROFESSIONAL_REFERENCE_ID,
      );
      expect(mockFindById).toHaveBeenCalledWith(1);
      // I-05 (#33, IMPRESCINDIBLE): el profesional se entera de que ya puede operar.
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.PROFESSIONAL_VERIFIED,
        }),
        pendingProfessional.userId,
      );
    });

    it('debe marcar el profesional como rechazado cuando isVerified=false', async () => {
      // Arrange
      const dto = { isVerified: false, notes: 'Documentos inválidos' } as never;
      mockFindProfessionalByReferenceId.mockResolvedValue(pendingProfessional);
      mockFindById.mockResolvedValue(pendingProfessional);
      mockUpdateConditional.mockResolvedValue(1);

      // Act
      await service.verifyProfessional(PROFESSIONAL_REFERENCE_ID, dto, ADMIN);

      // Assert
      expect(mockUpdateConditional).toHaveBeenCalledWith(
        1,
        [pendingProfessional.status],
        expect.objectContaining({
          verificationStatus: 'REJECTED',
          status: 'REJECTED',
        }),
      );
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.PROFESSIONAL_VERIFICATION_REJECTED,
        }),
        pendingProfessional.userId,
      );
    });

    it('debe lanzar ConflictException si el estado cambió entre la lectura y la escritura (carrera)', async () => {
      // Arrange — dos admins resolviendo la misma verificación al mismo tiempo: el segundo
      // `updateMany` no encuentra ninguna fila con el estado leído, count() vuelve 0.
      const dto = { isVerified: true, notes: 'Documentos válidos' } as never;
      mockFindProfessionalByReferenceId.mockResolvedValue(pendingProfessional);
      mockUpdateConditional.mockResolvedValue(0);

      // Act & Assert
      await expect(
        service.verifyProfessional(PROFESSIONAL_REFERENCE_ID, dto, ADMIN),
      ).rejects.toThrow(ConflictException);
      expect(mockUpdateConditional).toHaveBeenCalledWith(
        1,
        [pendingProfessional.status],
        expect.objectContaining({ status: 'APPROVED' }),
      );
    });
  });

  describe('suspendProfessional', () => {
    it.each(['SUSPENDED', 'PENDING', 'REJECTED'])(
      'debe lanzar ConflictException (DEF-BE-029) y no escribir si el profesional está %s',
      async (status) => {
        mockFindProfessionalByReferenceId.mockResolvedValue({
          ...mockProfessional,
          status,
        });

        await expect(
          service.suspendProfessional(
            PROFESSIONAL_REFERENCE_ID,
            'motivo',
            ADMIN,
          ),
        ).rejects.toThrow(ConflictException);
        expect(mockUpdateConditional).not.toHaveBeenCalled();
        expect(mockNotificationsCreate).not.toHaveBeenCalled();
      },
    );

    it('debe suspender el profesional con la razón indicada', async () => {
      // Arrange
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);
      mockFindById.mockResolvedValue({
        ...mockProfessional,
        status: 'SUSPENDED',
        isActive: false,
      });
      mockUpdateConditional.mockResolvedValue(1);

      // Act
      const result = await service.suspendProfessional(
        PROFESSIONAL_REFERENCE_ID,
        'Comportamiento inadecuado',
        ADMIN,
      );

      // Assert
      expect(mockFindProfessionalByReferenceId).toHaveBeenCalledWith(
        PROFESSIONAL_REFERENCE_ID,
      );
      expect(mockUpdateConditional).toHaveBeenCalledWith(
        1,
        [mockProfessional.status],
        expect.objectContaining({
          status: 'SUSPENDED',
          isActive: false,
          changedReason: 'Comportamiento inadecuado',
          lastChangedBy: 'admin-ref-99',
        }),
      );
      expect(result).toEqual(
        expect.objectContaining({ status: 'SUSPENDED', isActive: false }),
      );
      // I-05 (#34, IMPRESCINDIBLE): necesita saber por qué dejó de poder operar.
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.PROFESSIONAL_SUSPENDED,
        }),
        mockProfessional.userId,
      );
    });

    it('debe lanzar ConflictException si el estado cambió entre la lectura y la escritura (carrera)', async () => {
      // Arrange — ej. el profesional ya fue suspendido por otro admin, o se reactivó, entre
      // la lectura de validación y esta escritura: el `updateMany` condicional no afecta filas.
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);
      mockUpdateConditional.mockResolvedValue(0);

      // Act & Assert
      await expect(
        service.suspendProfessional(
          PROFESSIONAL_REFERENCE_ID,
          'Comportamiento inadecuado',
          ADMIN,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });
  describe('reactivateProfessional', () => {
    const suspended = {
      ...mockProfessional,
      status: 'SUSPENDED',
      isActive: false,
      user: { status: 'ACTIVE' },
    };

    it.each(['APPROVED', 'PENDING', 'REJECTED'])(
      'debe lanzar ConflictException y no escribir si el profesional está %s',
      async (status) => {
        mockFindProfessionalByReferenceId.mockResolvedValue({
          ...suspended,
          status,
        });

        await expect(
          service.reactivateProfessional(
            PROFESSIONAL_REFERENCE_ID,
            'motivo',
            ADMIN,
          ),
        ).rejects.toThrow(ConflictException);
        expect(mockUpdateConditional).not.toHaveBeenCalled();
        expect(mockNotificationsCreate).not.toHaveBeenCalled();
      },
    );

    it.each(['DELETED', 'BLOCKED', 'PENDING_DELETION'])(
      'debe lanzar ConflictException si la cuenta del usuario está %s (no reactiva)',
      async (userStatus) => {
        mockFindProfessionalByReferenceId.mockResolvedValue({
          ...suspended,
          user: { status: userStatus },
        });

        await expect(
          service.reactivateProfessional(
            PROFESSIONAL_REFERENCE_ID,
            'motivo',
            ADMIN,
          ),
        ).rejects.toThrow(ConflictException);
        expect(mockUpdateConditional).not.toHaveBeenCalled();
      },
    );

    it('debe pasar a APPROVED dejando al profesional como un APPROVED normal y notificarlo', async () => {
      mockFindProfessionalByReferenceId.mockResolvedValue(suspended);
      mockFindById.mockResolvedValue({ ...suspended, status: 'APPROVED' });
      mockUpdateConditional.mockResolvedValue(1);

      const result = await service.reactivateProfessional(
        PROFESSIONAL_REFERENCE_ID,
        'Apelación',
        ADMIN,
      );

      expect(mockUpdateConditional).toHaveBeenCalledWith(
        1,
        ['SUSPENDED'],
        expect.objectContaining({
          status: 'APPROVED',
          isActive: true,
          isAvailable: false,
          isOnline: false,
          changedReason: 'Apelación',
          lastChangedBy: 'admin-ref-99',
        }),
      );
      expect(result).toEqual(expect.objectContaining({ status: 'APPROVED' }));
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.PROFESSIONAL_VERIFIED,
        }),
        mockProfessional.userId,
      );
    });

    it('debe lanzar ConflictException si el estado cambió entre la lectura y la escritura (carrera)', async () => {
      mockFindProfessionalByReferenceId.mockResolvedValue(suspended);
      mockUpdateConditional.mockResolvedValue(0);

      await expect(
        service.reactivateProfessional(
          PROFESSIONAL_REFERENCE_ID,
          'Apelación',
          ADMIN,
        ),
      ).rejects.toThrow(ConflictException);
      expect(mockNotificationsCreate).not.toHaveBeenCalled();
    });
  });

  describe('auditoría uniforme de transiciones de estado', () => {
    const META = { ip: '203.0.113.9', userAgent: 'jest-agent/1.0' };

    it.each([
      [
        'verify',
        () =>
          service.verifyProfessional(
            PROFESSIONAL_REFERENCE_ID,
            { isVerified: true },
            ADMIN,
            META,
          ),
        { ...mockProfessional, status: 'PENDING' },
      ],
      [
        'reject',
        () =>
          service.verifyProfessional(
            PROFESSIONAL_REFERENCE_ID,
            { isVerified: false, notes: 'Ilegible' },
            ADMIN,
            META,
          ),
        { ...mockProfessional, status: 'PENDING' },
      ],
      [
        'suspend',
        () =>
          service.suspendProfessional(
            PROFESSIONAL_REFERENCE_ID,
            'Reportes',
            ADMIN,
            META,
          ),
        mockProfessional,
      ],
      [
        'reactivate',
        () =>
          service.reactivateProfessional(
            PROFESSIONAL_REFERENCE_ID,
            'Apelación',
            ADMIN,
            META,
          ),
        {
          ...mockProfessional,
          status: 'SUSPENDED',
          user: { status: 'ACTIVE' },
        },
      ],
    ])(
      '%s: escribe con actor (referenceId), IP y user-agent en el contexto de auditoría',
      async (_name, call, current) => {
        mockFindProfessionalByReferenceId.mockResolvedValue(current);
        mockFindById.mockResolvedValue(current);
        let store: unknown;
        mockUpdateConditional.mockImplementation(() => {
          store = auditStorage.getStore();
          return Promise.resolve(1);
        });

        await call();

        expect(store).toEqual({
          userId: 'admin-ref-99',
          ip: META.ip,
          userAgent: META.userAgent,
          applicationName: 'tekoapp-backend',
        });
        expect(mockUpdateConditional).toHaveBeenCalledWith(
          1,
          expect.any(Array),
          expect.objectContaining({ lastChangedBy: 'admin-ref-99' }),
        );
      },
    );

    it('verify sin nota escribe changedReason=null (no arrastra el motivo de una transición previa)', async () => {
      mockFindProfessionalByReferenceId.mockResolvedValue({
        ...mockProfessional,
        status: 'PENDING',
      });
      mockFindById.mockResolvedValue(mockProfessional);
      mockUpdateConditional.mockResolvedValue(1);

      await service.verifyProfessional(
        PROFESSIONAL_REFERENCE_ID,
        { isVerified: true },
        ADMIN,
      );

      expect(mockUpdateConditional).toHaveBeenCalledWith(
        1,
        ['PENDING'],
        expect.objectContaining({ changedReason: null }),
      );
    });

    it('sin metadata de request usa "unknown" para IP y user-agent', async () => {
      mockFindProfessionalByReferenceId.mockResolvedValue(mockProfessional);
      mockFindById.mockResolvedValue(mockProfessional);
      let store: { ip?: string; userAgent?: string } | undefined;
      mockUpdateConditional.mockImplementation(() => {
        store = auditStorage.getStore();
        return Promise.resolve(1);
      });

      await service.suspendProfessional(
        PROFESSIONAL_REFERENCE_ID,
        'Reportes',
        ADMIN,
      );

      expect(store).toEqual(
        expect.objectContaining({ ip: 'unknown', userAgent: 'unknown' }),
      );
    });
  });

  describe('getStatusHistory', () => {
    it('debe devolver 404 (propaga NotFound) si el profesional no existe', async () => {
      mockFindIdByReferenceId.mockRejectedValue(new NotFoundException('nope'));

      await expect(
        service.getStatusHistory(PROFESSIONAL_REFERENCE_ID, {} as never),
      ).rejects.toThrow(NotFoundException);
      expect(mockFindStatusHistory).not.toHaveBeenCalled();
    });

    it('debe paginar con page=1/pageSize=10 por defecto y mapear las transiciones', async () => {
      mockFindIdByReferenceId.mockResolvedValue(1);
      mockFindStatusHistory.mockResolvedValue({
        rows: [
          {
            id: BigInt(5),
            oldData: { status: 'SUSPENDED' },
            newData: { status: 'APPROVED', changed_reason: 'Apelación' },
            changedAt: new Date('2026-10-13T10:00:00.000Z'),
            changedBy: 'ref-admin',
            ipAddress: '1.2.3.4',
            userAgent: 'ua',
          },
        ],
        total: 11,
        actors: [
          {
            id: 3,
            referenceId: 'ref-admin',
            email: 'a@b.c',
            firstName: 'Ada',
            lastName: 'Admin',
          },
        ],
      });

      const result = await service.getStatusHistory(
        PROFESSIONAL_REFERENCE_ID,
        {} as never,
      );

      expect(mockFindIdByReferenceId).toHaveBeenCalledWith(
        PROFESSIONAL_REFERENCE_ID,
      );
      expect(mockFindStatusHistory).toHaveBeenCalledWith(1, 1, 10);
      expect(result.pagination).toEqual({
        total: 11,
        page: 1,
        pageSize: 10,
        totalPages: 2,
      });
      expect(result.data).toEqual([
        expect.objectContaining({
          action: 'REACTIVATE',
          fromStatus: 'SUSPENDED',
          toStatus: 'APPROVED',
          reason: 'Apelación',
          actor: {
            referenceId: 'ref-admin',
            name: 'Ada Admin',
            email: 'a@b.c',
          },
        }),
      ]);
    });

    it('debe respetar page y pageSize recibidos', async () => {
      mockFindIdByReferenceId.mockResolvedValue(1);
      mockFindStatusHistory.mockResolvedValue({
        rows: [],
        total: 0,
        actors: [],
      });

      await service.getStatusHistory(PROFESSIONAL_REFERENCE_ID, {
        page: 2,
        pageSize: 100,
      } as never);

      expect(mockFindStatusHistory).toHaveBeenCalledWith(1, 2, 100);
    });
  });

  // CP-BE-ADM-063
  describe('listForAdmin', () => {
    it('debe exponer solo los campos del listado y la paginación', async () => {
      const createdAt = new Date('2026-01-01T00:00:00Z');
      mockFindManyForAdmin.mockResolvedValue({
        total: 11,
        data: [
          {
            id: 10,
            referenceId: 'pro-ref',
            status: 'SUSPENDED',
            isActive: false,
            createdAt,
            hourlyRate: 5,
            user: {
              referenceId: 'user-ref',
              firstName: 'Ana',
              lastName: 'Lopez',
              email: 'ana@example.com',
              documentNumber: null,
              phoneNumber: '0981',
            },
            category: { name: 'Plomería' },
          },
        ],
      });

      const result = await service.listForAdmin({ search: 'ana' });

      expect(mockFindManyForAdmin).toHaveBeenCalledWith({
        page: 1,
        pageSize: 10,
        search: 'ana',
        status: undefined,
      });
      expect(result).toEqual({
        data: [
          {
            referenceId: 'pro-ref',
            userReferenceId: 'user-ref',
            firstName: 'Ana',
            lastName: 'Lopez',
            email: 'ana@example.com',
            documentNumber: null,
            status: 'SUSPENDED',
            categoryName: 'Plomería',
            isActive: false,
            createdAt,
          },
        ],
        pagination: { total: 11, page: 1, pageSize: 10, totalPages: 2 },
      });
    });
  });
});
