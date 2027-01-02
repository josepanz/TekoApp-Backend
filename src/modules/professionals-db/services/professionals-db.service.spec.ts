import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { ProfessionalStatus, ServiceStatus, RatingType } from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { PrismaPaginationUtil } from '@common/utils/prisma-pagination.util';
import { ProfessionalsDbService } from './professionals-db.service';
import {
  professionalWithRelationsInclude,
  professionalServicesInclude,
  professionalReviewsInclude,
} from '../types/professionals-db.type';

// ─── Mock de PrismaPaginationUtil ─────────────────────────────────────────────
jest.mock('@common/utils/prisma-pagination.util');
// eslint-disable-next-line @typescript-eslint/unbound-method
const mockPaginate = PrismaPaginationUtil.paginate as jest.MockedFunction<
  typeof PrismaPaginationUtil.paginate
>;

// ─── Mocks de users ───────────────────────────────────────────────────────────
const mockUsersFindUnique = jest.fn();
const mockUsersFindMany = jest.fn();
const mockStaffFindMany = jest.fn();
const mockAuditFindMany = jest.fn();
const mockAuditCount = jest.fn();

// ─── Mocks de professionals ───────────────────────────────────────────────────
const mockProfessionalsFindUnique = jest.fn();
const mockProfessionalsFindMany = jest.fn();
const mockProfessionalsCreate = jest.fn();
const mockProfessionalsUpdate = jest.fn();
const mockProfessionalsUpdateMany = jest.fn();

// ─── Mocks de category ────────────────────────────────────────────────────────
const mockCategoryFindUnique = jest.fn();

// ─── Mocks de services ────────────────────────────────────────────────────────
const mockServicesCount = jest.fn();
const mockServicesAggregate = jest.fn();

// ─── Mocks de rating ─────────────────────────────────────────────────────────
const mockRatingDelegate = {};

const mockProfessionalsCount = jest.fn();

// ─── Identificadores públicos ficticios (UUID v4) ─────────────────────────────
const CATEGORY_REFERENCE_ID = 'd3b07384-d9a0-4c9b-8a1e-5f2c6b7e8a91';
const PROFESSIONAL_REFERENCE_ID = '0f8fad5b-d9cb-469f-a165-70867728950e';

const mockPrisma = {
  extended: {
    staffMembers: { findMany: mockStaffFindMany },
    users: {
      findUnique: mockUsersFindUnique,
      findMany: mockUsersFindMany,
    },
    auditLogs: { findMany: mockAuditFindMany, count: mockAuditCount },
    professionals: {
      findUnique: mockProfessionalsFindUnique,
      findMany: mockProfessionalsFindMany,
      create: mockProfessionalsCreate,
      update: mockProfessionalsUpdate,
      updateMany: mockProfessionalsUpdateMany,
      count: mockProfessionalsCount,
    },
    category: {
      findUnique: mockCategoryFindUnique,
    },
    services: {
      count: mockServicesCount,
      aggregate: mockServicesAggregate,
    },
    rating: mockRatingDelegate,
    $transaction: (operations: Promise<unknown>[]) => Promise.all(operations),
  },
};

