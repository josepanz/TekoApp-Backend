import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { AdminCategoriesController } from './admin-categories.controller';
import { CategoriesService } from '@api/categories/services/categories.service';
import { CategoryStatus } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { PERMISSIONS } from '@common/enum/permissions.enum';

const PERMISSIONS_KEY = 'permissions';
const GUARDS_KEY = '__guards__';

// ── mocks de nivel de módulo ─────────────────────────────────────────────────
const mockCreate = jest.fn();
const mockFindAllWithRelations = jest.fn();
const mockUpdate = jest.fn();
const mockChangeStatus = jest.fn();
const mockToggleVisibility = jest.fn();
const mockRemove = jest.fn();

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
      const dto = { name: 'Plomería', slug: 'plomeria' } as never;
      const expected = { id: 1, name: 'Plomería' };
      mockCreate.mockResolvedValue(expected);

      // Act
      const result = await controller.create(dto);

      // Assert
      expect(result).toEqual(expected);
      expect(mockCreate).toHaveBeenCalledWith(dto);
    });
  });

  // ── findAllWithRelations ──────────────────────────────────────────────────
  describe('findAllWithRelations', () => {
    it('debe retornar todas las categorías con sus relaciones', async () => {
      // Arrange
      const expected = {
        data: [{ id: 1, name: 'Plomería', subcategories: [] }],
        pagination: { total: 1, page: 2, pageSize: 5, totalPages: 1 },
      };
      mockFindAllWithRelations.mockResolvedValue(expected);

      // Act
      const result = await controller.findAllWithRelations({
        page: 2,
        pageSize: 5,
      });

      // Assert
      expect(result).toEqual(expected);
      expect(mockFindAllWithRelations).toHaveBeenCalledWith(2, 5);
    });
  });

  // ── update ────────────────────────────────────────────────────────────────
  describe('update', () => {
    it('debe retornar la categoría actualizada con los nuevos datos', async () => {
      // Arrange
      const param = { id: 1 } as never;
      const dto = { name: 'Plomería Avanzada' } as never;
      const expected = { id: 1, name: 'Plomería Avanzada' };
      mockUpdate.mockResolvedValue(expected);

      // Act
      const result = await controller.update(param, dto);

      // Assert
      expect(result).toEqual(expected);
      expect(mockUpdate).toHaveBeenCalledWith(1, dto);
    });

    it('debe propagar NotFoundException cuando se intenta actualizar una categoría inexistente', async () => {
      // Arrange
      const param = { id: 999 } as never;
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
      const param = { id: 1 } as never;
      const query = { status: CategoryStatus.INACTIVE } as never;
      const expected = { id: 1, status: CategoryStatus.INACTIVE };
      mockChangeStatus.mockResolvedValue(expected);

      // Act
      const result = await controller.changeStatus(param, query);

      // Assert
      expect(result).toEqual(expected);
      expect(mockChangeStatus).toHaveBeenCalledWith(1, CategoryStatus.INACTIVE);
    });
  });

  // ── toggleVisibility ──────────────────────────────────────────────────────
  describe('toggleVisibility', () => {
    it('debe invertir la visibilidad de la categoría y retornar el resultado', async () => {
      // Arrange
      const param = { id: 1 } as never;
      const expected = { id: 1, isVisible: false };
      mockToggleVisibility.mockResolvedValue(expected);

      // Act
      const result = await controller.toggleVisibility(param);

      // Assert
      expect(result).toEqual(expected);
      expect(mockToggleVisibility).toHaveBeenCalledWith(1);
    });
  });

  // ── remove ────────────────────────────────────────────────────────────────
  describe('remove', () => {
    it('debe eliminar la categoría y retornar undefined (204)', async () => {
      // Arrange
      const param = { id: 1 } as never;
      mockRemove.mockResolvedValue(undefined);

      // Act
      const result = await controller.remove(param);

      // Assert
      expect(result).toBeUndefined();
      expect(mockRemove).toHaveBeenCalledWith(1);
    });

    it('debe propagar NotFoundException cuando la categoría a eliminar no existe', async () => {
      // Arrange
      const param = { id: 999 } as never;
      mockRemove.mockRejectedValue(new NotFoundException());

      // Act & Assert
      await expect(controller.remove(param)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findOne', () => {
    it('devuelve una categoría oculta sin sus relaciones ni campos internos', async () => {
      const findOne = jest.fn().mockResolvedValue({
        id: 5,
        name: 'Oculta',
        isVisible: false,
        professionals: [{ id: 1 }],
        services: [{ id: 2 }],
        checksum: 'x',
      });
      const target = new AdminCategoriesController({ findOne } as never);

      const result = await target.findOne({ id: 5 });

      expect(findOne).toHaveBeenCalledWith(5);
      expect(result).toMatchObject({ id: 5, name: 'Oculta', isVisible: false });
      expect(result).not.toHaveProperty('professionals');
      expect(result).not.toHaveProperty('services');
      expect(result).not.toHaveProperty('checksum');
    });
  });
});
