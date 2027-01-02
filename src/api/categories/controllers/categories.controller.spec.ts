import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from '@api/categories/services/categories.service';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { CategoryStatus } from '@prisma/client';
import { CategoryWithParent } from '@modules/categories-db/services/categories-db.service';

// ── mocks de nivel de módulo ─────────────────────────────────────────────────
const mockFindAll = jest.fn();
const mockFindMainCategories = jest.fn();
const mockFindSubcategories = jest.fn();
const mockSearchCategories = jest.fn();
const mockFindOneForViewer = jest.fn();
const mockFindBySlug = jest.fn();
const mockGetCategoryStats = jest.fn();

// ── Fixtures ─────────────────────────────────────────────────────────────────
const CATEGORY_REF = '3c6e0b8a-5b1f-4d2a-9e7c-1a2b3c4d5e6f';
const PARENT_REF = '7d9f1a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b';
const MISSING_REF = '00000000-0000-4000-8000-000000000999';
const FECHA = new Date('2024-01-01');

const buildCategory = (
  overrides: Partial<CategoryWithParent> = {},
): CategoryWithParent => ({
  id: 1,
  referenceId: CATEGORY_REF,
  name: 'Plomería',
  slug: 'plomeria',
  description: null,
  icon: null,
  color: null,
  sortOrder: 0,
  status: CategoryStatus.ACTIVE,
  isVisible: true,
  requiresVerification: false,
  requiresProgressLog: false,
  maxBudgetOptionsPerRequest: 3,
  metadata: null,
  parentCategoryId: null,
  createdAt: FECHA,
  createdBy: null,
  lastChangedAt: FECHA,
  lastChangedBy: null,
  changedReason: null,
  checksum: null,
  changeSignature: null,
  parentCategory: null,
  ...overrides,
});

/** Lo que la API responde: sin id interno ni id del padre, con el referenceId del padre. */
const toResponse = (category: CategoryWithParent) => ({
  referenceId: category.referenceId,
  name: category.name,
  slug: category.slug,
  description: category.description,
  icon: category.icon,
  color: category.color,
  sortOrder: category.sortOrder,
  status: category.status,
  isVisible: category.isVisible,
  requiresVerification: category.requiresVerification,
  maxBudgetOptionsPerRequest: category.maxBudgetOptionsPerRequest,
  metadata: category.metadata,
  parentCategoryReferenceId: category.parentCategory?.referenceId ?? null,
  createdAt: category.createdAt,
  lastChangedAt: category.lastChangedAt,
});

