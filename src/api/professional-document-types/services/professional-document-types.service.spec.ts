import { ConflictException, NotFoundException } from '@nestjs/common';
import { DocumentCategory, Prisma } from '@prisma/client';
import { Test, TestingModule } from '@nestjs/testing';
import { ProfessionalDocumentTypesDbService } from '@modules/professional-document-types-db/services/professional-document-types-db.service';
import { ProfessionalDocumentTypesService } from './professional-document-types.service';

const mockFindFiltered = jest.fn();
const mockFindByReferenceId = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockFindCategoryIdByReferenceId = jest.fn();

const TYPE_REF = '4d5e6f7a-8b9c-4d0e-9f1a-2b3c4d5e6f7a';
const CATEGORY_REF = '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b';

const documentType = {
  id: 7,
  referenceId: TYPE_REF,
  code: 'BG_CHECK',
  name: 'Antecedentes',
  description: null,
  category: DocumentCategory.BACKGROUND_CHECK,
  countryId: null,
  professionalCategoryId: 3,
  professionalCategory: { referenceId: CATEGORY_REF },
  isRequired: true,
  validityDays: 365,
  requiresStaffReview: true,
  isVisibleToClient: false,
  sortOrder: 0,
  isActive: true,
  createdBy: 'staff-ref',
};

describe('ProfessionalDocumentTypesService', () => {
  let service: ProfessionalDocumentTypesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProfessionalDocumentTypesService,
        {
          provide: ProfessionalDocumentTypesDbService,
          useValue: {
            findFiltered: mockFindFiltered,
            findByReferenceId: mockFindByReferenceId,
            create: mockCreate,
            update: mockUpdate,
            findCategoryIdByReferenceId: mockFindCategoryIdByReferenceId,
          },
        },
      ],
    }).compile();

    service = module.get<ProfessionalDocumentTypesService>(
      ProfessionalDocumentTypesService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('list', () => {
    it('debe envolver en { data } los tipos con el referenceId de su categoría y sin ids internos', async () => {
      // Arrange
      mockFindFiltered.mockResolvedValue([documentType]);

      // Act
      const result = await service.list({});

      // Assert
      expect(result).toEqual({
        data: [
          {
            referenceId: TYPE_REF,
            code: 'BG_CHECK',
            name: 'Antecedentes',
            description: null,
            category: DocumentCategory.BACKGROUND_CHECK,
            countryId: null,
            professionalCategoryReferenceId: CATEGORY_REF,
            isRequired: true,
            validityDays: 365,
            requiresStaffReview: true,
            isVisibleToClient: false,
            sortOrder: 0,
            isActive: true,
          },
        ],
      });
    });

    it('debe filtrar por el referenceId de la categoría profesional', async () => {
      // Arrange
      mockFindFiltered.mockResolvedValue([]);

      // Act
      await service.list({ professionalCategoryReferenceId: CATEGORY_REF });

      // Assert
      expect(mockFindFiltered).toHaveBeenCalledWith({
        countryId: undefined,
        professionalCategoryReferenceId: CATEGORY_REF,
        category: undefined,
      });
    });
  });

  describe('create', () => {
    it('debe crear el tipo con el id interno de la categoría resuelto por referenceId', async () => {
      // Arrange
      mockFindCategoryIdByReferenceId.mockResolvedValue(3);
      mockCreate.mockResolvedValue(documentType);
      const dto = {
        code: 'BG_CHECK',
        name: 'Antecedentes',
        category: DocumentCategory.BACKGROUND_CHECK,
        professionalCategoryReferenceId: CATEGORY_REF,
      };

      // Act
      const result = await service.create(dto, 'staff-ref');

      // Assert
      expect(mockFindCategoryIdByReferenceId).toHaveBeenCalledWith(
        CATEGORY_REF,
      );
      expect(mockCreate).toHaveBeenCalledWith({
        code: 'BG_CHECK',
        name: 'Antecedentes',
        category: DocumentCategory.BACKGROUND_CHECK,
        professionalCategoryId: 3,
        createdBy: 'staff-ref',
      });
      expect(result.professionalCategoryReferenceId).toBe(CATEGORY_REF);
      expect(result).not.toHaveProperty('id');
      expect(result).not.toHaveProperty('professionalCategoryId');
    });

    it('debe lanzar NotFoundException si la categoría profesional no existe', async () => {
      // Arrange
      mockFindCategoryIdByReferenceId.mockResolvedValue(null);
      const dto = {
        code: 'BG_CHECK',
        name: 'Antecedentes',
        category: DocumentCategory.BACKGROUND_CHECK,
        professionalCategoryReferenceId: CATEGORY_REF,
      };

      // Act & Assert
      await expect(service.create(dto, 'staff-ref')).rejects.toThrow(
        NotFoundException,
      );
      expect(mockCreate).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('debe lanzar NotFoundException si el tipo no existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.update(TYPE_REF, { isActive: false }, 'staff-ref'),
      ).rejects.toThrow(NotFoundException);
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('debe actualizar por el id interno resuelto desde el referenceId', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(documentType);
      mockUpdate.mockResolvedValue({ ...documentType, isActive: false });

      // Act
      const result = await service.update(
        TYPE_REF,
        { isActive: false },
        'staff-ref',
      );

      // Assert
      expect(mockFindCategoryIdByReferenceId).not.toHaveBeenCalled();
      expect(mockUpdate).toHaveBeenCalledWith(7, {
        isActive: false,
        lastChangedBy: 'staff-ref',
      });
      expect(result).toMatchObject({ referenceId: TYPE_REF, isActive: false });
      expect(result).not.toHaveProperty('id');
    });

    it('debe desasociar la categoría cuando llega professionalCategoryReferenceId en null', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(documentType);
      mockUpdate.mockResolvedValue({
        ...documentType,
        professionalCategoryId: null,
        professionalCategory: null,
      });

      // Act
      const result = await service.update(
        TYPE_REF,
        { professionalCategoryReferenceId: null },
        'staff-ref',
      );

      // Assert
      expect(mockUpdate).toHaveBeenCalledWith(7, {
        professionalCategoryId: null,
        lastChangedBy: 'staff-ref',
      });
      expect(result.professionalCategoryReferenceId).toBeNull();
    });

    it('debe lanzar NotFoundException si la nueva categoría profesional no existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(documentType);
      mockFindCategoryIdByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.update(
          TYPE_REF,
          { professionalCategoryReferenceId: CATEGORY_REF },
          'staff-ref',
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });

  // DEF-BE-010: code duplicado => 409 (no 500)
  describe('código duplicado (P2002)', () => {
    const p2002 = () =>
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      });

    it('create lanza ConflictException ante P2002', async () => {
      mockCreate.mockRejectedValue(p2002());

      await expect(
        service.create({ code: 'X' } as never, 'admin'),
      ).rejects.toThrow(ConflictException);
    });

    it('update lanza ConflictException ante P2002', async () => {
      mockFindByReferenceId.mockResolvedValue({ id: 1 });
      mockUpdate.mockRejectedValue(p2002());

      await expect(
        service.update(TYPE_REF, { code: 'X' }, 'admin'),
      ).rejects.toThrow(ConflictException);
    });

    it('propaga cualquier otro error sin convertirlo', async () => {
      const boom = new Error('db caída');
      mockCreate.mockRejectedValue(boom);

      await expect(service.create({} as never, 'admin')).rejects.toBe(boom);
    });
  });
});
