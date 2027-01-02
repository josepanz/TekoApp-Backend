import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { LanguagesDbService } from '@modules/languages-db/services/languages-db.service';
import { LanguagesService } from './languages.service';

const mockFindAllActive = jest.fn();
const mockFindByCode = jest.fn();

const spanish = { id: 1, code: 'es', name: 'Español', isActive: true };

describe('LanguagesService', () => {
  let service: LanguagesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LanguagesService,
        {
          provide: LanguagesDbService,
          useValue: {
            findAllActive: mockFindAllActive,
            findByCode: mockFindByCode,
          },
        },
      ],
    }).compile();

    service = module.get<LanguagesService>(LanguagesService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('debe retornar los idiomas activos', async () => {
      // Arrange
      mockFindAllActive.mockResolvedValue([spanish]);

      // Act
      const result = await service.findAll();

      // Assert
      expect(result).toEqual([spanish]);
    });
  });

  describe('findOne', () => {
    it('debe retornar el idioma cuando existe', async () => {
      // Arrange
      mockFindByCode.mockResolvedValue(spanish);

      // Act
      const result = await service.findOne('es');

      // Assert
      expect(result).toEqual(spanish);
      expect(mockFindByCode).toHaveBeenCalledWith('es');
    });

    it('debe lanzar NotFoundException cuando el idioma no existe', async () => {
      // Arrange
      mockFindByCode.mockResolvedValue(null);

      // Act & Assert
      await expect(service.findOne('xx')).rejects.toThrow(NotFoundException);
    });
  });
});