describe('CategoriesController', () => {
  let controller: CategoriesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CategoriesController],
      providers: [
        {
          provide: CategoriesService,
          useValue: {
            findAll: mockFindAll,
            findMainCategories: mockFindMainCategories,
            findSubcategories: mockFindSubcategories,
            searchCategories: mockSearchCategories,
            findOneForViewer: mockFindOneForViewer,
            findBySlug: mockFindBySlug,
            getCategoryStats: mockGetCategoryStats,
          },
        },
      ],
    })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<CategoriesController>(CategoriesController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('permisos', () => {
    it('las lecturas públicas no exigen permisos', () => {
      for (const name of [
        'findAll',
        'findMainCategories',
        'findOne',
      ] as const) {
        // Act
        const required = new Reflector().get<string[]>(
          'permissions',
          // eslint-disable-next-line @typescript-eslint/unbound-method -- solo se lee la metadata del handler, no se invoca
          CategoriesController.prototype[name],
        );

        // Assert
        expect(required).toBeUndefined();
      }
    });
  });

  // ── findAll ───────────────────────────────────────────────────────────────
  describe('findAll', () => {
    it('debe retornar la lista de categorías activas y visibles', async () => {
      // Arrange
      const category = buildCategory();
      mockFindAll.mockResolvedValue([category]);

      // Act
      const result = await controller.findAll();

      // Assert
      expect(result).toEqual([toResponse(category)]);
      expect(result[0]).not.toHaveProperty('id');
      expect(mockFindAll).toHaveBeenCalled();
    });

    it('debe retornar arreglo vacío cuando no existen categorías', async () => {
      // Arrange
      mockFindAll.mockResolvedValue([]);

      // Act
      const result = await controller.findAll();

      // Assert
      expect(result).toEqual([]);
    });
  });

  // ── findMainCategories ────────────────────────────────────────────────────
  describe('findMainCategories', () => {
    it('debe retornar únicamente las categorías raíz activas', async () => {
      // Arrange
      const category = buildCategory({ name: 'Hogar' });
      mockFindMainCategories.mockResolvedValue([category]);

      // Act
      const result = await controller.findMainCategories();

      // Assert
      expect(result).toEqual([toResponse(category)]);
      expect(result[0].parentCategoryReferenceId).toBeNull();
      expect(mockFindMainCategories).toHaveBeenCalled();
    });
  });

  // ── findSubcategories ─────────────────────────────────────────────────────
  describe('findSubcategories', () => {
    it('debe retornar las subcategorías del padre solicitado', async () => {
      // Arrange
      const param = { parentReferenceId: PARENT_REF };
      const subcategory = buildCategory({
        id: 10,
        name: 'Desagüe',
        parentCategoryId: 5,
        parentCategory: { referenceId: PARENT_REF },
      });
      mockFindSubcategories.mockResolvedValue([subcategory]);

      // Act
      const result = await controller.findSubcategories(param);

      // Assert
      expect(result).toEqual([toResponse(subcategory)]);
      expect(result[0].parentCategoryReferenceId).toBe(PARENT_REF);
      expect(result[0]).not.toHaveProperty('parentCategoryId');
      expect(mockFindSubcategories).toHaveBeenCalledWith(PARENT_REF);
    });
  });

  // ── searchCategories ──────────────────────────────────────────────────────
  describe('searchCategories', () => {
    it('debe retornar categorías que coincidan con el término de búsqueda', async () => {
      // Arrange
      const query = { q: 'plom' } as never;
      const category = buildCategory();
      mockSearchCategories.mockResolvedValue([category]);

      // Act
      const result = await controller.searchCategories(query);

      // Assert
      expect(result).toEqual([toResponse(category)]);
      expect(mockSearchCategories).toHaveBeenCalledWith('plom');
    });

    it('debe retornar arreglo vacío cuando el término no coincide con nada', async () => {
      // Arrange
      const query = { q: 'xyz_no_existe' } as never;
      mockSearchCategories.mockResolvedValue([]);

      // Act
      const result = await controller.searchCategories(query);

      // Assert
      expect(result).toEqual([]);
    });
  });

  // ── findOne ───────────────────────────────────────────────────────────────
  describe('findOne', () => {
    const param = { referenceId: CATEGORY_REF };
    const userWith = (...permissions: string[]) =>
      ({ permissions }) as unknown as IUserDataOnJwt;

    it('debe retornar la categoría correspondiente al referenceId proporcionado', async () => {
      // Arrange
      const category = buildCategory();
      mockFindOneForViewer.mockResolvedValue(category);

      // Act
      const result = await controller.findOne(param);

      // Assert
      expect(result).toEqual(toResponse(category));
      expect(mockFindOneForViewer).toHaveBeenCalledWith(CATEGORY_REF, false);
    });

    it('anónimo o sin permiso de categorías no puede ver ocultas (canSeeHidden=false)', async () => {
      // Arrange
      mockFindOneForViewer.mockResolvedValue(buildCategory());

      // Act
      await controller.findOne(param, userWith('dashboard:read'));
      await controller.findOne(param, undefined);

      // Assert
      expect(mockFindOneForViewer).toHaveBeenNthCalledWith(
        1,
        CATEGORY_REF,
        false,
      );
      expect(mockFindOneForViewer).toHaveBeenNthCalledWith(
        2,
        CATEGORY_REF,
        false,
      );
    });

    it.each([PERMISSIONS.ADMIN.ALL, PERMISSIONS.CATEGORIES.MANAGE])(
      'con el permiso %s puede ver ocultas (canSeeHidden=true)',
      async (permission) => {
        // Arrange
        mockFindOneForViewer.mockResolvedValue(buildCategory());

        // Act
        await controller.findOne(param, userWith(permission));

        // Assert
        expect(mockFindOneForViewer).toHaveBeenCalledWith(CATEGORY_REF, true);
      },
    );

    it('debe propagar NotFoundException cuando la categoría no existe', async () => {
      // Arrange
      const p = { referenceId: MISSING_REF };
      mockFindOneForViewer.mockRejectedValue(new NotFoundException());

      // Act & Assert
      await expect(controller.findOne(p)).rejects.toThrow(NotFoundException);
    });
  });

  // ── findBySlug ────────────────────────────────────────────────────────────
  describe('findBySlug', () => {
    it('debe retornar la categoría activa correspondiente al slug', async () => {
      // Arrange
      const category = buildCategory();
      mockFindBySlug.mockResolvedValue(category);

      // Act
      const result = await controller.findBySlug('plomeria');

      // Assert
      expect(result).toEqual(toResponse(category));
      expect(mockFindBySlug).toHaveBeenCalledWith('plomeria');
    });

    it('debe propagar NotFoundException cuando el slug no existe', async () => {
      // Arrange
      mockFindBySlug.mockRejectedValue(new NotFoundException());

      // Act & Assert
      await expect(controller.findBySlug('slug-invalido')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── getCategoryStats ──────────────────────────────────────────────────────
  describe('getCategoryStats', () => {
    it('debe retornar las estadísticas de la categoría solicitada', async () => {
      // Arrange
      const param = { referenceId: CATEGORY_REF };
      const expected = {
        professionalCount: 10,
        serviceCount: 5,
        averageRating: 4.5,
        totalServices: 5,
      };
      mockGetCategoryStats.mockResolvedValue(expected);

      // Act
      const result = await controller.getCategoryStats(param);

      // Assert
      expect(result).toEqual(expected);
      expect(mockGetCategoryStats).toHaveBeenCalledWith(CATEGORY_REF);
    });
  });
});
