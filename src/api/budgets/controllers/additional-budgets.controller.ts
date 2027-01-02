import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { ServiceIdParamDTO } from '@api/services/dtos/request/service-id.param.dto';
import { BudgetsService } from '../services/budgets.service';
import {
  AdditionalBudgetParamsDTO,
  BudgetOptionInputDTO,
  SelectBudgetItemsRequestDTO,
} from '../dtos/request';
import {
  BudgetOptionResponseDTO,
  BudgetOptionsListResponseDTO,
} from '../dtos/response';
import {
  ApiAcceptAdditionalBudget,
  ApiCreateAdditionalBudget,
  ApiListAdditionalBudgets,
  ApiRejectAdditionalBudget,
} from '../docs/budgets.docs';

interface RequestWithUser {
  user: IUserDataOnJwt;
}

/** H-06: presupuestos adicionales sobre un servicio ya aceptado (trabajo real encontrado). */
@ApiTags('budgets')
@Controller('services/:id/additional-budgets')
@UseGuards(JwtAuthGuard)
export class AdditionalBudgetsController {
  constructor(private readonly service: BudgetsService) {}

  @Post()
  @ApiCreateAdditionalBudget()
  async create(
    @Param() params: ServiceIdParamDTO,
    @Body() dto: BudgetOptionInputDTO,
    @Request() req: RequestWithUser,
  ): Promise<BudgetOptionResponseDTO> {
    return this.service.createAdditionalBudget(
      params.id,
      dto,
      req.user.id,
      req.user.referenceId,
    );
  }

  @Get()
  @ApiListAdditionalBudgets()
  async list(
    @Param() params: ServiceIdParamDTO,
    @Request() req: RequestWithUser,
  ): Promise<BudgetOptionsListResponseDTO> {
    return this.service.listAdditionalBudgets(params.id, req.user.id);
  }

  @Post(':budgetReferenceId/accept')
  @HttpCode(200)
  @ApiAcceptAdditionalBudget()
  async accept(
    @Param() params: AdditionalBudgetParamsDTO,
    @Body() dto: SelectBudgetItemsRequestDTO,
    @Request() req: RequestWithUser,
  ): Promise<BudgetOptionResponseDTO> {
    return this.service.acceptAdditionalBudget(
      params.id,
      params.budgetReferenceId,
      dto,
      req.user.id,
      req.user.referenceId,
    );
  }

  @Post(':budgetReferenceId/reject')
  @HttpCode(200)
  @ApiRejectAdditionalBudget()
  async reject(
    @Param() params: AdditionalBudgetParamsDTO,
    @Request() req: RequestWithUser,
  ): Promise<BudgetOptionResponseDTO> {
    return this.service.rejectAdditionalBudget(
      params.id,
      params.budgetReferenceId,
      req.user.id,
      req.user.referenceId,
    );
  }
}
