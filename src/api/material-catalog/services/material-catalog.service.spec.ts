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

const mockFindPaginated = jest.fn();
const mockFindByReferenceId = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();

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
      const result = await service.list({ page: 1, pageSize: 10 });

      // Assert
      expect(result).toEqual(paginated);
    });
  });

  describe('create', () => {
    it('debe crear el ítem con el createdBy del usuario autenticado', async () => {
      // Arrange
      const dto = {
        categoryId: 1,
        name: 'Cerámica',
        unit: 'm2',
        qualityTier: MaterialQualityTier.STANDARD,
        defaultPrice: 45000,
      };
      const created = {
        id: 1,
        referenceId: 'item-1',
        countryId: null,
        isActive: true,
        createdBy: 'staff-ref-1',
        ...dto,
      };
      mockCreate.mockResolvedValue(created);

      // Act
      const result = await service.create(dto, 'staff-ref-1');

      // Assert
      expect(result).toEqual({
        referenceId: 'item-1',
        categoryId: 1,
        countryId: null,
        name: 'Cerámica',
        unit: 'm2',
        qualityTier: MaterialQualityTier.STANDARD,
        defaultPrice: 45000,
        isActive: true,
      });
      expect(mockCreate).toHaveBeenCalledWith({
        ...dto,
        createdBy: 'staff-ref-1',
      });
    });
  });

  describe('update', () => {
    it('debe actualizar el ítem cuando existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({ id: 1, referenceId: 'item-1' });
      mockUpdate.mockResolvedValue({
        id: 1,
        referenceId: 'item-1',
        categoryId: 1,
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
        'item-1',
        { isActive: false },
        'staff-ref-1',
      );

      // Assert
      expect(result).toMatchObject({ referenceId: 'item-1', isActive: false });
      expect(result).not.toHaveProperty('id');
      expect(result).not.toHaveProperty('lastChangedBy');
      expect(mockUpdate).toHaveBeenCalledWith(1, {
        isActive: false,
        lastChangedBy: 'staff-ref-1',
      });
    });

    it('debe lanzar NotFoundException cuando el ítem no existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.update('item-x', { isActive: false }, 'staff-ref-1'),
      ).rejects.toThrow(NotFoundException);
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });
});
