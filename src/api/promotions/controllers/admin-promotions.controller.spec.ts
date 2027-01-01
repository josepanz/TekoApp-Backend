import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { PERMISSIONS_KEY } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { AdminPromotionsController } from '@api/promotions/controllers/admin-promotions.controller';
import { PromotionsService } from '@api/promotions/services/promotions.service';
import { CreatePromotionRequestDTO } from '@api/promotions/dtos/request/create-promotion.request.dto';
import { PromotionIdParamDTO } from '@api/promotions/dtos/request/promotion-id.param.dto';
import {
  PromotionDetailResponseDTO,
  PromotionStatsResponseDTO,
} from '@api/promotions/dtos/response';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';

// --- Mocks nivel módulo ---
const mockCreate = jest.fn();
const mockGetPromotionStats = jest.fn();
const mockUpdate = jest.fn();
const mockRemove = jest.fn();

const mockUser = {
  id: 1,
  email: 'admin@example.com',
  referenceId: 'ref-uuid',
  role: 'PROFESSIONAL',
  firstName: 'Admin',
  lastName: 'User',
  accessLevelId: 1,
  userStatus: 'ACTIVE',
  profileStatus: 'COMPLETE',
  permissions: [],
  roles: [],
} as unknown as IUserDataOnJwt & { role?: string };

describe('AdminPromotionsController', () => {
  let controller: AdminPromotionsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminPromotionsController],
      providers: [
        {
          provide: PromotionsService,
          useValue: {
            create: mockCreate,
            getPromotionStats: mockGetPromotionStats,
            update: mockUpdate,
            remove: mockRemove,
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<AdminPromotionsController>(
      AdminPromotionsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  // ==================== autorización (DEF-BE-040) ====================
  describe('permisos de escritura', () => {
    const required = (
      method: keyof AdminPromotionsController,
    ): string[] | undefined =>
      Reflect.getMetadata(
        PERMISSIONS_KEY,
        Object.getOwnPropertyDescriptor(
          AdminPromotionsController.prototype,
          method,
        )?.value as object,
      ) as string[] | undefined;

    it.each(['create', 'update', 'remove'] as const)(
      'DEF-BE-040: %s exige admin:all',
      (method) => {
        expect(required(method)).toEqual([PERMISSIONS.ADMIN.ALL]);
      },
    );

    it('DEF-BE-040: getStats exige admin:all o dashboard:read', () => {
      expect(required('getStats')).toEqual([
        PERMISSIONS.ADMIN.ALL,
        PERMISSIONS.DASHBOARD,
      ]);
    });
  });

  // ==================== create ====================
  describe('create', () => {
    it('debe crear una promoción y retornar su detalle', async () => {
      // Arrange
      const dto: CreatePromotionRequestDTO = {
        code: 'PROMO10',
        name: '10% off',
      } as unknown as CreatePromotionRequestDTO;
      const expected: PromotionDetailResponseDTO = {
        id: 'promo-1',
        code: 'PROMO10',
      } as unknown as PromotionDetailResponseDTO;
      mockCreate.mockResolvedValue(expected);

      // Act
      const result = await controller.create(dto, { user: mockUser });

      // Assert
      expect(mockCreate).toHaveBeenCalledWith(dto, mockUser.id);
      expect(result).toBe(expected);
    });
  });

  describe('create con staff del emisor externo', () => {
    it('no registra un id de usuario', async () => {
      const dto = { code: 'X' } as unknown as CreatePromotionRequestDTO;

      await controller.create(dto, {
        user: { ...mockUser, id: -1, staffId: 4 },
      });

      expect(mockCreate).toHaveBeenCalledWith(dto, null);
    });
  });

  // ==================== getStats ====================
  describe('getStats', () => {
    it('debe retornar las estadísticas globales de promociones', async () => {
      // Arrange
      const expected: PromotionStatsResponseDTO = {
        totalPromotions: 10,
        activePromotions: 5,
        totalUsage: 100,
        totalDiscount: 5000,
      };
      mockGetPromotionStats.mockResolvedValue(expected);

      // Act
      const result = await controller.getStats();

      // Assert
      expect(mockGetPromotionStats).toHaveBeenCalledTimes(1);
      expect(result).toBe(expected);
    });
  });

  // ==================== update ====================
  describe('update', () => {
    it('debe actualizar los datos de una promoción y retornar el detalle actualizado', async () => {
      // Arrange
      const param: PromotionIdParamDTO = {
        id: 'promo-1',
      };
      const dto: Partial<CreatePromotionRequestDTO> = {
        name: 'Nuevo nombre',
      };
      const expected: PromotionDetailResponseDTO = {
        id: 'promo-1',
        name: 'Nuevo nombre',
      } as unknown as PromotionDetailResponseDTO;
      mockUpdate.mockResolvedValue(expected);

      // Act
      const result = await controller.update(param, dto);

      // Assert
      expect(mockUpdate).toHaveBeenCalledWith(param.id, dto);
      expect(result).toBe(expected);
    });
  });

  // ==================== remove ====================
  describe('remove', () => {
    it('debe desactivar una promoción y retornar el detalle con estado inactivo', async () => {
      // Arrange
      const param: PromotionIdParamDTO = {
        id: 'promo-1',
      };
      const expected: PromotionDetailResponseDTO = {
        id: 'promo-1',
        status: 'INACTIVE',
      } as unknown as PromotionDetailResponseDTO;
      mockRemove.mockResolvedValue(expected);

      // Act
      const result = await controller.remove(param);

      // Assert
      expect(mockRemove).toHaveBeenCalledWith(param.id);
      expect(result).toBe(expected);
    });
  });
});
