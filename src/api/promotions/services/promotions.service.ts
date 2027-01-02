import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import {
  Promotion,
  Prisma,
  ProfessionalStatus,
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
/** Tipos de usuario que entienden las reglas de promo (se derivan del perfil, no del JWT). */
export const USER_TYPE_CLIENT = 'CLIENT';
export const USER_TYPE_PROFESSIONAL = 'PROFESSIONAL';

@Injectable()
export class PromotionsService {
  private readonly logger = new Logger(PromotionsService.name);

  constructor(private readonly db: PromotionsDbService) {}

  /**
   * DEF-BE-041: el DTO expone `discountValue` (y flags/listas de alcance) que NO son columnas de
   * `Promotion`; antes el DTO se pasaba tal cual a Prisma y toda alta por API terminaba en 500
   * (argumento desconocido). Acá se traduce a las columnas reales: `discountValue` va a
   * `discountPercentage` o `discountAmount` según `type` (FREE_SERVICE no usa valor).
   *
   * DEF-BE-049: las reglas de alcance ya se persisten y se aplican en validate/apply:
   *  - `applicableCategories`: slugs de Category (se rechaza con 400 un slug inexistente).
   *  - `applicableServices`: referenceId (UUID) de Services.
   *  - `isFirstTimeOnly`: columna propia.
   *  - `isClientOnly` / `isProfessionalOnly`: se guardan en `allowedUserTypes` ('CLIENT' /
   *    'PROFESSIONAL'); ambos en true es contradictorio -> 400.
   */
  private async toPromotionData(
    dto: Partial<CreatePromotionRequestDTO>,
    type: PromotionType | undefined,
  ): Promise<Prisma.PromotionUncheckedUpdateInput> {
    const data: Prisma.PromotionUncheckedUpdateInput = {};
    if (dto.isClientOnly && dto.isProfessionalOnly) {
      throw new BadRequestException(t('promotions.CONTRADICTORY_USER_TYPE'));
    }
    if (
      dto.isClientOnly !== undefined ||
      dto.isProfessionalOnly !== undefined
    ) {
      data.allowedUserTypes = dto.isClientOnly
        ? [USER_TYPE_CLIENT]
        : dto.isProfessionalOnly
          ? [USER_TYPE_PROFESSIONAL]
          : [];
    }
    if (dto.isFirstTimeOnly !== undefined) {
      data.isFirstTimeOnly = dto.isFirstTimeOnly;
    }
    if (dto.applicableCategories !== undefined) {
      const slugs = [
        ...new Set(dto.applicableCategories.map((s) => s.trim().toLowerCase())),
      ].filter(Boolean);
      const existing = new Set(await this.db.findExistingCategorySlugs(slugs));
      const unknown = slugs.filter((s) => !existing.has(s));
      if (unknown.length > 0) {
        throw new BadRequestException({
          message: t('promotions.UNKNOWN_CATEGORY'),
          errorCode: 'PROMOTION_UNKNOWN_CATEGORY',
          details: { categories: unknown },
        });
      }
      data.applicableCategories = slugs;
    }
    if (dto.applicableServices !== undefined) {
      data.applicableServices = [...new Set(dto.applicableServices)];
    }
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
    createdById: number | null,
  ): Promise<PromotionDetailResponseDTO> {
    const existing = await this.db.findByCode(dto.code);
    if (existing)
      throw new BadRequestException(t('promotions.CODE_ALREADY_EXISTS'));

    const created = await this.db.create({
      ...((await this.toPromotionData(
        dto,
        dto.type,
      )) as Prisma.PromotionUncheckedCreateInput),
      // Un staff externo no es un `Users`: sin autor numérico (queda en la auditoría).
      createdById,
      status: PromotionStatus.ACTIVE,
    });
    return this.present(created);
  }

  /**
   * Agrega `isClientOnly` / `isProfessionalOnly` (derivados de `allowedUserTypes`) a la fila. Los
   * ids internos de usuarios (`specificUserIds`, `createdById`) y los usos no salen de la API: el
   * autor queda en `createdBy` (referenceId) y en la auditoría.
   */
  private present(promotion: Promotion): PromotionDetailResponseDTO {
    const types = promotion.allowedUserTypes ?? [];
    const fields: Record<string, unknown> = { ...promotion };
    delete fields.specificUserIds;
    delete fields.createdById;
    delete fields.usages;
    return {
      ...fields,
      applicableCategories: promotion.applicableCategories ?? [],
      applicableServices: promotion.applicableServices ?? [],
      isFirstTimeOnly: promotion.isFirstTimeOnly ?? false,
      isClientOnly: types.includes(USER_TYPE_CLIENT),
      isProfessionalOnly: types.includes(USER_TYPE_PROFESSIONAL),
    } as unknown as PromotionDetailResponseDTO;
  }

  async findAll(): Promise<PromotionDetailResponseDTO[]> {
    return (await this.db.findAll()).map((p) => this.present(p));
  }

  async findActive(): Promise<PromotionDetailResponseDTO[]> {
    return (await this.db.findActive()).map((p) => this.present(p));
  }

  async findOne(id: string): Promise<PromotionDetailResponseDTO> {
    const promotion = await this.db.findById(id);
    if (!promotion) throw new NotFoundException(t('promotions.NOT_FOUND'));
    return this.present(promotion);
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
    const updated = await this.db.update(
      id,
      await this.toPromotionData(dto, dto.type ?? current.type),
    );
    return this.present(updated);
  }

  async remove(id: string): Promise<PromotionDetailResponseDTO> {
    await this.findOne(id);
    return this.present(await this.db.deactivate(id));
  }

  async validatePromotion(
    code: string,
    userId: number,
    serviceAmount: number,
    serviceId?: string,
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

      // El servicio indicado tiene que ser del usuario: uno ajeno o inexistente responde igual.
      const service = serviceId
        ? await this.db.findServiceForPromotion(serviceId)
        : null;
      if (serviceId && (!service || service.userId !== userId)) {
        return {
          isValid: false,
          discountAmount: 0,
          message: t('promotions.SERVICE_NOT_APPLICABLE'),
        };
      }

      const scope = await this.checkScopeRules(promotion, userId, service);
      if (scope) return { isValid: false, discountAmount: 0, message: scope };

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
        promotion: this.present(promotion),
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
  }): Promise<PromotionApplyResponseDTO> {
    const { promotionCode, serviceId, serviceAmount, userId } = dto;
    const validation = await this.validatePromotion(
      promotionCode,
      userId,
      serviceAmount,
      serviceId,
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

  /**
   * DEF-BE-049: reglas de alcance. Devuelve el mensaje de rechazo o null si pasa. Interpretación
   * MÁS RESTRICTIVA ante la ambigüedad (documentada en CP-PAY.md):
   *  - CLIENT = usuario SIN perfil de profesional (en cualquier estado); PROFESSIONAL = perfil
   *    APPROVED (uno PENDING/REJECTED/SUSPENDED no es ni cliente ni profesional para estas promos).
   *  - isFirstTimeOnly: ningún pago previo PAID/COMPLETED/REFUNDED/PARTIAL_REFUNDED ni uso previo
   *    de cualquier promoción.
   *  - categorías y servicios: si la promo los define, hace falta `serviceId` de un servicio real; y
   *    deben cumplirse AMBAS listas si las dos están definidas. Categoría = coincidencia exacta de
   *    slug (no hereda subcategorías).
   *  - `specificUserIds` y los tipos de usuario no reconocidos siguen excluyendo.
   */
  private async checkScopeRules(
    promotion: Promotion,
    userId: number,
    service: {
      referenceId: string;
      category: { slug: string };
    } | null,
  ): Promise<string | null> {
    const types = promotion.allowedUserTypes ?? [];
    const specificIds = promotion.specificUserIds ?? [];
    const categories = promotion.applicableCategories ?? [];
    const services = promotion.applicableServices ?? [];

    if (specificIds.length > 0 && !specificIds.includes(userId)) {
      return t('promotions.NOT_AVAILABLE_FOR_USER_TYPE');
    }

    if (types.length > 0 || promotion.isFirstTimeOnly) {
      const ctx = await this.db.getUserPromotionContext(userId);
      if (types.length > 0) {
        const mine: string[] = [];
        if (ctx.professionalStatus === null) mine.push(USER_TYPE_CLIENT);
        if (ctx.professionalStatus === ProfessionalStatus.APPROVED) {
          mine.push(USER_TYPE_PROFESSIONAL);
        }
        if (!types.some((x) => mine.includes(x))) {
          return t('promotions.NOT_AVAILABLE_FOR_USER_TYPE');
        }
      }
      if (promotion.isFirstTimeOnly && ctx.hasPriorPurchase) {
        return t('promotions.FIRST_TIME_ONLY');
      }
    }

    if (categories.length > 0 || services.length > 0) {
      if (!service) return t('promotions.SERVICE_REQUIRED');
      if (
        categories.length > 0 &&
        !categories.includes(service.category.slug)
      ) {
        return t('promotions.CATEGORY_NOT_APPLICABLE');
      }
      if (services.length > 0 && !services.includes(service.referenceId)) {
        return t('promotions.SERVICE_NOT_APPLICABLE');
      }
    }
    return null;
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
