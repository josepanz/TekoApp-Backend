import { getClientIp } from '@common/helpers/client-ip.helper';
import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { Permissions } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import {
  ProfessionalsService,
  RequestMeta,
  StatusChangeActor,
} from '../services/professionals.service';
import {
  ProfessionalIdParamDTO,
  ProfessionalReferenceIdParamDTO,
  GetProfessionalsListQueryDTO,
  GetNearbyProfessionalsQueryDTO,
  SearchBySkillsQueryDTO,
  GetTopRatedQueryDTO,
  GetProfessionalServicesQueryDTO,
  GetProfessionalReviewsQueryDTO,
  CreateProfessionalRequestDTO,
  UpdateProfessionalRequestDTO,
  UpdateAvailabilityRequestDTO,
  UpdateProfessionalLocationRequestDTO,
  VerifyProfessionalRequestDTO,
  SuspendProfessionalRequestDTO,
  ReactivateProfessionalRequestDTO,
  GetProfessionalStatusHistoryQueryDTO,
} from '../dtos/request';
import {
  ProfessionalDetailResponseDTO,
  ProfessionalsListResponseDTO,
  ProfessionalServicesListResponseDTO,
  ProfessionalReviewsListResponseDTO,
  ProfessionalStatsResponseDTO,
  ProfessionalStatusHistoryResponseDTO,
} from '../dtos/response';

type AuditedRequest = {
  user: IUserDataOnJwt;
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
};

const auditActor = (req: AuditedRequest): StatusChangeActor => ({
  id: req.user.id,
  referenceId: req.user.referenceId,
});

const requestMeta = (req: AuditedRequest): RequestMeta => {
  const userAgent = req.headers?.['user-agent'];
  return {
    ip: getClientIp(req),
    userAgent: Array.isArray(userAgent) ? userAgent[0] : userAgent,
  };
};

