import { Test, TestingModule } from '@nestjs/testing';
import { RequiresActiveConsentGuard } from '@api/legal-consents/guards/requires-active-consent.guard';
import { JwtAuthGuard } from '@auth/guards/jwt-auth.guard';
import { AdminRatingsController } from './admin-ratings.controller';
import { RatingsService } from '../services/ratings.service';

const mockFindAll = jest.fn();

describe('AdminRatingsController', () => {
  let controller: AdminRatingsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminRatingsController],
      providers: [
        {
          provide: RatingsService,
          useValue: {
            findAll: mockFindAll,
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(RequiresActiveConsentGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<AdminRatingsController>(AdminRatingsController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('debe retornar todas las calificaciones', async () => {
      // Arrange
      const expected = [{ id: 'uuid-1', rating: 4 }];
      mockFindAll.mockResolvedValue(expected);

      // Act
      const result = await controller.findAll();

      // Assert
      expect(result).toEqual(expected);
      expect(mockFindAll).toHaveBeenCalled();
    });
  });
});
