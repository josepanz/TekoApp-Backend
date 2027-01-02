import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { PromotionStatus, PromotionType } from '@prisma/client';
import { PromotionsService } from './promotions.service';
import { PromotionsDbService } from '@modules/promotions-db/services/promotions-db.service';

const mockFindByCode = jest.fn();
const mockCreate = jest.fn();
const mockFindAll = jest.fn();
const mockFindActive = jest.fn();
const mockFindById = jest.fn();
const mockUpdate = jest.fn();
const mockDeactivate = jest.fn();
const mockCountUsageByUser = jest.fn();
const mockApplyTransaction = jest.fn();
const mockCountPromotions = jest.fn();
const mockAggregateUsage = jest.fn();
const mockGetUserCtx = jest.fn();
const mockFindService = jest.fn();
const mockFindCategorySlugs = jest.fn();

const ahora = new Date();
const ayer = new Date(ahora.getTime() - 24 * 60 * 60 * 1000);
const manana = new Date(ahora.getTime() + 24 * 60 * 60 * 1000);

const promocionActiva = {
  id: 'promo-uuid-001',
  code: 'VERANO2025',
  name: 'Descuento de verano',
  description: '20% en todos los servicios',
  type: PromotionType.PERCENTAGE,
  status: PromotionStatus.ACTIVE,
  discountPercentage: 20,
  discountAmount: null,
  minimumAmount: 50000,
  maximumDiscount: 30000,
  maxUsage: 100,
  maxUsagePerUser: 1,
  currentUsage: 10,
  validFrom: ayer,
  validUntil: manana,
  allowedUserTypes: [],
  specificUserIds: [],
  applicableCategories: [] as string[],
  applicableServices: [] as string[],
  isFirstTimeOnly: false,
  createdById: 1,
  createdAt: ayer,
  lastChangedAt: null,
};

