import {
  Controller,
  Get,
  Body,
  Patch,
  Param,
  Put,
  Query,
  UseGuards,
  Delete,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

import { UsersApiService } from '@api/users/services/users-api.service';
import { UsersMfaSupportService } from '@api/users/services/users-mfa-support.service';
import { UserRateLimit } from '@common/decorators/user-rate-limit.decorator';
import { UserRateLimitGuard } from '@common/guards/user-rate-limit.guard';
import * as DTO from '@api/users/dtos';
import { UsersDocs } from '@api/users/docs/users-api.docs';

import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { Permissions } from '@common/decorators/permissions.decorator';
import { User } from '@common/decorators/user.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { UpdateEditContextRequestDTO } from '@api/users/dtos/request/edit-context.request.dto';
import {
  GetEditContextResponseDTO,
  UpdateEditContextResponseDTO,
} from '@api/users/dtos/response/edit-context.response.dto';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('admin/users')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AdminUsersController {
  constructor(
    private readonly usersApiService: UsersApiService,
    private readonly mfaSupport: UsersMfaSupportService,
  ) {}

  @Get()
  @Permissions(PERMISSIONS.USER.READ, PERMISSIONS.ADMIN.ALL)
  @UsersDocs('findAll')
  async findAll(
    @Query() query: DTO.ListUsersRequestDTO,
    @User() user: IUserDataOnJwt,
  ): Promise<DTO.UsersListResponseDTO> {
    return await this.usersApiService.findAll(query, user);
  }

  @Get('reference/:referenceId/edit-context')
  @Permissions(PERMISSIONS.USER.READ, PERMISSIONS.ADMIN.ALL)
  @UsersDocs('getEditContext')
  async getEditContext(
    @Param('referenceId') referenceId: string,
  ): Promise<GetEditContextResponseDTO> {
    return await this.usersApiService.getEditContext(referenceId);
  }

  @Put('reference/:referenceId/edit-context')
  @Permissions(PERMISSIONS.USER.UPDATE, PERMISSIONS.ADMIN.ALL)
  @UsersDocs('updateEditContext')
  async updateEditContext(
    @Param('referenceId') referenceId: string,
    @Body() dto: UpdateEditContextRequestDTO,
    @User() operatorUser: IUserDataOnJwt,
  ): Promise<UpdateEditContextResponseDTO> {
    return await this.usersApiService.updateEditContext(
      referenceId,
      dto,
      operatorUser,
    );
  }

  @Get('reference/:referenceId')
  @Permissions(PERMISSIONS.USER.READ, PERMISSIONS.ADMIN.ALL)
  @UsersDocs('findOneByReference')
  async findOneByReference(
    @Param('referenceId') referenceId: string,
  ): Promise<DTO.UserResponseDTO> {
    return await this.usersApiService.findOneByReference(referenceId);
  }

  @Put('reference/:referenceId')
  @Permissions(PERMISSIONS.USER.UPDATE, PERMISSIONS.ADMIN.ALL)
  @UsersDocs('updateByReference')
  async updateByReference(
    @Param('referenceId') referenceId: string,
    @Body() dto: DTO.UpdateUserRequestDTO,
    @User() user: IUserDataOnJwt,
  ): Promise<DTO.UserResponseDTO> {
    return await this.usersApiService.updateByReference(
      referenceId,
      dto,
      user.referenceId,
    );
  }

  @Delete('reference/:referenceId')
  @Permissions(PERMISSIONS.USER.DELETE, PERMISSIONS.ADMIN.ALL)
  @UsersDocs('deleteByReference')
  async deleteByReference(
    @Param('referenceId') referenceId: string,
    @User() user: IUserDataOnJwt,
  ): Promise<void> {
    await this.usersApiService.deleteByReference(referenceId, user.referenceId);
  }

  @Post('reference/:referenceId/mfa/reset')
  @HttpCode(204)
  @UseGuards(UserRateLimitGuard)
  @UserRateLimit('mfa-support')
  @Permissions(PERMISSIONS.USER.MFA.RESET, PERMISSIONS.ADMIN.ALL)
  @UsersDocs('resetMfa')
  async resetMfa(
    @Param('referenceId', ParseUUIDPipe) referenceId: string,
    @Body() dto: DTO.ResetUserMfaRequestDTO,
    @User() user: IUserDataOnJwt,
  ): Promise<void> {
    await this.mfaSupport.reset(referenceId, dto.reason, user);
  }

  @Get(':id')
  @Permissions(PERMISSIONS.USER.READ, PERMISSIONS.ADMIN.ALL)
  @UsersDocs('findOne')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<DTO.UserResponseDTO> {
    return await this.usersApiService.findOne(id);
  }

  @Put(':id')
  @Permissions(PERMISSIONS.USER.UPDATE, PERMISSIONS.ADMIN.ALL)
  @UsersDocs('update')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DTO.UpdateUserRequestDTO,
    @User() user: IUserDataOnJwt,
  ): Promise<DTO.UserResponseDTO> {
    return await this.usersApiService.update(id, dto, user.referenceId);
  }

  @Patch(':id/block')
  @Permissions(PERMISSIONS.USER.UPDATE, PERMISSIONS.ADMIN.ALL)
  @UsersDocs('block')
  async block(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DTO.BlockUserRequestDTO,
    @User() user: IUserDataOnJwt,
  ): Promise<DTO.UserResponseDTO> {
    return await this.usersApiService.block(id, dto, user.referenceId);
  }

  @Patch(':id/unblock')
  @Permissions(PERMISSIONS.USER.UPDATE, PERMISSIONS.ADMIN.ALL)
  @UsersDocs('unblock')
  async unblock(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DTO.UnblockUserRequestDTO,
    @User() user: IUserDataOnJwt,
  ): Promise<DTO.UserResponseDTO> {
    return await this.usersApiService.unblock(id, dto, user.referenceId);
  }
}
