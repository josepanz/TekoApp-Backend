import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CategoryStatus } from '@prisma/client';
import {
  CategoriesDbService,
  CategoryWithParent,
} from '@modules/categories-db/services/categories-db.service';
import { CategoriesService } from './categories.service';
import type { CreateCategoryDto } from '../dtos/request/create-category.dto';

// ── Mocks de CategoriesDbService ────────────────────────────────────────────
const mockCreate = jest.fn();
const mockFindUnique = jest.fn();
const mockFindFirst = jest.fn();
const mockFindMany = jest.fn();
const mockUpdate = jest.fn();
const mockDelete = jest.fn();
const mockCountSubcategories = jest.fn();
const mockSearch = jest.fn();

// ── Fixture base de categoría ────────────────────────────────────────────────
const CATEGORY_REF = '11111111-1111-4111-8111-111111111111';
const PARENT_REF = '22222222-2222-4222-8222-222222222222';
const MISSING_REF = '99999999-9999-4999-8999-999999999999';

const categoriaBase: CategoryWithParent = {
  id: 1,
  referenceId: CATEGORY_REF,
  name: 'Tecnología',
  slug: 'tecnologia',
  description: 'Categoría de tecnología',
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
  createdAt: new Date('2024-01-01'),
  createdBy: null,
  lastChangedAt: new Date('2024-01-01'),
  lastChangedBy: null,
  changedReason: null,
  checksum: null,
  changeSignature: null,
  parentCategory: null,
};