describe('PromotionsService', () => {
  let service: PromotionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PromotionsService,
        {
          provide: PromotionsDbService,
          useValue: {
            findByCode: mockFindByCode,
            create: mockCreate,
            findAll: mockFindAll,
            findActive: mockFindActive,
            findById: mockFindById,
            update: mockUpdate,
            deactivate: mockDeactivate,
            countUsageByUser: mockCountUsageByUser,
            applyTransaction: mockApplyTransaction,
            countPromotions: mockCountPromotions,
            aggregateUsage: mockAggregateUsage,
            getUserPromotionContext: mockGetUserCtx,
            findServiceForPromotion: mockFindService,
            findExistingCategorySlugs: mockFindCategorySlugs,
          },
        },
      ],
    }).compile();

    service = module.get<PromotionsService>(PromotionsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('debe crear la promoción cuando el código no existe', async () => {
      // Arrange
      const dto = {
        code: 'NUEVO2025',
        type: PromotionType.PERCENTAGE,
      } as never;
      mockFindByCode.mockResolvedValue(null);
      mockCreate.mockResolvedValue({ ...promocionActiva, code: 'NUEVO2025' });

      // Act
      const result = await service.create(dto, 1);

      // Assert
      expect(mockFindByCode).toHaveBeenCalledWith('NUEVO2025');
      expect(mockCreate).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('DEF-BE-041: traduce discountValue a discountPercentage y convierte las fechas, sin pasar campos que no son columnas', async () => {
      // Arrange
      mockFindByCode.mockResolvedValue(null);
      mockCreate.mockResolvedValue(promocionActiva);
      mockFindCategorySlugs.mockResolvedValue(['x']);
      const dto = {
        code: 'API10',
        name: 'Por API',
        type: PromotionType.PERCENTAGE,
        discountValue: 10,
        validFrom: '2026-01-01T00:00:00.000Z',
        validUntil: '2026-12-31T00:00:00.000Z',
        isClientOnly: true,
        applicableCategories: ['x'],
      } as never;

      // Act
      await service.create(dto, 1);

      // Assert
      const data = (mockCreate.mock.calls[0] as unknown[])[0] as Record<
        string,
        unknown
      >;
      expect(data.discountPercentage).toBe(10);
      expect(data.validFrom).toEqual(new Date('2026-01-01T00:00:00.000Z'));
      expect(data).not.toHaveProperty('discountValue');
      expect(data).not.toHaveProperty('isClientOnly');
      // DEF-BE-049: las reglas ahora se persisten (isClientOnly -> allowedUserTypes)
      expect(data.allowedUserTypes).toEqual(['CLIENT']);
      expect(data.applicableCategories).toEqual(['x']);
      expect(data).toMatchObject({ createdById: 1, status: 'ACTIVE' });
    });

    it('sin usuario autor (staff externo) guarda createdById en null', async () => {
      // Arrange
      mockFindByCode.mockResolvedValue(null);
      mockCreate.mockResolvedValue(promocionActiva);

      // Act
      await service.create(
        { code: 'STAFF', type: PromotionType.PERCENTAGE } as never,
        null,
      );

      // Assert
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ createdById: null }),
      );
    });

    it('DEF-BE-041: FIXED_AMOUNT guarda discountAmount y un porcentaje mayor a 100 se rechaza con 400', async () => {
      // Arrange
      mockFindByCode.mockResolvedValue(null);
      mockCreate.mockResolvedValue(promocionActiva);

      // Act
      await service.create(
        {
          code: 'FIJO',
          type: PromotionType.FIXED_AMOUNT,
          discountValue: 5000,
        } as never,
        1,
      );

      // Assert
      expect((mockCreate.mock.calls[0] as unknown[])[0]).toMatchObject({
        discountAmount: 5000,
      });
      await expect(
        service.create(
          {
            code: 'MAL',
            type: PromotionType.PERCENTAGE,
            discountValue: 150,
          } as never,
          1,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe lanzar BadRequestException cuando el código ya existe', async () => {
      // Arrange
      const dto = { code: 'VERANO2025' } as never;
      mockFindByCode.mockResolvedValue(promocionActiva);

      // Act & Assert
      await expect(service.create(dto, 1)).rejects.toThrow(BadRequestException);
      expect(mockCreate).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('debe retornar todas las promociones ordenadas por fecha de creación', async () => {
      // Arrange
      mockFindAll.mockResolvedValue([promocionActiva]);

      // Act
      const result = await service.findAll();

      // Assert
      expect(result).toBeDefined();
      expect(mockFindAll).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('debe retornar la promoción cuando existe', async () => {
      // Arrange
      const promConUsages = { ...promocionActiva, usages: [] };
      mockFindById.mockResolvedValue(promConUsages);

      // Act
      const resultado = await service.findOne(promocionActiva.id);

      // Assert
      expect(resultado).toMatchObject({
        id: promocionActiva.id,
        code: 'VERANO2025',
      });
      expect(mockFindById).toHaveBeenCalledWith(promocionActiva.id);
    });

    it('debe lanzar NotFoundException si la promoción no existe', async () => {
      // Arrange
      mockFindById.mockResolvedValue(null);

      // Act & Assert
      await expect(service.findOne('id-inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('debe desactivar la promoción cuando existe', async () => {
      // Arrange
      mockFindById.mockResolvedValue({ ...promocionActiva, usages: [] });
      mockDeactivate.mockResolvedValue({
        ...promocionActiva,
        status: PromotionStatus.INACTIVE,
      });

      // Act
      const result = await service.remove(promocionActiva.id);

      // Assert
      expect(mockDeactivate).toHaveBeenCalledWith(promocionActiva.id);
      expect(result).toBeDefined();
    });
  });

  describe('validatePromotion', () => {
    it('debe retornar isValid:true y discountAmount calculado para una promoción válida', async () => {
      // Arrange
      mockFindByCode.mockResolvedValue(promocionActiva);
      mockCountUsageByUser.mockResolvedValue(0);

      // Act
      const resultado = await service.validatePromotion(
        'VERANO2025',
        42,
        100000,
      );

      // Assert
      expect(resultado.isValid).toBe(true);
      // 20% de 100 000 = 20 000; cap maximumDiscount=30 000 → 20 000
      expect(resultado.discountAmount).toBe(20000);
    });

    it('debe retornar isValid:false si la promoción está INACTIVE', async () => {
      // Arrange
      mockFindByCode.mockResolvedValue({
        ...promocionActiva,
        status: PromotionStatus.INACTIVE,
      });

      // Act
      const resultado = await service.validatePromotion(
        'VERANO2025',
        42,
        100000,
      );

      // Assert
      expect(resultado.isValid).toBe(false);
      expect(resultado.discountAmount).toBe(0);
    });

    it('debe retornar isValid:false si el monto es menor al mínimo requerido', async () => {
      // Arrange
      mockFindByCode.mockResolvedValue(promocionActiva); // minimumAmount = 50 000
      mockCountUsageByUser.mockResolvedValue(0);

      // Act
      const resultado = await service.validatePromotion(
        'VERANO2025',
        42,
        10000,
      );

      // Assert
      expect(resultado.isValid).toBe(false);
      expect(resultado.discountAmount).toBe(0);
      expect(resultado.message).toContain('50000');
    });

    it('debe retornar isValid:false si el usuario ya usó la promoción el máximo de veces', async () => {
      // Arrange
      mockFindByCode.mockResolvedValue(promocionActiva); // maxUsagePerUser = 1
      mockCountUsageByUser.mockResolvedValue(1);

      // Act
      const resultado = await service.validatePromotion(
        'VERANO2025',
        42,
        100000,
      );

      // Assert
      expect(resultado.isValid).toBe(false);
      expect(resultado.discountAmount).toBe(0);
      expect(resultado.message).toContain('máximo');
    });
  });

  describe('DEF-BE-049 reglas de alcance', () => {
    const svc = {
      referenceId: 'svc-1',
      userId: 7,
      category: { slug: 'plomeria' },
    };
    const validate = (serviceId?: string) =>
      service.validatePromotion('VERANO2025', 7, 100000, serviceId);

    it('create: isClientOnly e isProfessionalOnly a la vez -> 400; una categoría inexistente -> 400 PROMOTION_UNKNOWN_CATEGORY', async () => {
      mockFindByCode.mockResolvedValue(null);
      await expect(
        service.create(
          {
            code: 'X',
            type: PromotionType.PERCENTAGE,
            isClientOnly: true,
            isProfessionalOnly: true,
          } as never,
          1,
        ),
      ).rejects.toThrow(BadRequestException);
      mockFindCategorySlugs.mockResolvedValue([]);
      await expect(
        service.create(
          {
            code: 'X',
            type: PromotionType.PERCENTAGE,
            applicableCategories: ['no-existe'],
          } as never,
          1,
        ),
      ).rejects.toMatchObject({
        response: { errorCode: 'PROMOTION_UNKNOWN_CATEGORY' },
      });
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('create: guarda isFirstTimeOnly, servicios y categorías normalizadas (slug en minúscula)', async () => {
      mockFindByCode.mockResolvedValue(null);
      mockCreate.mockResolvedValue(promocionActiva);
      mockFindCategorySlugs.mockResolvedValue(['plomeria']);
      await service.create(
        {
          code: 'Y',
          type: PromotionType.PERCENTAGE,
          isFirstTimeOnly: true,
          isProfessionalOnly: true,
          applicableServices: ['a', 'a', 'b'],
          applicableCategories: [' Plomeria '],
        } as never,
        1,
      );
      expect((mockCreate.mock.calls[0] as unknown[])[0]).toMatchObject({
        isFirstTimeOnly: true,
        allowedUserTypes: ['PROFESSIONAL'],
        applicableServices: ['a', 'b'],
        applicableCategories: ['plomeria'],
      });
    });

    it('validate: promo de categoría sin serviceId, con otra categoría o con otro servicio -> inválida; con la correcta -> válida', async () => {
      mockCountUsageByUser.mockResolvedValue(0);
      mockFindByCode.mockResolvedValue({
        ...promocionActiva,
        applicableCategories: ['plomeria'],
        applicableServices: ['svc-1'],
      });
      expect((await validate()).isValid).toBe(false);
      mockFindService.mockResolvedValueOnce({
        ...svc,
        category: { slug: 'electricidad' },
      });
      expect((await validate('svc-1')).isValid).toBe(false);
      mockFindService.mockResolvedValueOnce({ ...svc, referenceId: 'svc-2' });
      expect((await validate('svc-2')).isValid).toBe(false);
      mockFindService.mockResolvedValueOnce(svc);
      expect((await validate('svc-1')).isValid).toBe(true);
    });

    it('validate: isClientOnly rechaza a un profesional y acepta a un usuario sin perfil; isProfessionalOnly exige perfil APPROVED', async () => {
      mockCountUsageByUser.mockResolvedValue(0);
      mockFindByCode.mockResolvedValue({
        ...promocionActiva,
        allowedUserTypes: ['CLIENT'],
      });
      mockGetUserCtx.mockResolvedValueOnce({
        professionalStatus: 'APPROVED',
        hasPriorPurchase: false,
      });
      expect((await validate()).isValid).toBe(false);
      mockGetUserCtx.mockResolvedValueOnce({
        professionalStatus: null,
        hasPriorPurchase: false,
      });
      expect((await validate()).isValid).toBe(true);
      mockFindByCode.mockResolvedValue({
        ...promocionActiva,
        allowedUserTypes: ['PROFESSIONAL'],
      });
      mockGetUserCtx.mockResolvedValueOnce({
        professionalStatus: 'PENDING',
        hasPriorPurchase: false,
      });
      expect((await validate()).isValid).toBe(false);
      mockGetUserCtx.mockResolvedValueOnce({
        professionalStatus: 'APPROVED',
        hasPriorPurchase: false,
      });
      expect((await validate()).isValid).toBe(true);
    });

    it('validate: isFirstTimeOnly rechaza a quien ya compró o usó otra promo', async () => {
      mockCountUsageByUser.mockResolvedValue(0);
      mockFindByCode.mockResolvedValue({
        ...promocionActiva,
        isFirstTimeOnly: true,
      });
      mockGetUserCtx.mockResolvedValueOnce({
        professionalStatus: null,
        hasPriorPurchase: true,
      });
      expect((await validate()).isValid).toBe(false);
      mockGetUserCtx.mockResolvedValueOnce({
        professionalStatus: null,
        hasPriorPurchase: false,
      });
      expect((await validate()).isValid).toBe(true);
    });

    it('apply: una promo fuera de alcance no registra el uso', async () => {
      mockCountUsageByUser.mockResolvedValue(0);
      mockFindByCode.mockResolvedValue({
        ...promocionActiva,
        applicableCategories: ['plomeria'],
      });
      const r = await service.applyPromotion({
        promotionCode: 'VERANO2025',
        serviceAmount: 100000,
        userId: 7,
      });
      expect(r.success).toBe(false);
      expect(mockApplyTransaction).not.toHaveBeenCalled();
    });
  });

  describe('applyPromotion', () => {
    const dtoBase = {
      promotionCode: 'VERANO2025',
      serviceId: 'srv-uuid-001',
      serviceAmount: 100000,
      userId: 42,
    };

    beforeEach(() => {
      mockFindService.mockResolvedValue({
        referenceId: dtoBase.serviceId,
        userId: dtoBase.userId,
        category: { slug: 'plomeria' },
      });
    });

    it('debe rechazar sin aplicar cuando el servicio indicado es de otro usuario', async () => {
      // Arrange
      mockFindByCode.mockResolvedValue(promocionActiva);
      mockCountUsageByUser.mockResolvedValue(0);
      mockFindService.mockResolvedValue({
        referenceId: dtoBase.serviceId,
        userId: 99,
        category: { slug: 'plomeria' },
      });

      // Act
      const resultado = await service.applyPromotion(dtoBase);

      // Assert
      expect(resultado.success).toBe(false);
      expect(mockApplyTransaction).not.toHaveBeenCalled();
    });

    it('debe retornar success:true y aplicar el descuento cuando la promoción es válida', async () => {
      // Arrange
      mockFindByCode.mockResolvedValue(promocionActiva);
      mockCountUsageByUser.mockResolvedValue(0);
      mockApplyTransaction.mockResolvedValue(true);

      // Act
      const resultado = await service.applyPromotion(dtoBase);

      // Assert
      expect(resultado.success).toBe(true);
      expect(resultado.discountAmount).toBe(20000);
      expect(resultado.finalAmount).toBe(80000);
      expect(mockApplyTransaction).toHaveBeenCalledTimes(1);
    });

    it('debe retornar success:false cuando la validación de la promoción falla', async () => {
      // Arrange — código inexistente dispara NotFoundException → catch → isValid:false
      mockFindByCode.mockResolvedValue(null);

      // Act
      const resultado = await service.applyPromotion(dtoBase);

      // Assert
      expect(resultado.success).toBe(false);
      expect(resultado.discountAmount).toBe(0);
      expect(resultado.finalAmount).toBe(dtoBase.serviceAmount);
      expect(mockApplyTransaction).not.toHaveBeenCalled();
    });

    it('debe retornar success:false cuando el cupo se agota justo antes del increment atómico (carrera)', async () => {
      // Arrange — la validación previa pasó (leyó currentUsage desactualizado), pero el
      // increment atómico en la DB detecta que ya no hay cupo.
      mockFindByCode.mockResolvedValue(promocionActiva);
      mockCountUsageByUser.mockResolvedValue(0);
      mockApplyTransaction.mockResolvedValue(false);

      // Act
      const resultado = await service.applyPromotion(dtoBase);

      // Assert
      expect(resultado.success).toBe(false);
      expect(resultado.discountAmount).toBe(0);
      expect(resultado.finalAmount).toBe(dtoBase.serviceAmount);
      expect(resultado.message).toContain('límite');
    });
  });

  describe('getPromotionStats', () => {
    it('debe retornar totalPromotions, activePromotions, totalUsage y totalDiscount correctamente', async () => {
      // Arrange
      mockCountPromotions.mockResolvedValueOnce(25).mockResolvedValueOnce(8);
      mockAggregateUsage.mockResolvedValue({
        _count: { id: 342 },
        _sum: { discountAmount: 5750000 },
      });

      // Act
      const resultado = await service.getPromotionStats();

      // Assert
      expect(resultado).toEqual({
        totalPromotions: 25,
        activePromotions: 8,
        totalUsage: 342,
        totalDiscount: 5750000,
      });
    });

    it('debe retornar totalDiscount:0 cuando no hay usos registrados', async () => {
      // Arrange
      mockCountPromotions.mockResolvedValueOnce(5).mockResolvedValueOnce(2);
      mockAggregateUsage.mockResolvedValue({
        _count: { id: 0 },
        _sum: { discountAmount: null },
      });

      // Act
      const resultado = await service.getPromotionStats();

      // Assert
      expect(resultado.totalUsage).toBe(0);
      expect(resultado.totalDiscount).toBe(0);
    });
  });
});
