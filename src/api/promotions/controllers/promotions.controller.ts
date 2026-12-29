import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@auth/guards/jwt-auth.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { PromotionsService } from '../services/promotions.service';
import { ApplyPromotionRequestDTO } from '../dtos/request/apply-promotion.request.dto';
import { PromotionIdParamDTO } from '../dtos/request/promotion-id.param.dto';
import { ValidatePromotionRequestDTO } from '../dtos/request/validate-promotion.request.dto';
import {
  PromotionDetailResponseDTO,
  PromotionApplyResponseDTO,
  PromotionValidateResponseDTO,
} from '../dtos/response';
import {
  ApiGetPromotions,
  ApiGetActivePromotions,
  ApiGetPromotionById,
  ApiValidatePromotion,
  ApiApplyPromotion,
} from '../docs/promotions.docs';

@ApiTags('Promociones')
@Controller('promotions')
export class PromotionsController {
  constructor(private readonly promotionsService: PromotionsService) {}

  @Get()
  @ApiGetPromotions()
  findAll(): Promise<PromotionDetailResponseDTO[]> {
    return this.promotionsService.findAll();
  }

  @Get('active')
  @ApiGetActivePromotions()
  findActive(): Promise<PromotionDetailResponseDTO[]> {
    return this.promotionsService.findActive();
  }

  @Get(':id')
  @ApiGetPromotionById()
  findOne(
    @Param() param: PromotionIdParamDTO,
  ): Promise<PromotionDetailResponseDTO> {
    return this.promotionsService.findOne(param.id);
  }

  @Post('validate')
  @UseGuards(JwtAuthGuard)
  @ApiValidatePromotion()
  validatePromotion(
    @Body() dto: ValidatePromotionRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PromotionValidateResponseDTO> {
    return this.promotionsService.validatePromotion(
      dto.code,
      req.user.id,
      dto.serviceAmount,
      dto.serviceId,
    );
  }

  @Post('apply')
  @UseGuards(JwtAuthGuard)
  @ApiApplyPromotion()
  applyPromotion(
    @Body() applyPromotionDto: ApplyPromotionRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PromotionApplyResponseDTO> {
    return this.promotionsService.applyPromotion({
      ...applyPromotionDto,
      userId: req.user.id,
    });
  }
}
