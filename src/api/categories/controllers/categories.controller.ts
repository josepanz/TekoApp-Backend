import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { OptionalJwtAuthGuard } from '@modules/auth/guards/optional-jwt-auth.guard';
import { User } from '@common/decorators/user.decorator';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { CategoriesService } from '../services/categories.service';
import {
  CategoryIdParamDTO,
  GetSubcategoriesParamDTO,
  SearchCategoriesQueryDTO,
} from '../dtos/request';
import {
  CategoryDetailResponseDTO,
  CategoryStatsResponseDTO,
} from '../dtos/response';
import {
  ApiGetAllCategories,
  ApiGetMainCategories,
  ApiGetSubcategories,
  ApiSearchCategories,
  ApiGetCategoryById,
  ApiGetCategoryBySlug,
  ApiGetCategoryStats,
} from '../docs/categories.docs';

@ApiTags('Categorías')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiGetAllCategories()
  async findAll(): Promise<CategoryDetailResponseDTO[]> {
    return this.categoriesService.findAll() as unknown as Promise<
      CategoryDetailResponseDTO[]
    >;
  }

  @Get('main')
  @ApiGetMainCategories()
  async findMainCategories(): Promise<CategoryDetailResponseDTO[]> {
    return this.categoriesService.findMainCategories() as unknown as Promise<
      CategoryDetailResponseDTO[]
    >;
  }

  @Get('subcategories/:parentId')
  @ApiGetSubcategories()
  async findSubcategories(
    @Param() param: GetSubcategoriesParamDTO,
  ): Promise<CategoryDetailResponseDTO[]> {
    return this.categoriesService.findSubcategories(
      param.parentId,
    ) as unknown as Promise<CategoryDetailResponseDTO[]>;
  }

  @Get('search')
  @ApiSearchCategories()
  async searchCategories(
    @Query() query: SearchCategoriesQueryDTO,
  ): Promise<CategoryDetailResponseDTO[]> {
    return this.categoriesService.searchCategories(
      query.q,
    ) as unknown as Promise<CategoryDetailResponseDTO[]>;
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiGetCategoryById()
  async findOne(
    @Param() param: CategoryIdParamDTO,
    @User() user?: IUserDataOnJwt,
  ): Promise<CategoryDetailResponseDTO> {
    // DEF-BE-008: las categorías ocultas/inactivas solo las ve quien puede administrarlas.
    const canSeeHidden =
      user?.permissions?.some(
        (p) =>
          p === PERMISSIONS.CATEGORIES.MANAGE || p === PERMISSIONS.ADMIN.ALL,
      ) ?? false;
    return this.categoriesService.findOneForViewer(
      param.id,
      canSeeHidden,
    ) as unknown as Promise<CategoryDetailResponseDTO>;
  }

  @Get('slug/:slug')
  @ApiGetCategoryBySlug()
  async findBySlug(
    @Param('slug') slug: string,
  ): Promise<CategoryDetailResponseDTO> {
    return this.categoriesService.findBySlug(
      slug,
    ) as unknown as Promise<CategoryDetailResponseDTO>;
  }

  @Get(':id/stats')
  @ApiGetCategoryStats()
  async getCategoryStats(
    @Param() param: CategoryIdParamDTO,
  ): Promise<CategoryStatsResponseDTO> {
    return this.categoriesService.getCategoryStats(param.id);
  }
}
