import { Test, TestingModule } from '@nestjs/testing';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { ProfessionalDocumentTypesDbService } from './professional-document-types-db.service';

const mockFindMany = jest.fn();
const mockFindUnique = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockCategoryFindUnique = jest.fn();

const mockPrisma = {
  extended: {
    professionalDocumentTypes: {
      findMany: mockFindMany,
      findUnique: mockFindUnique,
      create: mockCreate,
      update: mockUpdate,
    },
    category: {
      findUnique: mockCategoryFindUnique,
    },
  },
};

const CATEGORY_INCLUDE = {
  professionalCategory: { select: { referenceId: true } },
};
const CATEGORY_REF = '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b';
const TYPE_REF = '4d5e6f7a-8b9c-4d0e-9f1a-2b3c4d5e6f7a';

describe('ProfessionalDocumentTypesDbService', () => {
  let service: ProfessionalDocumentTypesDbService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProfessionalDocumentTypesDbService,
        { provide: PrismaDatasource, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ProfessionalDocumentTypesDbService>(
      ProfessionalDocumentTypesDbService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('findApplicableForCategory', () => {
    it('debe filtrar por categoría del profesional y catálogo global (countryId null)', async () => {
      // Arrange
      mockFindMany.mockResolvedValue([]);

      // Act
      await service.findApplicableForCategory(3);

      // Assert
      expect(mockFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: CATEGORY_INCLUDE,
          where: {
            isActive: true,
            countryId: null,
            OR: [
              { professionalCategoryId: null },
              { professionalCategoryId: 3 },
            ],
          },
        }),
      );
    });
  });

  describe('findFiltered', () => {
    it('debe aplicar solo los filtros efectivamente pasados', async () => {
      // Arrange
      mockFindMany.mockResolvedValue([]);

      // Act
      await service.findFiltered({ category: 'BACKGROUND_CHECK' });

      // Assert
      expect(mockFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: CATEGORY_INCLUDE,
          where: { isActive: true, category: 'BACKGROUND_CHECK' },
        }),
      );
    });

    it('debe filtrar por la relación de categoría profesional usando su referenceId', async () => {
      // Arrange
      mockFindMany.mockResolvedValue([]);

      // Act
      await service.findFiltered({
        professionalCategoryReferenceId: CATEGORY_REF,
      });

      // Assert
      expect(mockFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            isActive: true,
            professionalCategory: { referenceId: CATEGORY_REF },
          },
        }),
      );
    });
  });

  describe('findByReferenceId', () => {
    it('debe buscar por referenceId incluyendo el referenceId de la categoría', async () => {
      // Arrange
      mockFindUnique.mockResolvedValue(null);

      // Act
      await service.findByReferenceId(TYPE_REF);

      // Assert
      expect(mockFindUnique).toHaveBeenCalledWith({
        where: { referenceId: TYPE_REF },
        include: CATEGORY_INCLUDE,
      });
    });
  });

  describe('findCategoryIdByReferenceId', () => {
    it('debe retornar el id interno de la categoría cuando existe', async () => {
      // Arrange
      mockCategoryFindUnique.mockResolvedValue({ id: 3 });

      // Act
      const result = await service.findCategoryIdByReferenceId(CATEGORY_REF);

      // Assert
      expect(result).toBe(3);
      expect(mockCategoryFindUnique).toHaveBeenCalledWith({
        where: { referenceId: CATEGORY_REF },
        select: { id: true },
      });
    });

    it('debe retornar null cuando la categoría no existe', async () => {
      // Arrange
      mockCategoryFindUnique.mockResolvedValue(null);

      // Act
      const result = await service.findCategoryIdByReferenceId(CATEGORY_REF);

      // Assert
      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('debe crear el tipo de documento con los datos recibidos', async () => {
      // Arrange
      const created = { id: 1, code: 'BG_CHECK' };
      mockCreate.mockResolvedValue(created);

      // Act
      const result = await service.create({
        code: 'BG_CHECK',
        name: 'Antecedentes',
        category: 'BACKGROUND_CHECK',
      });

      // Assert
      expect(result).toEqual(created);
      expect(mockCreate).toHaveBeenCalledWith({
        data: {
          code: 'BG_CHECK',
          name: 'Antecedentes',
          category: 'BACKGROUND_CHECK',
        },
        include: CATEGORY_INCLUDE,
      });
    });
  });

  describe('update', () => {
    it('debe actualizar por el id interno incluyendo el referenceId de la categoría', async () => {
      // Arrange
      mockUpdate.mockResolvedValue({ id: 1, isActive: false });

      // Act
      await service.update(1, { isActive: false });

      // Assert
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { isActive: false },
        include: CATEGORY_INCLUDE,
      });
    });
  });
});