describe('ProfessionalsDbService', () => {
  let service: ProfessionalsDbService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProfessionalsDbService,
        { provide: PrismaDatasource, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ProfessionalsDbService>(ProfessionalsDbService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── create ──────────────────────────────────────────────────────────────
  describe('create', () => {
    const dto = {
      categoryReferenceId: CATEGORY_REFERENCE_ID,
      bio: 'Electricista certificado',
    } as never;

    it('debe crear y retornar el nuevo perfil profesional cuando todos los datos son válidos', async () => {
      // Arrange
      const user = { id: 5 };
      const category = { id: 1 };
      const created = { id: 10, userId: 5, status: ProfessionalStatus.PENDING };
      mockUsersFindUnique.mockResolvedValue(user);
      mockProfessionalsFindUnique.mockResolvedValue(null);
      mockCategoryFindUnique.mockResolvedValue(category);
      mockProfessionalsCreate.mockResolvedValue(created);

      // Act
      const result = await service.create(dto, 5);

      // Assert
      expect(result).toEqual(created);
      expect(mockCategoryFindUnique).toHaveBeenCalledWith({
        where: { referenceId: CATEGORY_REFERENCE_ID },
        select: { id: true },
      });
      expect(mockProfessionalsCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          bio: 'Electricista certificado',
          categoryId: 1,
          userId: 5,
          status: ProfessionalStatus.PENDING,
          isAvailable: false,
          isActive: true,
        }) as unknown,
        include: professionalWithRelationsInclude,
      });
    });

    it('debe lanzar NotFoundException cuando el usuario no existe', async () => {
      // Arrange
      mockUsersFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.create(dto, 999)).rejects.toThrow(NotFoundException);
    });

    it('debe lanzar ConflictException cuando el usuario ya tiene perfil profesional', async () => {
      // Arrange
      mockUsersFindUnique.mockResolvedValue({ id: 5 });
      mockProfessionalsFindUnique.mockResolvedValue({ id: 1, userId: 5 });

      // Act & Assert
      await expect(service.create(dto, 5)).rejects.toThrow(ConflictException);
    });

    it('debe lanzar BadRequestException cuando la categoría no existe', async () => {
      // Arrange
      mockUsersFindUnique.mockResolvedValue({ id: 5 });
      mockProfessionalsFindUnique.mockResolvedValue(null);
      mockCategoryFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.create(dto, 5)).rejects.toThrow(BadRequestException);
      expect(mockProfessionalsCreate).not.toHaveBeenCalled();
    });

    it('no debe guardar el referenceId de la categoría como columna del profesional', async () => {
      // Arrange
      mockUsersFindUnique.mockResolvedValue({ id: 5 });
      mockProfessionalsFindUnique.mockResolvedValue(null);
      mockCategoryFindUnique.mockResolvedValue({ id: 1 });
      mockProfessionalsCreate.mockResolvedValue({ id: 10 });

      // Act
      await service.create(dto, 5);

      // Assert
      const [createArgs] = mockProfessionalsCreate.mock.calls[0] as [
        { data: Record<string, unknown> },
      ];
      expect(createArgs.data).not.toHaveProperty('categoryReferenceId');
    });
  });

  // ─── findCategoryIdByReferenceId ─────────────────────────────────────────
  describe('findCategoryIdByReferenceId', () => {
    it('debe retornar el id interno de la categoría cuando el referenceId existe', async () => {
      // Arrange
      mockCategoryFindUnique.mockResolvedValue({ id: 4 });

      // Act
      const result = await service.findCategoryIdByReferenceId(
        CATEGORY_REFERENCE_ID,
      );

      // Assert
      expect(result).toBe(4);
      expect(mockCategoryFindUnique).toHaveBeenCalledWith({
        where: { referenceId: CATEGORY_REFERENCE_ID },
        select: { id: true },
      });
    });

    it('debe lanzar BadRequestException cuando el referenceId de la categoría no existe', async () => {
      // Arrange
      mockCategoryFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.findCategoryIdByReferenceId(CATEGORY_REFERENCE_ID),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── findIdByReferenceId ─────────────────────────────────────────────────
  describe('findIdByReferenceId', () => {
    it('debe retornar el id interno del profesional cuando el referenceId existe', async () => {
      // Arrange
      mockProfessionalsFindUnique.mockResolvedValue({ id: 12 });

      // Act
      const result = await service.findIdByReferenceId(
        PROFESSIONAL_REFERENCE_ID,
      );

      // Assert
      expect(result).toBe(12);
      expect(mockProfessionalsFindUnique).toHaveBeenCalledWith({
        where: { referenceId: PROFESSIONAL_REFERENCE_ID },
        select: { id: true },
      });
    });

    it('debe lanzar NotFoundException cuando el profesional no existe', async () => {
      // Arrange
      mockProfessionalsFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.findIdByReferenceId(PROFESSIONAL_REFERENCE_ID),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── findManyForAdmin (CP-BE-ADM-060..061) ──────────────────────────────
  describe('findManyForAdmin', () => {
    it('debe buscar cada palabra en nombre, apellido, correo y documento, sin ocultar inactivos', async () => {
      // Arrange
      mockProfessionalsFindMany.mockResolvedValue([]);
      mockProfessionalsCount.mockResolvedValue(21);
      const anyField = (term: string) => ({
        user: {
          OR: ['firstName', 'lastName', 'email', 'documentNumber'].map(
            (field) => ({
              [field]: { contains: term, mode: 'insensitive' },
            }),
          ),
        },
      });

      // Act
      const result = await service.findManyForAdmin({
        page: 3,
        pageSize: 10,
        search: 'ana 4123',
        status: ProfessionalStatus.SUSPENDED,
      });

      // Assert
      expect(result).toEqual({ data: [], total: 21 });
      expect(mockProfessionalsFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: ProfessionalStatus.SUSPENDED,
            AND: [anyField('ana'), anyField('4123')],
          },
          skip: 20,
          take: 10,
        }),
      );
    });

    it('no debe filtrar por texto ni estado cuando no se piden', async () => {
      mockProfessionalsFindMany.mockResolvedValue([]);
      mockProfessionalsCount.mockResolvedValue(0);

      await service.findManyForAdmin({ page: 1, pageSize: 10 });

      expect(mockProfessionalsCount).toHaveBeenCalledWith({
        where: { status: undefined, AND: [] },
      });
    });
  });

  // ─── findMany ────────────────────────────────────────────────────────────
  describe('findMany', () => {
    it('debe delegar la paginación a PrismaPaginationUtil con where de solo activos por defecto', async () => {
      // Arrange
      const paginatedResult = {
        data: [],
        pagination: { total: 0, page: 1, pageSize: 10, totalPages: 0 },
      };
      mockPaginate.mockResolvedValue(paginatedResult);
      const filters = {};
      const query = { page: 1, pageSize: 10 } as never;

      // Act
      const result = await service.findMany(filters, query);

      // Assert
      expect(result).toEqual(paginatedResult);
      expect(mockPaginate).toHaveBeenCalledWith(
        mockPrisma.extended.professionals,
        query,
        expect.objectContaining({
          where: expect.objectContaining({ isActive: true }) as unknown,
          include: professionalWithRelationsInclude,
        }),
      );
    });

    it('debe aplicar filtros opcionales de categoría, disponibilidad, rating y precio cuando se proveen', async () => {
      // Arrange
      const paginatedResult = {
        data: [],
        pagination: { total: 0, page: 1, pageSize: 10, totalPages: 0 },
      };
      mockPaginate.mockResolvedValue(paginatedResult);
      const filters = {
        categoryReferenceId: CATEGORY_REFERENCE_ID,
        isAvailable: true,
        minRating: 4.0,
        maxPrice: 500,
      };
      const query = { page: 1, pageSize: 10 } as never;

      // Act
      await service.findMany(filters, query);

      // Assert
      expect(mockPaginate).toHaveBeenCalledWith(
        expect.anything(),
        query,
        expect.objectContaining({
          where: expect.objectContaining({
            category: { referenceId: CATEGORY_REFERENCE_ID },
            isAvailable: true,
            averageRating: { gte: 4.0 },
            hourlyRate: { lte: 500 },
          }) as unknown,
        }),
      );
    });

    it('debe aplicar el filtro geográfico con bordes alineados a la grilla de ofuscación', async () => {
      // Arrange
      const paginatedResult = {
        data: [],
        pagination: { total: 0, page: 1, pageSize: 10, totalPages: 0 },
      };
      mockPaginate.mockResolvedValue(paginatedResult);
      const filters = { latitude: -25.28, longitude: -57.63, radius: 5 };
      const query = { page: 1 } as never;

      // Act
      await service.findMany(filters, query);

      // Assert
      expect(mockPaginate).toHaveBeenCalledWith(
        expect.anything(),
        query,
        expect.objectContaining({
          where: expect.objectContaining({
            currentLatitude: { gte: -25.326, lt: -25.234 },
            currentLongitude: { gte: -57.68, lt: -57.58 },
          }) as unknown,
        }),
      );
    });

    it('debe aplicar búsqueda multi-palabra por nombre/apellido del usuario relacionado, parcial e insensible a mayúsculas (W-03)', async () => {
      // Arrange
      const paginatedResult = {
        data: [],
        pagination: { total: 0, page: 1, pageSize: 10, totalPages: 0 },
      };
      mockPaginate.mockResolvedValue(paginatedResult);
      const filters = { search: 'Juan Perez' };
      const query = { page: 1, pageSize: 10 } as never;

      // Act
      await service.findMany(filters, query);

      // Assert
      expect(mockPaginate).toHaveBeenCalledWith(
        expect.anything(),
        query,
        expect.objectContaining({
          where: expect.objectContaining({
            AND: [
              {
                OR: [
                  {
                    user: {
                      firstName: { contains: 'Juan', mode: 'insensitive' },
                    },
                  },
                  {
                    user: {
                      lastName: { contains: 'Juan', mode: 'insensitive' },
                    },
                  },
                ],
              },
              {
                OR: [
                  {
                    user: {
                      firstName: { contains: 'Perez', mode: 'insensitive' },
                    },
                  },
                  {
                    user: {
                      lastName: { contains: 'Perez', mode: 'insensitive' },
                    },
                  },
                ],
              },
            ],
          }) as unknown,
        }),
      );
    });
  });

  // ─── findAllForExport ────────────────────────────────────────────────────
  describe('findAllForExport', () => {
    it('debe traer todas las filas que matchean el filtro, sin paginar', async () => {
      // Arrange
      const professionals = [{ id: 1 }, { id: 2 }];
      mockProfessionalsFindMany.mockResolvedValue(professionals);

      // Act
      const result = await service.findAllForExport({
        categoryReferenceId: CATEGORY_REFERENCE_ID,
        isAvailable: true,
      });

      // Assert
      expect(result).toBe(professionals);
      expect(mockProfessionalsFindMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          isActive: true,
          category: { referenceId: CATEGORY_REFERENCE_ID },
          isAvailable: true,
        }) as unknown,
        include: professionalWithRelationsInclude,
        orderBy: { averageRating: 'desc' },
      });
    });
  });

  // ─── findNearby ──────────────────────────────────────────────────────────
  describe('findNearby', () => {
    it('debe retornar hasta 50 profesionales disponibles dentro del rango geográfico', async () => {
      // Arrange
      const professionals = [{ id: 1 }, { id: 2 }];
      mockProfessionalsFindMany.mockResolvedValue(professionals);

      // Act
      const result = await service.findNearby(-25.28, -57.63, 10);

      // Assert
      expect(result).toEqual(professionals);
      expect(mockProfessionalsFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isAvailable: true,
            isActive: true,
          }) as unknown,
          include: professionalWithRelationsInclude,
          orderBy: { averageRating: 'desc' },
          take: 50,
        }),
      );
    });

    it('debe aplicar filtro de categoría cuando se provee el parámetro opcional', async () => {
      // Arrange
      mockProfessionalsFindMany.mockResolvedValue([]);

      // Act
      await service.findNearby(-25.28, -57.63, 10, CATEGORY_REFERENCE_ID);

      // Assert
      expect(mockProfessionalsFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            category: { referenceId: CATEGORY_REFERENCE_ID },
          }) as unknown,
        }),
      );
    });

    it('debe usar radio de 10 km por defecto cuando no se especifica', async () => {
      // Arrange
      mockProfessionalsFindMany.mockResolvedValue([]);

      // Act
      await service.findNearby(-25.28, -57.63);

      // Assert
      expect(mockProfessionalsFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            currentLatitude: expect.objectContaining({
              gte: expect.any(Number) as unknown,
            }) as unknown,
          }) as unknown,
        }),
      );
    });
  });

  // ─── findById ────────────────────────────────────────────────────────────
  describe('findById', () => {
    it('debe retornar el profesional con sus relaciones cuando existe', async () => {
      // Arrange
      const professional = { id: 1, userId: 5 };
      mockProfessionalsFindUnique.mockResolvedValue(professional);

      // Act
      const result = await service.findById(1);

      // Assert
      expect(result).toEqual(professional);
      expect(mockProfessionalsFindUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        include: professionalWithRelationsInclude,
      });
    });

    it('debe lanzar NotFoundException cuando no existe el profesional con ese id', async () => {
      // Arrange
      mockProfessionalsFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.findById(999)).rejects.toThrow(NotFoundException);
    });
  });

  // ─── findByUserId ────────────────────────────────────────────────────────
  describe('findByUserId', () => {
    it('debe retornar el perfil profesional vinculado al userId dado', async () => {
      // Arrange
      const professional = { id: 1, userId: 5 };
      mockProfessionalsFindUnique.mockResolvedValue(professional);

      // Act
      const result = await service.findByUserId(5);

      // Assert
      expect(result).toEqual(professional);
      expect(mockProfessionalsFindUnique).toHaveBeenCalledWith({
        where: { userId: 5 },
        include: professionalWithRelationsInclude,
      });
    });

    it('debe lanzar NotFoundException cuando el usuario no tiene perfil profesional', async () => {
      // Arrange
      mockProfessionalsFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.findByUserId(999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findProfessionalIdByUserId', () => {
    it('debe retornar el id del profesional cuando el usuario tiene perfil profesional', async () => {
      // Arrange
      mockProfessionalsFindUnique.mockResolvedValue({ id: 7 });

      // Act
      const result = await service.findProfessionalIdByUserId(5);

      // Assert
      expect(result).toBe(7);
      expect(mockProfessionalsFindUnique).toHaveBeenCalledWith({
        where: { userId: 5 },
        select: { id: true },
      });
    });

    it('debe retornar null (sin lanzar) cuando el usuario no tiene perfil profesional', async () => {
      // Arrange
      mockProfessionalsFindUnique.mockResolvedValue(null);

      // Act
      const result = await service.findProfessionalIdByUserId(999);

      // Assert
      expect(result).toBeNull();
    });
  });

  // ─── findByReferenceId / findProfessionalByReferenceId ──────────────────
  describe('findByReferenceId', () => {
    it('debe retornar el profesional cuando el referenceId existe', async () => {
      // Arrange
      const professional = {
        id: 1,
        referenceId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        userId: 5,
      };
      mockProfessionalsFindUnique.mockResolvedValue(professional);

      // Act
      const result = await service.findByReferenceId(
        'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      );

      // Assert
      expect(result).toEqual(professional);
      expect(mockProfessionalsFindUnique).toHaveBeenCalledWith({
        where: { referenceId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' },
        include: professionalWithRelationsInclude,
      });
    });

    it('debe retornar null cuando no existe el profesional con ese referenceId', async () => {
      // Arrange
      mockProfessionalsFindUnique.mockResolvedValue(null);

      // Act
      const result = await service.findByReferenceId('inexistente');

      // Assert
      expect(result).toBeNull();
    });
  });

  describe('findProfessionalByReferenceId', () => {
    it('debe retornar el profesional cuando el referenceId existe', async () => {
      // Arrange
      const professional = {
        id: 1,
        referenceId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        userId: 5,
      };
      mockProfessionalsFindUnique.mockResolvedValue(professional);

      // Act
      const result = await service.findProfessionalByReferenceId(
        'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      );

      // Assert
      expect(result).toEqual(professional);
    });

    it('debe lanzar NotFoundException cuando no existe el profesional con ese referenceId', async () => {
      // Arrange
      mockProfessionalsFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.findProfessionalByReferenceId('inexistente'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── update ──────────────────────────────────────────────────────────────
  describe('update', () => {
    it('debe retornar el perfil profesional actualizado con los datos provistos', async () => {
      // Arrange
      const updated = { id: 1, description: 'Nueva descripción' };
      mockProfessionalsUpdate.mockResolvedValue(updated);

      // Act
      const result = await service.update(1, {
        description: 'Nueva descripción',
      });

      // Assert
      expect(result).toEqual(updated);
      expect(mockProfessionalsUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { description: 'Nueva descripción' },
        include: professionalWithRelationsInclude,
      });
    });
  });

  // ─── updateConditional ───────────────────────────────────────────────────
  describe('updateConditional', () => {
    it('debe actualizar y retornar la cantidad de filas afectadas cuando el estado coincide', async () => {
      // Arrange
      mockProfessionalsUpdateMany.mockResolvedValue({ count: 1 });

      // Act
      const result = await service.updateConditional(
        1,
        [ProfessionalStatus.PENDING],
        { status: ProfessionalStatus.APPROVED },
      );

      // Assert
      expect(result).toBe(1);
      expect(mockProfessionalsUpdateMany).toHaveBeenCalledWith({
        where: { id: 1, status: { in: [ProfessionalStatus.PENDING] } },
        data: { status: ProfessionalStatus.APPROVED },
      });
    });

    it('debe retornar 0 cuando el estado ya cambió (carrera entre dos transiciones concurrentes)', async () => {
      // Arrange — otra escritura ya movió el profesional fuera de los estados esperados entre
      // la lectura de validación y este updateMany.
      mockProfessionalsUpdateMany.mockResolvedValue({ count: 0 });

      // Act
      const result = await service.updateConditional(
        1,
        [ProfessionalStatus.APPROVED],
        { status: ProfessionalStatus.SUSPENDED },
      );

      // Assert
      expect(result).toBe(0);
    });
  });

  // ─── findStatusHistory ───────────────────────────────────────────────────
  describe('findStatusHistory', () => {
    it('debe filtrar solo UPDATE de professionals con cambio de status (12 pares from/to), paginar y resolver actores', async () => {
      // Arrange
      mockAuditFindMany.mockResolvedValue([
        { id: BigInt(2), changedBy: 'ref-admin' },
        { id: BigInt(1), changedBy: '7' },
      ]);
      mockAuditCount.mockResolvedValue(25);
      mockUsersFindMany.mockResolvedValue([{ id: 7, referenceId: 'ref-x' }]);
      mockStaffFindMany.mockResolvedValue([{ referenceId: 'ref-admin' }]);

      // Act
      const result = await service.findStatusHistory(5, 3, 10);

      // Assert
      const args = (mockAuditFindMany.mock.calls as unknown[][])[0][0] as {
        where: { OR: unknown[]; tableName: string; recordId: string };
        skip: number;
        take: number;
        orderBy: unknown;
      };
      expect(args.where).toEqual(
        expect.objectContaining({
          tableName: 'professionals',
          recordId: '5',
          operationType: 'UPDATE',
        }),
      );
      expect(args.where.OR).toHaveLength(12);
      expect(args.where.OR).toContainEqual({
        AND: [
          { oldData: { path: ['status'], equals: 'SUSPENDED' } },
          { newData: { path: ['status'], equals: 'APPROVED' } },
        ],
      });
      expect(args.skip).toBe(20);
      expect(args.take).toBe(10);
      expect(args.orderBy).toEqual([{ changedAt: 'desc' }, { id: 'desc' }]);
      expect(mockUsersFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { referenceId: { in: ['ref-admin', '7'] } },
              { id: { in: [7] } },
            ],
          },
        }),
      );
      expect(result.total).toBe(25);
      expect(result.actors).toEqual([{ id: 7, referenceId: 'ref-x' }]);
      expect(mockStaffFindMany).toHaveBeenCalledWith({
        where: { referenceId: { in: ['ref-admin', '7'] } },
        select: { referenceId: true, email: true, displayName: true },
      });
      expect(result.staffActors).toEqual([{ referenceId: 'ref-admin' }]);
    });

    it('no consulta usuarios cuando no hay transiciones', async () => {
      mockAuditFindMany.mockResolvedValue([]);
      mockAuditCount.mockResolvedValue(0);

      const result = await service.findStatusHistory(5, 1, 10);

      expect(mockUsersFindMany).not.toHaveBeenCalled();
      expect(mockStaffFindMany).not.toHaveBeenCalled();
      expect(result).toEqual({
        rows: [],
        total: 0,
        actors: [],
        staffActors: [],
      });
    });
  });

  // ─── findServices ────────────────────────────────────────────────────────
  describe('findServices', () => {
    it('debe retornar los servicios paginados del profesional', async () => {
      // Arrange
      const paginatedResult = {
        data: [{ id: 'svc-1' }],
        pagination: { total: 1, page: 1, pageSize: 10, totalPages: 1 },
      };
      mockPaginate.mockResolvedValue(paginatedResult);
      const query = { page: 1, pageSize: 10 } as never;

      // Act
      const result = await service.findServices(5, query);

      // Assert
      expect(result).toEqual(paginatedResult);
      expect(mockPaginate).toHaveBeenCalledWith(
        mockPrisma.extended.services,
        query,
        expect.objectContaining({
          where: { professionalId: 5 },
          include: professionalServicesInclude,
        }),
      );
    });

    it('debe aplicar filtro de status cuando se provee el parámetro opcional', async () => {
      // Arrange
      const paginatedResult = {
        data: [],
        pagination: { total: 0, page: 1, pageSize: 10, totalPages: 0 },
      };
      mockPaginate.mockResolvedValue(paginatedResult);
      const query = { page: 1 } as never;

      // Act
      await service.findServices(5, query, ServiceStatus.COMPLETED);

      // Assert
      expect(mockPaginate).toHaveBeenCalledWith(
        expect.anything(),
        query,
        expect.objectContaining({
          where: { professionalId: 5, status: ServiceStatus.COMPLETED },
        }),
      );
    });
  });

  // ─── findReviews ─────────────────────────────────────────────────────────
  describe('findReviews', () => {
    it('debe retornar las reseñas paginadas de clientes hacia el profesional activas', async () => {
      // Arrange
      const paginatedResult = {
        data: [{ id: 'r1' }],
        pagination: { total: 1, page: 1, pageSize: 10, totalPages: 1 },
      };
      mockPaginate.mockResolvedValue(paginatedResult);
      const query = { page: 1 } as never;

      // Act
      const result = await service.findReviews(3, query);

      // Assert
      expect(result).toEqual(paginatedResult);
      expect(mockPaginate).toHaveBeenCalledWith(
        mockRatingDelegate,
        query,
        expect.objectContaining({
          where: {
            professionalId: 3,
            type: RatingType.CLIENT_TO_PROFESSIONAL,
            isActive: true,
          },
          include: professionalReviewsInclude,
        }),
      );
    });
  });

  // ─── getStats ────────────────────────────────────────────────────────────
  describe('getStats', () => {
    it('debe retornar las estadísticas del profesional con ganancias totales calculadas', async () => {
      // Arrange
      const professional = {
        id: 1,
        userId: 5,
        totalServices: 20,
        totalRatings: 15,
        averageRating: 4.5,
      };
      mockProfessionalsFindUnique.mockResolvedValue(professional);
      mockServicesCount.mockResolvedValue(12);
      mockServicesAggregate.mockResolvedValue({ _sum: { finalAmount: 75000 } });

      // Act
      const result = await service.getStats(1);

      // Assert
      expect(result).toEqual({
        totalServices: 20,
        completedServices: 12,
        totalEarnings: 75000,
        averageRating: 4.5,
        totalRatings: 15,
      });
      expect(mockServicesCount).toHaveBeenCalledWith({
        where: { professionalId: 1, status: ServiceStatus.COMPLETED },
      });
      expect(mockServicesAggregate).toHaveBeenCalledWith({
        where: { professionalId: 1, status: ServiceStatus.COMPLETED },
        _sum: { finalAmount: true },
      });
    });

    it('debe retornar totalEarnings en 0 cuando el finalAmount es null', async () => {
      // Arrange
      const professional = {
        id: 1,
        userId: 5,
        totalServices: 0,
        totalRatings: 0,
        averageRating: 0,
      };
      mockProfessionalsFindUnique.mockResolvedValue(professional);
      mockServicesCount.mockResolvedValue(0);
      mockServicesAggregate.mockResolvedValue({ _sum: { finalAmount: null } });

      // Act
      const result = await service.getStats(1);

      // Assert
      expect(result.totalEarnings).toBe(0);
    });

    it('debe lanzar NotFoundException cuando el profesional no existe', async () => {
      // Arrange
      mockProfessionalsFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getStats(999)).rejects.toThrow(NotFoundException);
    });
  });

  // ─── searchBySkills ──────────────────────────────────────────────────────
  describe('searchBySkills', () => {
    it('debe retornar profesionales activos que tengan al menos una de las habilidades buscadas', async () => {
      // Arrange
      const paginatedResult = {
        data: [{ id: 1 }],
        pagination: { total: 1, page: 1, pageSize: 10, totalPages: 1 },
      };
      mockPaginate.mockResolvedValue(paginatedResult);
      const query = { page: 1 } as never;

      // Act
      const result = await service.searchBySkills(
        ['react', 'typescript'],
        query,
      );

      // Assert
      expect(result).toEqual(paginatedResult);
      expect(mockPaginate).toHaveBeenCalledWith(
        mockPrisma.extended.professionals,
        query,
        expect.objectContaining({
          where: {
            isActive: true,
            skills: { hasSome: ['react', 'typescript'] },
          },
          include: professionalWithRelationsInclude,
        }),
      );
    });
  });

  // ─── getTopRated ─────────────────────────────────────────────────────────
  describe('getTopRated', () => {
    it('debe retornar los 10 profesionales mejor calificados por defecto', async () => {
      // Arrange
      const professionals = [
        { id: 1, averageRating: 4.9 },
        { id: 2, averageRating: 4.7 },
      ];
      mockProfessionalsFindMany.mockResolvedValue(professionals);

      // Act
      const result = await service.getTopRated();

      // Assert
      expect(result).toEqual(professionals);
      expect(mockProfessionalsFindMany).toHaveBeenCalledWith({
        where: { isActive: true, averageRating: { gt: 0 } },
        include: professionalWithRelationsInclude,
        orderBy: [{ averageRating: 'desc' }, { totalServices: 'desc' }],
        take: 10,
      });
    });

    it('debe filtrar por categoría y respetar el límite cuando se proveen ambos parámetros', async () => {
      // Arrange
      mockProfessionalsFindMany.mockResolvedValue([]);

      // Act
      await service.getTopRated(CATEGORY_REFERENCE_ID, 5);

      // Assert
      expect(mockProfessionalsFindMany).toHaveBeenCalledWith({
        where: {
          isActive: true,
          averageRating: { gt: 0 },
          category: { referenceId: CATEGORY_REFERENCE_ID },
        },
        include: professionalWithRelationsInclude,
        orderBy: [{ averageRating: 'desc' }, { totalServices: 'desc' }],
        take: 5,
      });
    });
  });
});