@ApiTags('Professionals')
@Controller('professionals')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class ProfessionalsController {
  constructor(private readonly professionalsService: ProfessionalsService) {}

  @Post()
  @ApiOperation({ summary: 'Registrar un nuevo profesional' })
  @ApiResponse({ status: 201, type: ProfessionalDetailResponseDTO })
  async registerProfessional(
    @Body() dto: CreateProfessionalRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.registerProfessional(dto, req.user.id);
  }

  @Get()
  @ApiOperation({ summary: 'Obtener lista de profesionales con filtros' })
  @ApiResponse({ status: 200, type: ProfessionalsListResponseDTO })
  async getProfessionals(
    @Query() query: GetProfessionalsListQueryDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalsListResponseDTO> {
    return this.professionalsService.getProfessionals(query, req.user);
  }

  @Get('nearby')
  @ApiOperation({ summary: 'Obtener profesionales cercanos por ubicación' })
  @ApiResponse({ status: 200, type: [ProfessionalDetailResponseDTO] })
  async getNearbyProfessionals(
    @Query() query: GetNearbyProfessionalsQueryDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalDetailResponseDTO[]> {
    return this.professionalsService.getNearbyProfessionals(query, req.user);
  }

  @Get('search/skills')
  @ApiOperation({ summary: 'Buscar profesionales por habilidades' })
  @ApiResponse({ status: 200, type: ProfessionalsListResponseDTO })
  async searchBySkills(
    @Query() query: SearchBySkillsQueryDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalsListResponseDTO> {
    return this.professionalsService.searchBySkills(query, req.user);
  }

  @Get('top-rated')
  @ApiOperation({ summary: 'Obtener profesionales mejor calificados' })
  @ApiResponse({ status: 200, type: [ProfessionalDetailResponseDTO] })
  async getTopRatedProfessionals(
    @Query() query: GetTopRatedQueryDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalDetailResponseDTO[]> {
    return this.professionalsService.getTopRatedProfessionals(query, req.user);
  }

  @Get('me')
  @ApiOperation({
    summary: 'Obtener el perfil profesional propio del usuario autenticado',
  })
  @ApiResponse({ status: 200, type: ProfessionalDetailResponseDTO })
  @ApiResponse({
    status: 404,
    description: 'El usuario autenticado no tiene perfil profesional',
  })
  async getMyProfessionalProfile(
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.getMyProfessionalProfile(req.user.id);
  }

  @Get('reference/:referenceId')
  @ApiOperation({ summary: 'Obtener un profesional por su referenceId' })
  @ApiResponse({ status: 200, type: ProfessionalDetailResponseDTO })
  @ApiResponse({ status: 404, description: 'Profesional no encontrado' })
  async getProfessionalByReference(
    @Param() param: ProfessionalReferenceIdParamDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.getProfessionalByReference(
      param.referenceId,
      req.user,
    );
  }

  @Put('reference/:referenceId')
  @ApiOperation({ summary: 'Actualizar perfil de profesional por referenceId' })
  @ApiResponse({ status: 200, type: ProfessionalDetailResponseDTO })
  async updateProfessionalByReference(
    @Param() param: ProfessionalReferenceIdParamDTO,
    @Body() dto: UpdateProfessionalRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.updateProfessionalByReference(
      param.referenceId,
      dto,
      req.user.id,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener un profesional por ID' })
  @ApiResponse({ status: 200, type: ProfessionalDetailResponseDTO })
  @ApiResponse({ status: 404, description: 'Profesional no encontrado' })
  async getProfessionalById(
    @Param() param: ProfessionalIdParamDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.getProfessionalById(param.id, req.user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Actualizar perfil de profesional' })
  @ApiResponse({ status: 200, type: ProfessionalDetailResponseDTO })
  async updateProfessional(
    @Param() param: ProfessionalIdParamDTO,
    @Body() dto: UpdateProfessionalRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.updateProfessional(
      param.id,
      dto,
      req.user.id,
    );
  }

  @Post(':id/availability')
  @ApiOperation({ summary: 'Actualizar disponibilidad del profesional' })
  @ApiResponse({ status: 200, type: ProfessionalDetailResponseDTO })
  async updateAvailability(
    @Param() param: ProfessionalIdParamDTO,
    @Body() dto: UpdateAvailabilityRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.updateAvailability(
      param.id,
      dto.isAvailable,
      req.user.id,
    );
  }

  @Post(':id/location')
  @ApiOperation({ summary: 'Actualizar ubicación del profesional' })
  @ApiResponse({ status: 200, type: ProfessionalDetailResponseDTO })
  async updateLocation(
    @Param() param: ProfessionalIdParamDTO,
    @Body() dto: UpdateProfessionalLocationRequestDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.updateLocation(param.id, dto, req.user.id);
  }

  @Get(':id/services')
  @ApiOperation({ summary: 'Obtener servicios del profesional' })
  @ApiResponse({ status: 200, type: ProfessionalServicesListResponseDTO })
  async getProfessionalServices(
    @Param() param: ProfessionalIdParamDTO,
    @Query() query: GetProfessionalServicesQueryDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalServicesListResponseDTO> {
    return this.professionalsService.getProfessionalServices(
      param.id,
      query,
      req.user,
    );
  }

  @Get(':id/reviews')
  @ApiOperation({ summary: 'Obtener reseñas del profesional' })
  @ApiResponse({ status: 200, type: ProfessionalReviewsListResponseDTO })
  async getProfessionalReviews(
    @Param() param: ProfessionalIdParamDTO,
    @Query() query: GetProfessionalReviewsQueryDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalReviewsListResponseDTO> {
    return this.professionalsService.getProfessionalReviews(
      param.id,
      query,
      req.user,
    );
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Obtener estadísticas del profesional' })
  @ApiResponse({ status: 200, type: ProfessionalStatsResponseDTO })
  async getProfessionalStats(
    @Param() param: ProfessionalIdParamDTO,
    @Request() req: { user: IUserDataOnJwt },
  ): Promise<ProfessionalStatsResponseDTO> {
    return this.professionalsService.getProfessionalStats(param.id, req.user);
  }

  @Get(':id/status-history')
  @Permissions(PERMISSIONS.PROFESSIONALS.VERIFY, PERMISSIONS.ADMIN.ALL)
  @ApiOperation({
    summary: 'Historial de cambios de estado del profesional (solo admin)',
    description:
      'Transiciones verify/reject/suspend/reactivate tomadas del audit-log, más recientes primero. page/pageSize (máx. 100).',
  })
  @ApiResponse({ status: 200, type: ProfessionalStatusHistoryResponseDTO })
  @ApiResponse({ status: 404, description: 'Profesional no encontrado' })
  async getStatusHistory(
    @Param() param: ProfessionalIdParamDTO,
    @Query() query: GetProfessionalStatusHistoryQueryDTO,
  ): Promise<ProfessionalStatusHistoryResponseDTO> {
    return this.professionalsService.getStatusHistory(param.id, query);
  }

  @Post(':id/verify')
  @Permissions(PERMISSIONS.PROFESSIONALS.VERIFY, PERMISSIONS.ADMIN.ALL)
  @ApiOperation({
    summary: 'Verificar o rechazar al profesional (solo admin)',
    description:
      'PENDING/REJECTED -> APPROVED (isVerified=true, nota opcional) o REJECTED (isVerified=false, nota obligatoria).',
  })
  @ApiResponse({ status: 200, type: ProfessionalDetailResponseDTO })
  async verifyProfessional(
    @Param() param: ProfessionalIdParamDTO,
    @Body() dto: VerifyProfessionalRequestDTO,
    @Request() req: AuditedRequest,
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.verifyProfessional(
      param.id,
      dto,
      auditActor(req),
      requestMeta(req),
    );
  }

  @Post(':id/suspend')
  @Permissions(PERMISSIONS.PROFESSIONALS.VERIFY, PERMISSIONS.ADMIN.ALL)
  @ApiOperation({ summary: 'Suspender profesional (solo admin)' })
  @ApiResponse({ status: 200, type: ProfessionalDetailResponseDTO })
  async suspendProfessional(
    @Param() param: ProfessionalIdParamDTO,
    @Body() dto: SuspendProfessionalRequestDTO,
    @Request() req: AuditedRequest,
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.suspendProfessional(
      param.id,
      dto.reason,
      auditActor(req),
      requestMeta(req),
    );
  }

  @Post(':id/reactivate')
  @Permissions(PERMISSIONS.PROFESSIONALS.VERIFY, PERMISSIONS.ADMIN.ALL)
  @ApiOperation({
    summary: 'Reactivar un profesional suspendido (solo admin)',
    description:
      'SUSPENDED -> APPROVED; cualquier otro estado responde 409. El motivo es obligatorio.',
  })
  @ApiResponse({ status: 201, type: ProfessionalDetailResponseDTO })
  @ApiResponse({ status: 409, description: 'El profesional no está SUSPENDED' })
  async reactivateProfessional(
    @Param() param: ProfessionalIdParamDTO,
    @Body() dto: ReactivateProfessionalRequestDTO,
    @Request() req: AuditedRequest,
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.reactivateProfessional(
      param.id,
      dto.reason,
      auditActor(req),
      requestMeta(req),
    );
  }
}
