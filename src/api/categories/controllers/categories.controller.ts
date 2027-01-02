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
import {
  mapCategoryDetail,
  mapCategoryDetails,
} from '../helpers/category-detail.helper';

@ApiTags('Categorías')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiGetAllCategories()
  async findAll(): Promise<CategoryDetailResponseDTO[]> {
    return mapCategoryDetails(await this.categoriesService.findAll());
  }

  @Get('main')
  @ApiGetMainCategories()
  async findMainCategories(): Promise<CategoryDetailResponseDTO[]> {
    return mapCategoryDetails(
      await this.categoriesService.findMainCategories(),
    );
  }

  @Get('subcategories/:parentReferenceId')
  @ApiGetSubcategories()
  async findSubcategories(
    @Param() param: GetSubcategoriesParamDTO,
  ): Promise<CategoryDetailResponseDTO[]> {
    return mapCategoryDetails(
      await this.categoriesService.findSubcategories(param.parentReferenceId),
    );
  }

  @Get('search')
  @ApiSearchCategories()
  async searchCategories(
    @Query() query: SearchCategoriesQueryDTO,
  ): Promise<CategoryDetailResponseDTO[]> {
    return mapCategoryDetails(
      await this.categoriesService.searchCategories(query.q),
    );
  }

  @Get(':referenceId')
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
    return mapCategoryDetail(
      await this.categoriesService.findOneForViewer(
        param.referenceId,
        canSeeHidden,
      ),
    );
  }

  @Get('slug/:slug')
  @ApiGetCategoryBySlug()
  async findBySlug(
    @Param('slug') slug: string,
  ): Promise<CategoryDetailResponseDTO> {
    return mapCategoryDetail(await this.categoriesService.findBySlug(slug));
  }

  @Get(':referenceId/stats')
  @ApiGetCategoryStats()
  async getCategoryStats(
    @Param() param: CategoryIdParamDTO,
  ): Promise<CategoryStatsResponseDTO> {
    return this.categoriesService.getCategoryStats(param.referenceId);
  }
}
