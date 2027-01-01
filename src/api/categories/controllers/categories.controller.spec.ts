import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from '@api/categories/services/categories.service';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { PERMISSIONS } from '@common/enum/permissions.enum';

// ── mocks de nivel de módulo ─────────────────────────────────────────────────
const mockFindAll = jest.fn();
const mockFindMainCategories = jest.fn();
const mockFindSubcategories = jest.fn();
const mockSearchCategories = jest.fn();
const mockFindOneForViewer = jest.fn();
const mockFindBySlug = jest.fn();
const mockGetCategoryStats = jest.fn();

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
      const expected = [{ id: 1, name: 'Plomería' }];
      mockFindAll.mockResolvedValue(expected);

      // Act
      const result = await controller.findAll();

      // Assert
      expect(result).toEqual(expected);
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
      const expected = [{ id: 1, name: 'Hogar', parentCategoryId: null }];
      mockFindMainCategories.mockResolvedValue(expected);

      // Act
      const result = await controller.findMainCategories();

      // Assert
      expect(result).toEqual(expected);
      expect(mockFindMainCategories).toHaveBeenCalled();
    });
  });

  // ── findSubcategories ─────────────────────────────────────────────────────
  describe('findSubcategories', () => {
    it('debe retornar las subcategorías del padre solicitado', async () => {
      // Arrange
      const param = { parentId: 5 } as never;
      const expected = [{ id: 10, name: 'Desagüe', parentCategoryId: 5 }];
      mockFindSubcategories.mockResolvedValue(expected);

      // Act
      const result = await controller.findSubcategories(param);

      // Assert
      expect(result).toEqual(expected);
      expect(mockFindSubcategories).toHaveBeenCalledWith(5);
    });
  });

  // ── searchCategories ──────────────────────────────────────────────────────
  describe('searchCategories', () => {
    it('debe retornar categorías que coincidan con el término de búsqueda', async () => {
      // Arrange
      const query = { q: 'plom' } as never;
      const expected = [{ id: 1, name: 'Plomería' }];
      mockSearchCategories.mockResolvedValue(expected);

      // Act
      const result = await controller.searchCategories(query);

      // Assert
      expect(result).toEqual(expected);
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
    const param = { id: 1 } as never;
    const userWith = (...permissions: string[]) =>
      ({ permissions }) as unknown as IUserDataOnJwt;

    it('debe retornar la categoría correspondiente al id proporcionado', async () => {
      // Arrange
      const expected = { id: 1, name: 'Plomería' };
      mockFindOneForViewer.mockResolvedValue(expected);

      // Act
      const result = await controller.findOne(param);

      // Assert
      expect(result).toEqual(expected);
      expect(mockFindOneForViewer).toHaveBeenCalledWith(1, false);
    });

    it('anónimo o sin permiso de categorías no puede ver ocultas (canSeeHidden=false)', async () => {
      mockFindOneForViewer.mockResolvedValue({ id: 1 });

      await controller.findOne(param, userWith('dashboard:read'));
      await controller.findOne(param, undefined);

      expect(mockFindOneForViewer).toHaveBeenNthCalledWith(1, 1, false);
      expect(mockFindOneForViewer).toHaveBeenNthCalledWith(2, 1, false);
    });

    it.each([PERMISSIONS.ADMIN.ALL, PERMISSIONS.CATEGORIES.MANAGE])(
      'con el permiso %s puede ver ocultas (canSeeHidden=true)',
      async (permission) => {
        mockFindOneForViewer.mockResolvedValue({ id: 1 });

        await controller.findOne(param, userWith(permission));

        expect(mockFindOneForViewer).toHaveBeenCalledWith(1, true);
      },
    );

    it('debe propagar NotFoundException cuando la categoría no existe', async () => {
      // Arrange
      const p = { id: 999 } as never;
      mockFindOneForViewer.mockRejectedValue(new NotFoundException());

      // Act & Assert
      await expect(controller.findOne(p)).rejects.toThrow(NotFoundException);
    });
  });

  // ── findBySlug ────────────────────────────────────────────────────────────
  describe('findBySlug', () => {
    it('debe retornar la categoría activa correspondiente al slug', async () => {
      // Arrange
      const expected = { id: 1, slug: 'plomeria', name: 'Plomería' };
      mockFindBySlug.mockResolvedValue(expected);

      // Act
      const result = await controller.findBySlug('plomeria');

      // Assert
      expect(result).toEqual(expected);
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
      const param = { id: 1 } as never;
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
      expect(mockGetCategoryStats).toHaveBeenCalledWith(1);
    });
  });
});
