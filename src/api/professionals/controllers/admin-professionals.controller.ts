import { getClientIp } from '@common/helpers/client-ip.helper';
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { Permissions } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { toStaffActor } from '@modules/auth/staff/staff-principal';
import {
  ProfessionalsService,
  RequestMeta,
  StatusChangeActor,
} from '../services/professionals.service';
import {
  ProfessionalReferenceIdParamDTO,
  VerifyProfessionalRequestDTO,
  SuspendProfessionalRequestDTO,
  ReactivateProfessionalRequestDTO,
  GetProfessionalStatusHistoryQueryDTO,
  AdminProfessionalsListQueryDTO,
} from '../dtos/request';
import {
  ProfessionalDetailResponseDTO,
  ProfessionalStatusHistoryResponseDTO,
  AdminProfessionalsListResponseDTO,
} from '../dtos/response';

type AuditedRequest = {
  user: IUserDataOnJwt;
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
};

const auditActor = (req: AuditedRequest): StatusChangeActor =>
  toStaffActor(req.user);

const requestMeta = (req: AuditedRequest): RequestMeta => {
  const userAgent = req.headers?.['user-agent'];
  return {
    ip: getClientIp(req),
    userAgent: Array.isArray(userAgent) ? userAgent[0] : userAgent,
  };
};

@ApiTags('Professionals (staff)')
@Controller('admin/professionals')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class AdminProfessionalsController {
  constructor(private readonly professionalsService: ProfessionalsService) {}

  @Get()
  @Permissions(PERMISSIONS.PROFESSIONALS.READ, PERMISSIONS.ADMIN.ALL)
  @ApiOperation({
    summary: 'Buscar y listar profesionales (staff, solo lectura)',
    description:
      'Incluye todos los estados e inactivos, más recientes primero. page/pageSize (máx. 100).',
  })
  @ApiResponse({ status: 200, type: AdminProfessionalsListResponseDTO })
  async findAll(
    @Query() query: AdminProfessionalsListQueryDTO,
  ): Promise<AdminProfessionalsListResponseDTO> {
    return this.professionalsService.listForAdmin(query);
  }

  @Get(':referenceId/status-history')
  @Permissions(PERMISSIONS.PROFESSIONALS.VERIFY, PERMISSIONS.ADMIN.ALL)
  @ApiOperation({
    summary: 'Historial de cambios de estado del profesional (solo admin)',
    description:
      'Transiciones verify/reject/suspend/reactivate tomadas del audit-log, más recientes primero. page/pageSize (máx. 100).',
  })
  @ApiResponse({ status: 200, type: ProfessionalStatusHistoryResponseDTO })
  @ApiResponse({ status: 404, description: 'Profesional no encontrado' })
  async getStatusHistory(
    @Param() param: ProfessionalReferenceIdParamDTO,
    @Query() query: GetProfessionalStatusHistoryQueryDTO,
  ): Promise<ProfessionalStatusHistoryResponseDTO> {
    return this.professionalsService.getStatusHistory(param.referenceId, query);
  }

  @Post(':referenceId/verify')
  @Permissions(PERMISSIONS.PROFESSIONALS.VERIFY, PERMISSIONS.ADMIN.ALL)
  @ApiOperation({
    summary: 'Verificar o rechazar al profesional (solo admin)',
    description:
      'PENDING/REJECTED -> APPROVED (isVerified=true, nota opcional) o REJECTED (isVerified=false, nota obligatoria).',
  })
  @ApiResponse({ status: 200, type: ProfessionalDetailResponseDTO })
  async verifyProfessional(
    @Param() param: ProfessionalReferenceIdParamDTO,
    @Body() dto: VerifyProfessionalRequestDTO,
    @Request() req: AuditedRequest,
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.verifyProfessional(
      param.referenceId,
      dto,
      auditActor(req),
      requestMeta(req),
    );
  }

  @Post(':referenceId/suspend')
  @Permissions(PERMISSIONS.PROFESSIONALS.VERIFY, PERMISSIONS.ADMIN.ALL)
  @ApiOperation({ summary: 'Suspender profesional (solo admin)' })
  @ApiResponse({ status: 200, type: ProfessionalDetailResponseDTO })
  async suspendProfessional(
    @Param() param: ProfessionalReferenceIdParamDTO,
    @Body() dto: SuspendProfessionalRequestDTO,
    @Request() req: AuditedRequest,
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.suspendProfessional(
      param.referenceId,
      dto.reason,
      auditActor(req),
      requestMeta(req),
    );
  }

  @Post(':referenceId/reactivate')
  @Permissions(PERMISSIONS.PROFESSIONALS.VERIFY, PERMISSIONS.ADMIN.ALL)
  @ApiOperation({
    summary: 'Reactivar un profesional suspendido (solo admin)',
    description:
      'SUSPENDED -> APPROVED; cualquier otro estado responde 409. El motivo es obligatorio.',
  })
  @ApiResponse({ status: 201, type: ProfessionalDetailResponseDTO })
  @ApiResponse({ status: 409, description: 'El profesional no está SUSPENDED' })
  async reactivateProfessional(
    @Param() param: ProfessionalReferenceIdParamDTO,
    @Body() dto: ReactivateProfessionalRequestDTO,
    @Request() req: AuditedRequest,
  ): Promise<ProfessionalDetailResponseDTO> {
    return this.professionalsService.reactivateProfessional(
      param.referenceId,
      dto.reason,
      auditActor(req),
      requestMeta(req),
    );
  }
}