// ── Suite principal ──────────────────────────────────────────────────────────
describe('CategoriesService', () => {
  let service: CategoriesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesService,
        {
          provide: CategoriesDbService,
          useValue: {
            create: mockCreate,
            findUnique: mockFindUnique,
            findFirst: mockFindFirst,
            findMany: mockFindMany,
            update: mockUpdate,
            delete: mockDelete,
            countSubcategories: mockCountSubcategories,
            search: mockSearch,
          },
        },
      ],
    }).compile();

    service = module.get<CategoriesService>(CategoriesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ── findOne ──────────────────────────────────────────────────────────────
  describe('findOne', () => {
    it('debe retornar la categoría cuando existe', async () => {
      // Arrange
      mockFindUnique.mockResolvedValue(categoriaBase);

      // Act
      const resultado = await service.findOne(CATEGORY_REF);

      // Assert
      expect(resultado).toEqual(categoriaBase);
      expect(mockFindUnique).toHaveBeenCalledWith({
        referenceId: CATEGORY_REF,
      });
    });

    it('debe lanzar NotFoundException si la categoría no existe', async () => {
      // Arrange
      mockFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.findOne(MISSING_REF)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── findOneForViewer (DEF-BE-008) ───────────────────────────────────────
  describe('findOneForViewer', () => {
    it('devuelve una categoría activa y visible a cualquiera', async () => {
      mockFindUnique.mockResolvedValue(categoriaBase);

      await expect(
        service.findOneForViewer(CATEGORY_REF, false),
      ).resolves.toEqual(categoriaBase);
    });

    it.each([
      ['oculta', { isVisible: false }],
      ['inactiva', { status: CategoryStatus.INACTIVE }],
    ])(
      'lanza NotFoundException si está %s y no puede verla',
      async (_n, patch) => {
        mockFindUnique.mockResolvedValue({ ...categoriaBase, ...patch });

        await expect(
          service.findOneForViewer(CATEGORY_REF, false),
        ).rejects.toThrow(NotFoundException);
      },
    );

    it('un admin sí ve la categoría oculta o inactiva', async () => {
      const oculta = {
        ...categoriaBase,
        isVisible: false,
        status: CategoryStatus.INACTIVE,
      };
      mockFindUnique.mockResolvedValue(oculta);

      await expect(
        service.findOneForViewer(CATEGORY_REF, true),
      ).resolves.toEqual(oculta);
    });

    it('lanza NotFoundException si no existe, aun para un admin', async () => {
      mockFindUnique.mockResolvedValue(null);

      await expect(service.findOneForViewer(MISSING_REF, true)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── create ───────────────────────────────────────────────────────────────
  describe('create', () => {
    const dto: CreateCategoryDto = {
      name: 'Salud',
      description: 'Categoría de salud',
      icon: null,
      color: null,
      sortOrder: 1,
      status: CategoryStatus.ACTIVE,
      isVisible: true,
      requiresVerification: false,
      metadata: null,
      slug: undefined,
      parentCategoryReferenceId: undefined,
    };

    it('debe crear la categoría correctamente y retornarla', async () => {
      // Arrange
      const categoriaCreada: CategoryWithParent = {
        ...categoriaBase,
        id: 2,
        name: 'Salud',
        slug: 'salud',
      };
      mockFindUnique.mockResolvedValue(null); // no existe previa con ese nombre
      mockCreate.mockResolvedValue(categoriaCreada);

      // Act
      const resultado = await service.create(dto);

      // Assert
      expect(resultado).toEqual(categoriaCreada);
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Salud', slug: 'salud' }),
      );
    });

    it('debe lanzar ConflictException si ya existe una categoría con el mismo nombre', async () => {
      // Arrange
      mockFindUnique.mockResolvedValue(categoriaBase);

      // Act & Assert
      await expect(service.create(dto)).rejects.toThrow(ConflictException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('debe conectar la subcategoría al id interno del padre resuelto por su referenceId', async () => {
      // Arrange
      const padre: CategoryWithParent = {
        ...categoriaBase,
        id: 7,
        referenceId: PARENT_REF,
      };
      const dtoConPadre: CreateCategoryDto = {
        ...dto,
        parentCategoryReferenceId: PARENT_REF,
      };
      mockFindUnique
        .mockResolvedValueOnce(null) // búsqueda por nombre → no hay conflicto
        .mockResolvedValueOnce(padre);
      mockCreate.mockResolvedValue({
        ...categoriaBase,
        parentCategoryId: 7,
        parentCategory: { referenceId: PARENT_REF },
      });

      // Act
      await service.create(dtoConPadre);

      // Assert
      expect(mockFindUnique).toHaveBeenNthCalledWith(2, {
        referenceId: PARENT_REF,
      });
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          parentCategory: { connect: { id: 7 } },
        }),
      );
    });

    it('debe lanzar NotFoundException si la categoría padre no existe', async () => {
      // Arrange
      const dtoConPadre: CreateCategoryDto = {
        ...dto,
        parentCategoryReferenceId: MISSING_REF,
      };
      mockFindUnique
        .mockResolvedValueOnce(null) // búsqueda por nombre → no hay conflicto
        .mockResolvedValueOnce(null); // búsqueda de padre → no existe

      // Act & Assert
      await expect(service.create(dtoConPadre)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('debe lanzar BadRequestException si la categoría padre ya es subcategoría (tercer nivel)', async () => {
      // Arrange
      const padreQueEsSubcategoria: CategoryWithParent = {
        ...categoriaBase,
        id: 50,
        referenceId: PARENT_REF,
        parentCategoryId: 1, // ya tiene padre → tercer nivel prohibido
        parentCategory: { referenceId: CATEGORY_REF },
      };
      const dtoConPadre: CreateCategoryDto = {
        ...dto,
        parentCategoryReferenceId: PARENT_REF,
      };

      mockFindUnique
        .mockResolvedValueOnce(null) // sin conflicto de nombre
        .mockResolvedValueOnce(padreQueEsSubcategoria); // padre encontrado pero es subcategoría

      // Act & Assert
      await expect(service.create(dtoConPadre)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockCreate).not.toHaveBeenCalled();
    });
  });

  // ── changeStatus ─────────────────────────────────────────────────────────
  describe('changeStatus', () => {
    it('debe actualizar el status de la categoría existente', async () => {
      // Arrange
      const categoriaActualizada: CategoryWithParent = {
        ...categoriaBase,
        status: CategoryStatus.INACTIVE,
      };
      mockFindUnique.mockResolvedValue(categoriaBase);
      mockUpdate.mockResolvedValue(categoriaActualizada);

      // Act
      const resultado = await service.changeStatus(
        CATEGORY_REF,
        CategoryStatus.INACTIVE,
      );

      // Assert
      expect(resultado.status).toBe(CategoryStatus.INACTIVE);
      expect(mockUpdate).toHaveBeenCalledWith(1, {
        status: CategoryStatus.INACTIVE,
      });
    });

    it('debe lanzar NotFoundException si la categoría no existe al cambiar estado', async () => {
      // Arrange
      mockFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.changeStatus(MISSING_REF, CategoryStatus.INACTIVE),
      ).rejects.toThrow(NotFoundException);
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });

  // ── getCategoryStats ──────────────────────────────────────────────────────
  describe('getCategoryStats', () => {
    it('debe retornar professionalCount, serviceCount, averageRating y totalServices correctamente', async () => {
      // Arrange
      const categoriaConRelaciones = {
        ...categoriaBase,
        professionals: [
          { averageRating: 4.5 },
          { averageRating: 5.0 },
          { averageRating: 0 }, // sin calificación, no debe contar
        ],
        services: [{}, {}],
      };
      mockFindUnique.mockResolvedValue(categoriaConRelaciones);

      // Act
      const stats = await service.getCategoryStats(CATEGORY_REF);

      // Assert
      expect(stats.professionalCount).toBe(3);
      expect(stats.serviceCount).toBe(2);
      expect(stats.totalServices).toBe(2);
      expect(stats.averageRating).toBe(4.75); // (4.5 + 5.0) / 2
    });

    it('debe retornar averageRating en 0 si ningún profesional tiene calificación', async () => {
      // Arrange
      const categoriaVacia = {
        ...categoriaBase,
        professionals: [{ averageRating: 0 }],
        services: [],
      };
      mockFindUnique.mockResolvedValue(categoriaVacia);

      // Act
      const stats = await service.getCategoryStats(CATEGORY_REF);

      // Assert
      expect(stats.averageRating).toBe(0);
      expect(stats.professionalCount).toBe(1);
      expect(stats.serviceCount).toBe(0);
    });

    it('debe lanzar NotFoundException si la categoría no existe al obtener stats', async () => {
      // Arrange
      mockFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getCategoryStats(MISSING_REF)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── findSubcategories ─────────────────────────────────────────────────────
  describe('findSubcategories', () => {
    it('debe retornar las subcategorías del padre especificado', async () => {
      // Arrange
      const parentCategory = { referenceId: PARENT_REF };
      const subcategorias: CategoryWithParent[] = [
        { ...categoriaBase, id: 10, name: 'Sub A', parentCategory },
        { ...categoriaBase, id: 11, name: 'Sub B', parentCategory },
      ];
      mockFindMany.mockResolvedValue(subcategorias);

      // Act
      const resultado = await service.findSubcategories(PARENT_REF);

      // Assert
      expect(resultado).toHaveLength(2);
      expect(
        resultado.every((c) => c.parentCategory?.referenceId === PARENT_REF),
      ).toBe(true);
      expect(mockFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            parentCategory: { referenceId: PARENT_REF },
          }) as unknown,
        }),
      );
    });

    it('debe retornar arreglo vacío si el padre no tiene subcategorías', async () => {
      // Arrange
      mockFindMany.mockResolvedValue([]);

      // Act
      const resultado = await service.findSubcategories(MISSING_REF);

      // Assert
      expect(resultado).toEqual([]);
    });
  });

  // ── findAll ───────────────────────────────────────────────────────────────
  describe('findAll', () => {
    it('debe retornar únicamente categorías activas y visibles', async () => {
      // Arrange
      mockFindMany.mockResolvedValue([categoriaBase]);

      // Act
      const resultado = await service.findAll();

      // Assert
      expect(resultado).toHaveLength(1);
      expect(mockFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: CategoryStatus.ACTIVE, isVisible: true },
        }),
      );
    });
  });

  // ── findBySlug ────────────────────────────────────────────────────────────
  describe('findBySlug', () => {
    it('debe retornar la categoría que coincide con el slug', async () => {
      // Arrange
      mockFindFirst.mockResolvedValue(categoriaBase);

      // Act
      const resultado = await service.findBySlug('tecnologia');

      // Assert
      expect(resultado).toEqual(categoriaBase);
      expect(mockFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'tecnologia' }),
      );
    });

    it('debe lanzar NotFoundException si no existe categoría con ese slug', async () => {
      // Arrange
      mockFindFirst.mockResolvedValue(null);

      // Act & Assert
      await expect(service.findBySlug('inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── toggleVisibility ──────────────────────────────────────────────────────
  describe('toggleVisibility', () => {
    it('debe invertir la visibilidad de una categoría visible a oculta', async () => {
      // Arrange
      const categoriaOculta: CategoryWithParent = {
        ...categoriaBase,
        isVisible: false,
      };
      mockFindUnique.mockResolvedValue(categoriaBase); // isVisible: true
      mockUpdate.mockResolvedValue(categoriaOculta);

      // Act
      const resultado = await service.toggleVisibility(CATEGORY_REF);

      // Assert
      expect(resultado.isVisible).toBe(false);
      expect(mockUpdate).toHaveBeenCalledWith(1, { isVisible: false });
    });

    it('debe lanzar NotFoundException si la categoría no existe al cambiar visibilidad', async () => {
      // Arrange
      mockFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.toggleVisibility(MISSING_REF)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── searchCategories ──────────────────────────────────────────────────────
  describe('searchCategories', () => {
    it('debe retornar resultados cuando el query tiene contenido', async () => {
      // Arrange
      mockSearch.mockResolvedValue([categoriaBase]);

      // Act
      const resultado = await service.searchCategories('tec');

      // Assert
      expect(resultado).toHaveLength(1);
      expect(mockSearch).toHaveBeenCalledWith('tec');
    });

    it('debe retornar arreglo vacío sin llamar al db si el query está vacío', async () => {
      // Act
      const resultado = await service.searchCategories('');

      // Assert
      expect(resultado).toEqual([]);
      expect(mockSearch).not.toHaveBeenCalled();
    });
  });

  // ── update ────────────────────────────────────────────────────────────────
  describe('update', () => {
    it('debe actualizar por el id interno y conectar el nuevo padre resuelto por referenceId', async () => {
      // Arrange
      const padre: CategoryWithParent = {
        ...categoriaBase,
        id: 7,
        referenceId: PARENT_REF,
      };
      mockFindUnique
        .mockResolvedValueOnce(categoriaBase)
        .mockResolvedValueOnce(padre);
      mockUpdate.mockResolvedValue({
        ...categoriaBase,
        parentCategoryId: 7,
        parentCategory: { referenceId: PARENT_REF },
      });

      // Act
      await service.update(CATEGORY_REF, {
        parentCategoryReferenceId: PARENT_REF,
      });

      // Assert
      expect(mockUpdate).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ parentCategory: { connect: { id: 7 } } }),
      );
      expect(mockUpdate).not.toHaveBeenCalledWith(
        1,
        expect.objectContaining({ parentCategoryReferenceId: PARENT_REF }),
      );
    });

    it('debe lanzar BadRequestException si la categoría se asigna a sí misma como padre', async () => {
      // Arrange
      mockFindUnique.mockResolvedValue(categoriaBase);

      // Act & Assert
      await expect(
        service.update(CATEGORY_REF, {
          parentCategoryReferenceId: CATEGORY_REF,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });

  // ── remove ────────────────────────────────────────────────────────────────
  describe('remove', () => {
    it('debe eliminar la categoría si no tiene dependencias', async () => {
      // Arrange
      const categoriaLimpia = {
        ...categoriaBase,
        professionals: [],
        services: [],
      };
      mockFindUnique.mockResolvedValue(categoriaLimpia);
      mockCountSubcategories.mockResolvedValue(0);
      mockDelete.mockResolvedValue(categoriaLimpia);

      // Act
      await service.remove(CATEGORY_REF);

      // Assert
      expect(mockFindUnique).toHaveBeenCalledWith({
        referenceId: CATEGORY_REF,
      });
      expect(mockDelete).toHaveBeenCalledWith(1);
    });

    it('debe lanzar NotFoundException si la categoría no existe al eliminar', async () => {
      // Arrange
      mockFindUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.remove(MISSING_REF)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('debe lanzar BadRequestException si la categoría tiene subcategorías hijas', async () => {
      // Arrange
      const categoriaLimpia = {
        ...categoriaBase,
        professionals: [],
        services: [],
      };
      mockFindUnique.mockResolvedValue(categoriaLimpia);
      mockCountSubcategories.mockResolvedValue(3);

      // Act & Assert
      await expect(service.remove(CATEGORY_REF)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockDelete).not.toHaveBeenCalled();
    });
  });
});
