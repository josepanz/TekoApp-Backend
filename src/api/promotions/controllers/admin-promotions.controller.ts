import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@auth/guards/permissions.guard';
import { Permissions } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { toStaffActor } from '@modules/auth/staff/staff-principal';
import { PromotionsService } from '../services/promotions.service';
import { CreatePromotionRequestDTO } from '../dtos/request/create-promotion.request.dto';
import { PromotionIdParamDTO } from '../dtos/request/promotion-id.param.dto';
import {
  PromotionDetailResponseDTO,
  PromotionStatsResponseDTO,
} from '../dtos/response';
import {
  ApiCreatePromotion,
  ApiGetPromotionStats,
  ApiUpdatePromotion,
  ApiDeletePromotion,
} from '../docs/promotions.docs';

// DEF-BE-040: alta/edición/baja y estadísticas de promociones solo para staff. Antes bastaba un JWT
// válido: cualquier cliente podía crear una promo del 100%, editar o desactivar las vigentes.
@ApiTags('Promociones (staff)')
@Controller('admin/promotions')
export class AdminPromotionsController {
  constructor(private readonly promotionsService: PromotionsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.ADMIN.ALL)
  @ApiCreatePromotion()
  create(
    @Body() createPromotionDto: CreatePromotionRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<PromotionDetailResponseDTO> {
    return this.promotionsService.create(
      createPromotionDto,
      toStaffActor(req.user).userId ?? null,
    );
  }

  @Get('stats')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.ADMIN.ALL, PERMISSIONS.DASHBOARD)
  @ApiGetPromotionStats()
  getStats(): Promise<PromotionStatsResponseDTO> {
    return this.promotionsService.getPromotionStats();
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.ADMIN.ALL)
  @ApiUpdatePromotion()
  update(
    @Param() param: PromotionIdParamDTO,
    @Body() updatePromotionDto: Partial<CreatePromotionRequestDTO>,
  ): Promise<PromotionDetailResponseDTO> {
    return this.promotionsService.update(param.id, updatePromotionDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.ADMIN.ALL)
  @ApiDeletePromotion()
  remove(
    @Param() param: PromotionIdParamDTO,
  ): Promise<PromotionDetailResponseDTO> {
    return this.promotionsService.remove(param.id);
  }
}
