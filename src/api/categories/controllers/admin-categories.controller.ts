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
import { mapCategoryDetail } from '../helpers/category-detail.helper';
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
    return this.categoriesService.create(
      createCategoryDto,
    ) as unknown as Promise<CategoryDetailResponseDTO>;
  }

  @Get('all')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.CATEGORIES.MANAGE, PERMISSIONS.ADMIN.ALL)
  @ApiGetAllCategoriesWithRelations()
  async findAllWithRelations(
    @Query() query: PaginationQueryDTO,
  ): Promise<PaginatedResponse<CategoryDetailResponseDTO>> {
    return this.categoriesService.findAllWithRelations(
      query.page,
      query.pageSize,
    ) as unknown as Promise<PaginatedResponse<CategoryDetailResponseDTO>>;
  }

  @Get(':id')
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
    return mapCategoryDetail(await this.categoriesService.findOne(param.id));
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.CATEGORIES.MANAGE, PERMISSIONS.ADMIN.ALL)
  @ApiUpdateCategory()
  async update(
    @Param() param: CategoryIdParamDTO,
    @Body() updateCategoryDto: UpdateCategoryDto,
  ): Promise<CategoryDetailResponseDTO> {
    return this.categoriesService.update(
      param.id,
      updateCategoryDto,
    ) as unknown as Promise<CategoryDetailResponseDTO>;
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.CATEGORIES.MANAGE, PERMISSIONS.ADMIN.ALL)
  @ApiChangeCategoryStatus()
  async changeStatus(
    @Param() param: CategoryIdParamDTO,
    @Query() query: ChangeCategoryStatusQueryDTO,
  ): Promise<CategoryDetailResponseDTO> {
    return this.categoriesService.changeStatus(
      param.id,
      query.status,
    ) as unknown as Promise<CategoryDetailResponseDTO>;
  }

  @Patch(':id/toggle-visibility')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.CATEGORIES.MANAGE, PERMISSIONS.ADMIN.ALL)
  @ApiToggleCategoryVisibility()
  async toggleVisibility(
    @Param() param: CategoryIdParamDTO,
  ): Promise<CategoryDetailResponseDTO> {
    return this.categoriesService.toggleVisibility(
      param.id,
    ) as unknown as Promise<CategoryDetailResponseDTO>;
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(PERMISSIONS.CATEGORIES.MANAGE, PERMISSIONS.ADMIN.ALL)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiDeleteCategory()
  async remove(@Param() param: CategoryIdParamDTO): Promise<void> {
    return this.categoriesService.remove(param.id);
  }
}
