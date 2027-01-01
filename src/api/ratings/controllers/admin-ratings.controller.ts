import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@auth/guards/permissions.guard';
import { Permissions } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { RatingsService } from '../services/ratings.service';
import { RatingDetailResponseDTO } from '../dtos/response';
import { FindAllRatingsDocs } from '../docs/ratings.docs';

@ApiTags('Ratings (staff)')
@Controller('admin/ratings')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class AdminRatingsController {
  constructor(private readonly ratingsService: RatingsService) {}

  // Único endpoint sin masking de identidad — ve TODO (trazabilidad legal/disputas), por eso
  // requiere un permiso de auditoría explícito, no solo estar logueado.
  @Get()
  @Permissions(PERMISSIONS.RATINGS.AUDIT_VIEW, PERMISSIONS.ADMIN.ALL)
  @FindAllRatingsDocs()
  async findAll(): Promise<RatingDetailResponseDTO[]> {
    return this.ratingsService.findAll();
  }
}
