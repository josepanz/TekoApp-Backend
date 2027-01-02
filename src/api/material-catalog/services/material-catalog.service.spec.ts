/**
 * Suite: MaterialCatalogService (listado, alta y edición con lista cerrada de campos)
 * Casos: CP-BE-BUD-029 (ver test/qa/casos/CP-BUD.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: mocks de Prisma y de configuración
 * Trazabilidad: matriz S2 (S2-API3, H-11, H-12)
 */
import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MaterialQualityTier } from '@prisma/client';
import { MaterialCatalogService } from './material-catalog.service';
import { MaterialCatalogDbService } from '@modules/material-catalog-db/services/material-catalog-db.service';
import { GetMaterialCatalogListQueryDTO } from '../dtos/request';

const mockFindPaginated = jest.fn();
const mockFindByReferenceId = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockFindCategoryIdByReferenceId = jest.fn();

const CATEGORY_REF = '6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const OTHER_CATEGORY_REF = '7b2c3d4e-5f6a-4b7c-9d8e-0f1a2b3c4d5e';
const ITEM_REF = '8c3d4e5f-6a7b-4c8d-8e9f-1a2b3c4d5e6f';

describe('MaterialCatalogService', () => {
  let service: MaterialCatalogService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaterialCatalogService,
        {
          provide: MaterialCatalogDbService,
          useValue: {
            findPaginated: mockFindPaginated,
            findByReferenceId: mockFindByReferenceId,
            create: mockCreate,
            update: mockUpdate,
            findCategoryIdByReferenceId: mockFindCategoryIdByReferenceId,
          },
        },
      ],
    }).compile();

    service = module.get<MaterialCatalogService>(MaterialCatalogService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('list', () => {
    it('debe delegar en el db service la paginación', async () => {
      // Arrange
      const paginated = {
        data: [],
        pagination: { total: 0, page: 1, pageSize: 10, totalPages: 0 },
      };
      mockFindPaginated.mockResolvedValue(paginated);

      // Act
      const result = await service.list({
        page: 1,
        pageSize: 10,
      } as GetMaterialCatalogListQueryDTO);

      // Assert
      expect(result).toEqual(paginated);
    });

    it('debe exponer el referenceId de la categoría y no el id interno', async () => {
      // Arrange
      const pagination = { total: 1, page: 1, pageSize: 10, totalPages: 1 };
      mockFindPaginated.mockResolvedValue({
        data: [
          {
            id: 1,
            referenceId: ITEM_REF,
            categoryId: 4,
            category: { referenceId: CATEGORY_REF },
            countryId: null,
            name: 'Cerámica',
            unit: 'm2',
            qualityTier: MaterialQualityTier.STANDARD,
            defaultPrice: 45000,
            isActive: true,
          },
        ],
        pagination,
      });

      // Act
      const result = await service.list({
        page: 1,
        pageSize: 10,
        categoryReferenceId: CATEGORY_REF,
      } as GetMaterialCatalogListQueryDTO);

      // Assert
      expect(result.data[0]).toMatchObject({
        referenceId: ITEM_REF,
        categoryReferenceId: CATEGORY_REF,
      });
      expect(result.data[0]).not.toHaveProperty('id');
      expect(result.data[0]).not.toHaveProperty('categoryId');
      expect(mockFindPaginated).toHaveBeenCalledWith(
        expect.objectContaining({ categoryReferenceId: CATEGORY_REF }),
      );
    });
  });

  describe('create', () => {
    it('debe crear el ítem con el createdBy del usuario autenticado', async () => {
      // Arrange
      const fields = {
        name: 'Cerámica',
        unit: 'm2',
        qualityTier: MaterialQualityTier.STANDARD,
        defaultPrice: 45000,
      };
      const dto = { categoryReferenceId: CATEGORY_REF, ...fields };
      const created = {
        id: 1,
        referenceId: ITEM_REF,
        categoryId: 4,
        category: { referenceId: CATEGORY_REF },
        countryId: null,
        isActive: true,
        createdBy: 'staff-ref-1',
        ...fields,
      };
      mockFindCategoryIdByReferenceId.mockResolvedValue(4);
      mockCreate.mockResolvedValue(created);

      // Act
      const result = await service.create(dto, 'staff-ref-1');

      // Assert
      expect(result).toEqual({
        referenceId: ITEM_REF,
        categoryReferenceId: CATEGORY_REF,
        countryId: null,
        name: 'Cerámica',
        unit: 'm2',
        qualityTier: MaterialQualityTier.STANDARD,
        defaultPrice: 45000,
        isActive: true,
      });
      expect(mockFindCategoryIdByReferenceId).toHaveBeenCalledWith(
        CATEGORY_REF,
      );
      expect(mockCreate).toHaveBeenCalledWith({
        ...fields,
        categoryId: 4,
        createdBy: 'staff-ref-1',
      });
    });

    it('debe lanzar NotFoundException si la categoría no existe', async () => {
      // Arrange
      mockFindCategoryIdByReferenceId.mockResolvedValue(null);
      const dto = {
        categoryReferenceId: CATEGORY_REF,
        name: 'Cerámica',
        unit: 'm2',
        qualityTier: MaterialQualityTier.STANDARD,
        defaultPrice: 45000,
      };

      // Act & Assert
      await expect(service.create(dto, 'staff-ref-1')).rejects.toThrow(
        NotFoundException,
      );
      expect(mockCreate).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('debe actualizar el ítem cuando existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({ id: 1, referenceId: ITEM_REF });
      mockUpdate.mockResolvedValue({
        id: 1,
        referenceId: ITEM_REF,
        categoryId: 4,
        category: { referenceId: CATEGORY_REF },
        countryId: null,
        name: 'Cerámica',
        unit: 'm2',
        qualityTier: MaterialQualityTier.STANDARD,
        defaultPrice: 45000,
        isActive: false,
        lastChangedBy: 'staff-ref-1',
      });

      // Act
      const result = await service.update(
        ITEM_REF,
        { isActive: false },
        'staff-ref-1',
      );

      // Assert
      expect(result).toMatchObject({
        referenceId: ITEM_REF,
        categoryReferenceId: CATEGORY_REF,
        isActive: false,
      });
      expect(result).not.toHaveProperty('id');
      expect(result).not.toHaveProperty('lastChangedBy');
      expect(mockFindCategoryIdByReferenceId).not.toHaveBeenCalled();
      expect(mockUpdate).toHaveBeenCalledWith(1, {
        isActive: false,
        lastChangedBy: 'staff-ref-1',
      });
    });

    it('debe resolver la nueva categoría por referenceId al cambiarla', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({ id: 1, referenceId: ITEM_REF });
      mockFindCategoryIdByReferenceId.mockResolvedValue(9);
      mockUpdate.mockResolvedValue({
        id: 1,
        referenceId: ITEM_REF,
        categoryId: 9,
        category: { referenceId: OTHER_CATEGORY_REF },
        countryId: null,
        name: 'Cerámica',
        unit: 'm2',
        qualityTier: MaterialQualityTier.STANDARD,
        defaultPrice: 45000,
        isActive: true,
      });

      // Act
      const result = await service.update(
        ITEM_REF,
        { categoryReferenceId: OTHER_CATEGORY_REF },
        'staff-ref-1',
      );

      // Assert
      expect(result.categoryReferenceId).toBe(OTHER_CATEGORY_REF);
      expect(mockUpdate).toHaveBeenCalledWith(1, {
        categoryId: 9,
        lastChangedBy: 'staff-ref-1',
      });
    });

    it('debe lanzar NotFoundException si la nueva categoría no existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({ id: 1, referenceId: ITEM_REF });
      mockFindCategoryIdByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.update(
          ITEM_REF,
          { categoryReferenceId: OTHER_CATEGORY_REF },
          'staff-ref-1',
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('debe lanzar NotFoundException cuando el ítem no existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.update(
          '00000000-0000-4000-8000-000000000000',
          { isActive: false },
          'staff-ref-1',
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });
});
