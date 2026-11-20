import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import {
  Promotion,
  Prisma,
  PromotionStatus,
  PromotionType,
} from '@prisma/client';
import { PromotionsDbService } from '@modules/promotions-db/services/promotions-db.service';
import { CreatePromotionRequestDTO } from '../dtos/request/create-promotion.request.dto';
import { PromotionDetailResponseDTO } from '../dtos/response/promotion-detail.response.dto';
import { PromotionValidateResponseDTO } from '../dtos/response/promotion-validate.response.dto';
import { PromotionApplyResponseDTO } from '../dtos/response/promotion-apply.response.dto';
import { PromotionStatsResponseDTO } from '../dtos/response/promotion-stats.response.dto';

import { t } from '@common/i18n/i18n.helper';
@Injectable()
export class PromotionsService {
  private readonly logger = new Logger(PromotionsService.name);

  constructor(private readonly db: PromotionsDbService) {}

  /**
   * DEF-BE-041: el DTO expone `discountValue` (y flags/listas de alcance) que NO son columnas de
   * `Promotion`; antes el DTO se pasaba tal cual a Prisma y toda alta por API terminaba en 500
   * (argumento desconocido). Acá se traduce a las columnas reales: `discountValue` va a
   * `discountPercentage` o `discountAmount` según `type` (FREE_SERVICE no usa valor). Las
   * restricciones de alcance del DTO (`applicableCategories`, `applicableServices`,
   * `isFirstTimeOnly`, `isProfessionalOnly`, `isClientOnly`) todavía no tienen columna: se
   * descartan (ver DEF-BE-049, abierto).
   */
  private toPromotionData(
    dto: Partial<CreatePromotionRequestDTO>,
    type: PromotionType | undefined,
  ): Prisma.PromotionUncheckedUpdateInput {
    const data: Prisma.PromotionUncheckedUpdateInput = {};
    if (dto.code !== undefined) data.code = dto.code;
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.type !== undefined) data.type = dto.type;
    if (dto.minimumAmount !== undefined) data.minimumAmount = dto.minimumAmount;
    if (dto.maximumDiscount !== undefined) {
      data.maximumDiscount = dto.maximumDiscount;
    }
    if (dto.maxUsage !== undefined) data.maxUsage = dto.maxUsage;
    if (dto.maxUsagePerUser !== undefined) {
      data.maxUsagePerUser = dto.maxUsagePerUser;
    }
    if (dto.validFrom !== undefined) data.validFrom = new Date(dto.validFrom);
    if (dto.validUntil !== undefined) {
      data.validUntil = new Date(dto.validUntil);
    }
    if (dto.discountValue !== undefined) {
      if (type === PromotionType.PERCENTAGE) {
        if (dto.discountValue > 100) {
          throw new BadRequestException(t('promotions.INVALID_DISCOUNT_VALUE'));
        }
        data.discountPercentage = dto.discountValue;
      } else if (type === PromotionType.FIXED_AMOUNT) {
        data.discountAmount = dto.discountValue;
      }
    }
    return data;
  }

  async create(
    dto: CreatePromotionRequestDTO,
    createdById: number,
  ): Promise<PromotionDetailResponseDTO> {
    const existing = await this.db.findByCode(dto.code);
    if (existing)
      throw new BadRequestException(t('promotions.CODE_ALREADY_EXISTS'));

    return this.db.create({
      ...(this.toPromotionData(
        dto,
        dto.type,
      ) as Prisma.PromotionUncheckedCreateInput),
      createdById,
      status: PromotionStatus.ACTIVE,
    }) as unknown as Promise<PromotionDetailResponseDTO>;
  }

  async findAll(): Promise<PromotionDetailResponseDTO[]> {
    return this.db.findAll() as unknown as Promise<
      PromotionDetailResponseDTO[]
    >;
  }

  async findActive(): Promise<PromotionDetailResponseDTO[]> {
    return this.db.findActive() as unknown as Promise<
      PromotionDetailResponseDTO[]
    >;
  }

  async findOne(id: string): Promise<PromotionDetailResponseDTO> {
    const promotion = await this.db.findById(id);
    if (!promotion) throw new NotFoundException(t('promotions.NOT_FOUND'));
    return promotion as unknown as PromotionDetailResponseDTO;
  }

  async findByCode(code: string): Promise<Promotion> {
    const promotion = await this.db.findByCode(code);
    if (!promotion) throw new NotFoundException(t('promotions.INVALID_CODE'));
    return promotion;
  }

  async update(
    id: string,
    dto: Partial<CreatePromotionRequestDTO>,
  ): Promise<PromotionDetailResponseDTO> {
    const current = await this.findOne(id);
    return this.db.update(
      id,
      this.toPromotionData(dto, dto.type ?? current.type),
    ) as unknown as PromotionDetailResponseDTO;
  }

  async remove(id: string): Promise<PromotionDetailResponseDTO> {
    await this.findOne(id);
    return this.db.deactivate(id) as unknown as PromotionDetailResponseDTO;
  }

  async validatePromotion(
    code: string,
    userId: number,
    userType: string,
    serviceAmount: number,
  ): Promise<PromotionValidateResponseDTO> {
    try {
      const promotion = await this.findByCode(code);
      const now = new Date();

      if (
        promotion.status !== PromotionStatus.ACTIVE ||
        promotion.validFrom > now ||
        promotion.validUntil < now ||
        (promotion.maxUsage !== -1 &&
          promotion.currentUsage >= promotion.maxUsage)
      ) {
        return {
          isValid: false,
          discountAmount: 0,
          message: t('promotions.NOT_ACTIVE_OR_EXPIRED'),
        };
      }

      if (
        (promotion.allowedUserTypes.length > 0 &&
          !promotion.allowedUserTypes.includes(userType)) ||
        (promotion.specificUserIds.length > 0 &&
          !promotion.specificUserIds.includes(userId))
      ) {
        return {
          isValid: false,
          discountAmount: 0,
          message: t('promotions.NOT_AVAILABLE_FOR_USER_TYPE'),
        };
      }

      const usageCount = await this.db.countUsageByUser(promotion.id, userId);
      if (usageCount >= promotion.maxUsagePerUser) {
        return {
          isValid: false,
          discountAmount: 0,
          message: t('promotions.USER_MAX_USES_REACHED'),
        };
      }

      const minAmount = promotion.minimumAmount
        ? Number(promotion.minimumAmount)
        : 0;
      if (minAmount > 0 && serviceAmount < minAmount) {
        return {
          isValid: false,
          discountAmount: 0,
          message: `El monto mínimo para usar esta promoción es ${minAmount}`,
        };
      }

      const discountAmount = this.calculateDiscount(promotion, serviceAmount);
      return {
        isValid: true,
        promotion: promotion as unknown as PromotionDetailResponseDTO,
        discountAmount,
      };
    } catch {
      return {
        isValid: false,
        discountAmount: 0,
        message: t('promotions.INVALID_CODE'),
      };
    }
  }

  async applyPromotion(dto: {
    promotionCode: string;
    serviceId?: string;
    serviceAmount: number;
    userId: number;
    userType: string;
  }): Promise<PromotionApplyResponseDTO> {
    const { promotionCode, serviceId, serviceAmount, userId, userType } = dto;
    const validation = await this.validatePromotion(
      promotionCode,
      userId,
      userType,
      serviceAmount,
    );

    if (!validation.isValid || !validation.promotion) {
      return {
        success: false,
        discountAmount: 0,
        finalAmount: serviceAmount,
        message: validation.message,
      };
    }

    const { promotion, discountAmount } = validation;
    const finalAmount = serviceAmount - discountAmount;

    // El increment de currentUsage es condicional y atómico (ver applyTransaction) — la
    // validación de arriba pudo haber leído un currentUsage ya desactualizado si otra
    // aplicación concurrente acaba de agotar el cupo entre la lectura y este punto.
    const applied = await this.db.applyTransaction({
      promotionId: promotion.id,
      userId,
      serviceId,
      originalAmount: serviceAmount,
      discountAmount,
      finalAmount,
      maxUsagePerUser: promotion.maxUsagePerUser,
      metadata: serviceId ? { serviceId } : undefined,
    });

    if (!applied) {
      return {
        success: false,
        discountAmount: 0,
        finalAmount: serviceAmount,
        message: t('promotions.MAX_USES_REACHED'),
      };
    }

    this.logger.log(
      `Promoción ${promotion.code} aplicada. Descuento: ${discountAmount}`,
    );
    return {
      success: true,
      discountAmount,
      finalAmount,
      promotion,
      message: `Promoción aplicada. Descuento: ${discountAmount}`,
    };
  }

  async getPromotionStats(): Promise<PromotionStatsResponseDTO> {
    const now = new Date();
    const [totalPromotions, activePromotions, usageAgg] = await Promise.all([
      this.db.countPromotions(),
      this.db.countPromotions({
        status: PromotionStatus.ACTIVE,
        validFrom: { lte: now },
        validUntil: { gte: now },
      }),
      this.db.aggregateUsage(),
    ]);

    return {
      totalPromotions,
      activePromotions,
      totalUsage: usageAgg._count.id,
      totalDiscount: Number(usageAgg._sum.discountAmount ?? 0),
    };
  }

  private calculateDiscount(
    promotion: {
      type: PromotionType;
      discountPercentage: Prisma.Decimal | null;
      discountAmount: Prisma.Decimal | null;
      maximumDiscount: Prisma.Decimal | null;
    },
    amount: number,
  ): number {
    if (promotion.type === PromotionType.FIXED_AMOUNT) {
      return Math.min(Number(promotion.discountAmount ?? 0), amount);
    }
    if (promotion.type === PromotionType.FREE_SERVICE) {
      return amount;
    }
    const pct = Number(promotion.discountPercentage ?? 0);
    let discount = (amount * pct) / 100;
    if (promotion.maximumDiscount) {
      discount = Math.min(discount, Number(promotion.maximumDiscount));
    }
    return Math.round(discount * 100) / 100;
  }
}

export type { CreatePromotionRequestDTO };
