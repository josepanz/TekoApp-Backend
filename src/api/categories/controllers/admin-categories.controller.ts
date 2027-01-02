import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { Permissions } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { PaginationQueryDTO } from '@common/dtos/pagination.dto';
import { PaginatedResponse } from '@common/dtos/response-with-pagination.dto';
import { CategoriesService } from '../services/categories.service';
import {
  mapCategoryDetail,
  mapCategoryDetails,
} from '../helpers/category-detail.helper';
import { CreateCategoryDto } from '../dtos/request/create-category.dto';
import { UpdateCategoryDto } from '../dtos/request/update-category.dto';
import {
  CategoryIdParamDTO,
  ChangeCategoryStatusQueryDTO,
} from '../dtos/request';
import { CategoryDetailResponseDTO } from '../dtos/response';
import {
  ApiCreateCategory,
  ApiGetAllCategoriesWithRelations,
  ApiUpdateCategory,
  ApiChangeCategoryStatus,
  ApiToggleCategoryVisibility,
  ApiDeleteCategory,
} from '../docs/categories.docs';

@ApiTags('Categorías (staff)')
@Controller('admin/categories')
export class AdminCategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.CATEGORIES.MANAGE, PERMISSIONS.ADMIN.ALL)
  @ApiCreateCategory()
  async create(
    @Body() createCategoryDto: CreateCategoryDto,
  ): Promise<CategoryDetailResponseDTO> {
    return mapCategoryDetail(
      await this.categoriesService.create(createCategoryDto),
    );
  }

  @Get('all')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.CATEGORIES.MANAGE, PERMISSIONS.ADMIN.ALL)
  @ApiGetAllCategoriesWithRelations()
  async findAllWithRelations(
    @Query() query: PaginationQueryDTO,
  ): Promise<PaginatedResponse<CategoryDetailResponseDTO>> {
    const result = await this.categoriesService.findAllWithRelations(
      query.page,
      query.pageSize,
    );
    return { ...result, data: mapCategoryDetails(result.data) };
  }

  @Get(':referenceId')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.CATEGORIES.MANAGE, PERMISSIONS.ADMIN.ALL)
  @ApiOperation({
    summary: 'Detalle de una categoría, incluidas las ocultas o inactivas',
  })
  @ApiResponse({ status: 200, type: CategoryDetailResponseDTO })
  @ApiResponse({ status: 404, description: 'Categoría inexistente' })
  async findOne(
    @Param() param: CategoryIdParamDTO,
  ): Promise<CategoryDetailResponseDTO> {
    return mapCategoryDetail(
      await this.categoriesService.findOne(param.referenceId),
    );
  }

  @Patch(':referenceId')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.CATEGORIES.MANAGE, PERMISSIONS.ADMIN.ALL)
  @ApiUpdateCategory()
  async update(
    @Param() param: CategoryIdParamDTO,
    @Body() updateCategoryDto: UpdateCategoryDto,
  ): Promise<CategoryDetailResponseDTO> {
    return mapCategoryDetail(
      await this.categoriesService.update(param.referenceId, updateCategoryDto),
    );
  }

  @Patch(':referenceId/status')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.CATEGORIES.MANAGE, PERMISSIONS.ADMIN.ALL)
  @ApiChangeCategoryStatus()
  async changeStatus(
    @Param() param: CategoryIdParamDTO,
    @Query() query: ChangeCategoryStatusQueryDTO,
  ): Promise<CategoryDetailResponseDTO> {
    return mapCategoryDetail(
      await this.categoriesService.changeStatus(
        param.referenceId,
        query.status,
      ),
    );
  }

  @Patch(':referenceId/toggle-visibility')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.CATEGORIES.MANAGE, PERMISSIONS.ADMIN.ALL)
  @ApiToggleCategoryVisibility()
  async toggleVisibility(
    @Param() param: CategoryIdParamDTO,
  ): Promise<CategoryDetailResponseDTO> {
    return mapCategoryDetail(
      await this.categoriesService.toggleVisibility(param.referenceId),
    );
  }

  @Delete(':referenceId')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.CATEGORIES.MANAGE, PERMISSIONS.ADMIN.ALL)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiDeleteCategory()
  async remove(@Param() param: CategoryIdParamDTO): Promise<void> {
    return this.categoriesService.remove(param.referenceId);
  }
}
