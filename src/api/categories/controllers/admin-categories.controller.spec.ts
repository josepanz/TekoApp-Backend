import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { AdminCategoriesController } from './admin-categories.controller';
import { CategoriesService } from '@api/categories/services/categories.service';
import { CategoryStatus } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { CategoryWithParent } from '@modules/categories-db/services/categories-db.service';

const PERMISSIONS_KEY = 'permissions';
const GUARDS_KEY = '__guards__';

// ── mocks de nivel de módulo ─────────────────────────────────────────────────
const mockCreate = jest.fn();
const mockFindAllWithRelations = jest.fn();
const mockUpdate = jest.fn();
const mockChangeStatus = jest.fn();
const mockToggleVisibility = jest.fn();
const mockRemove = jest.fn();
const mockFindOne = jest.fn();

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

describe('AdminCategoriesController', () => {
  let controller: AdminCategoriesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminCategoriesController],
      providers: [
        {
          provide: CategoriesService,
          useValue: {
            create: mockCreate,
            findAllWithRelations: mockFindAllWithRelations,
            update: mockUpdate,
            changeStatus: mockChangeStatus,
            toggleVisibility: mockToggleVisibility,
            remove: mockRemove,
            findOne: mockFindOne,
          },
        },
      ],
    })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<AdminCategoriesController>(
      AdminCategoriesController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  // ── DEF-BE-002: las rutas de escritura y `all` exigen permiso de categorías o admin:all ──
  describe('permisos (DEF-BE-002)', () => {
    const protectedHandlers = [
      'create',
      'findAllWithRelations',
      'update',
      'changeStatus',
      'toggleVisibility',
      'remove',
    ] as const;

    it.each(protectedHandlers)(
      '%s requiere categories.catalog:manage o admin:all y usa PermissionsGuard',
      (name) => {
        // eslint-disable-next-line @typescript-eslint/unbound-method -- solo se lee la metadata del handler, no se invoca
        const handler = AdminCategoriesController.prototype[name];
        const required = new Reflector().get<string[]>(
          PERMISSIONS_KEY,
          handler,
        );
        const guards = Reflect.getMetadata(GUARDS_KEY, handler) as unknown[];
        expect(required).toEqual([
          PERMISSIONS.CATEGORIES.MANAGE,
          PERMISSIONS.ADMIN.ALL,
        ]);
        expect(guards).toEqual(expect.arrayContaining([PermissionsGuard]));
      },
    );
  });

  // ── create ────────────────────────────────────────────────────────────────
  describe('create', () => {
    it('debe retornar la categoría creada cuando los datos son válidos', async () => {
      // Arrange
      const dto = {
        name: 'Desagüe',
        parentCategoryReferenceId: PARENT_REF,
      } as never;
      const created = buildCategory({
        name: 'Desagüe',
        parentCategoryId: 5,
        parentCategory: { referenceId: PARENT_REF },
      });
      mockCreate.mockResolvedValue(created);

      // Act
      const result = await controller.create(dto);

      // Assert
      expect(result).toEqual(toResponse(created));
      expect(result).not.toHaveProperty('id');
      expect(result).not.toHaveProperty('parentCategoryId');
      expect(mockCreate).toHaveBeenCalledWith(dto);
    });
  });

  // ── findAllWithRelations ──────────────────────────────────────────────────
  describe('findAllWithRelations', () => {
    it('debe retornar todas las categorías con sus relaciones', async () => {
      // Arrange
      const category = buildCategory();
      const pagination = { total: 1, page: 2, pageSize: 5, totalPages: 1 };
      mockFindAllWithRelations.mockResolvedValue({
        data: [category],
        pagination,
      });

      // Act
      const result = await controller.findAllWithRelations({
        page: 2,
        pageSize: 5,
      });

      // Assert
      expect(result).toEqual({ data: [toResponse(category)], pagination });
      expect(mockFindAllWithRelations).toHaveBeenCalledWith(2, 5);
    });
  });

  // ── update ────────────────────────────────────────────────────────────────
  describe('update', () => {
    it('debe retornar la categoría actualizada con los nuevos datos', async () => {
      // Arrange
      const param = { referenceId: CATEGORY_REF };
      const dto = { name: 'Plomería Avanzada' } as never;
      const updated = buildCategory({ name: 'Plomería Avanzada' });
      mockUpdate.mockResolvedValue(updated);

      // Act
      const result = await controller.update(param, dto);

      // Assert
      expect(result).toEqual(toResponse(updated));
      expect(mockUpdate).toHaveBeenCalledWith(CATEGORY_REF, dto);
    });

    it('debe propagar NotFoundException cuando se intenta actualizar una categoría inexistente', async () => {
      // Arrange
      const param = { referenceId: MISSING_REF };
      const dto = { name: 'X' } as never;
      mockUpdate.mockRejectedValue(new NotFoundException());

      // Act & Assert
      await expect(controller.update(param, dto)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── changeStatus ──────────────────────────────────────────────────────────
  describe('changeStatus', () => {
    it('debe retornar la categoría con el nuevo estado aplicado', async () => {
      // Arrange
      const param = { referenceId: CATEGORY_REF };
      const query = { status: CategoryStatus.INACTIVE } as never;
      const updated = buildCategory({ status: CategoryStatus.INACTIVE });
      mockChangeStatus.mockResolvedValue(updated);

      // Act
      const result = await controller.changeStatus(param, query);

      // Assert
      expect(result).toEqual(toResponse(updated));
      expect(mockChangeStatus).toHaveBeenCalledWith(
        CATEGORY_REF,
        CategoryStatus.INACTIVE,
      );
    });
  });

  // ── toggleVisibility ──────────────────────────────────────────────────────
  describe('toggleVisibility', () => {
    it('debe invertir la visibilidad de la categoría y retornar el resultado', async () => {
      // Arrange
      const param = { referenceId: CATEGORY_REF };
      const updated = buildCategory({ isVisible: false });
      mockToggleVisibility.mockResolvedValue(updated);

      // Act
      const result = await controller.toggleVisibility(param);

      // Assert
      expect(result).toEqual(toResponse(updated));
      expect(mockToggleVisibility).toHaveBeenCalledWith(CATEGORY_REF);
    });
  });

  // ── remove ────────────────────────────────────────────────────────────────
  describe('remove', () => {
    it('debe eliminar la categoría y retornar undefined (204)', async () => {
      // Arrange
      const param = { referenceId: CATEGORY_REF };
      mockRemove.mockResolvedValue(undefined);

      // Act
      const result = await controller.remove(param);

      // Assert
      expect(result).toBeUndefined();
      expect(mockRemove).toHaveBeenCalledWith(CATEGORY_REF);
    });

    it('debe propagar NotFoundException cuando la categoría a eliminar no existe', async () => {
      // Arrange
      const param = { referenceId: MISSING_REF };
      mockRemove.mockRejectedValue(new NotFoundException());

      // Act & Assert
      await expect(controller.remove(param)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findOne', () => {
    it('devuelve una categoría oculta sin sus relaciones ni campos internos', async () => {
      // Arrange
      mockFindOne.mockResolvedValue({
        ...buildCategory({ id: 5, name: 'Oculta', isVisible: false }),
        professionals: [{ id: 1 }],
        services: [{ id: 2 }],
        checksum: 'x',
      });

      // Act
      const result = await controller.findOne({ referenceId: CATEGORY_REF });

      // Assert
      expect(mockFindOne).toHaveBeenCalledWith(CATEGORY_REF);
      expect(result).toMatchObject({
        referenceId: CATEGORY_REF,
        name: 'Oculta',
        isVisible: false,
      });
      expect(result).not.toHaveProperty('id');
      expect(result).not.toHaveProperty('professionals');
      expect(result).not.toHaveProperty('services');
      expect(result).not.toHaveProperty('checksum');
    });
  });
});
