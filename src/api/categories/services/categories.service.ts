import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import {
  CategoriesDbService,
  CategoryWithParent,
} from '@modules/categories-db/services/categories-db.service';
import { CreateCategoryDto } from '../dtos/request/create-category.dto';
import { UpdateCategoryDto } from '../dtos/request/update-category.dto';
import { CategoryStatsResponseDTO } from '../dtos/response';
import { CategoryStatus, Prisma } from '@prisma/client';

import { PaginatedResponse } from '@common/dtos/response-with-pagination.dto';
import { t } from '@common/i18n/i18n.helper';
@Injectable()
export class CategoriesService {
  constructor(private readonly categoriesDb: CategoriesDbService) {}

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // Elimina acentos
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  }

  async create(dto: CreateCategoryDto): Promise<CategoryWithParent> {
    const existing = await this.categoriesDb.findUnique({ name: dto.name });
    if (existing) {
      throw new ConflictException(t('categories.NAME_ALREADY_EXISTS'));
    }

    const slug = dto.slug ? this.slugify(dto.slug) : this.slugify(dto.name);

    let parentId: number | undefined;
    if (dto.parentCategoryReferenceId) {
      const parent = await this.categoriesDb.findUnique({
        referenceId: dto.parentCategoryReferenceId,
      });
      if (!parent) {
        throw new NotFoundException(t('categories.PARENT_NOT_FOUND'));
      }
      if (parent.parentCategoryId) {
        throw new BadRequestException(t('categories.THIRD_LEVEL_NOT_ALLOWED'));
      }
      parentId = parent.id;
    }

    return this.categoriesDb.create({
      name: dto.name,
      slug,
      description: dto.description,
      icon: dto.icon,
      color: dto.color,
      sortOrder: dto.sortOrder,
      status: dto.status,
      isVisible: dto.isVisible,
      requiresVerification: dto.requiresVerification,
      maxBudgetOptionsPerRequest: dto.maxBudgetOptionsPerRequest,
      metadata: (dto.metadata as Prisma.InputJsonValue) ?? undefined,
      parentCategory: parentId ? { connect: { id: parentId } } : undefined,
    });
  }

  async findAll(): Promise<CategoryWithParent[]> {
    return this.categoriesDb.findMany({
      where: { status: CategoryStatus.ACTIVE, isVisible: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  /** Listado admin paginado (DEF-BE-012): todas las categorías, sin filtrar por estado/visibilidad. */
  async findAllWithRelations(
    page = 1,
    pageSize = 10,
  ): Promise<PaginatedResponse<CategoryWithParent>> {
    const [data, total] = await Promise.all([
      this.categoriesDb.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.categoriesDb.count(),
    ]);
    return {
      data,
      pagination: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async findOne(referenceId: string): Promise<CategoryWithParent> {
    const category = await this.categoriesDb.findUnique({ referenceId });
    if (!category) {
      throw new NotFoundException(t('categories.NOT_FOUND'));
    }
    return category;
  }

  /**
   * Detalle de una categoría para el endpoint público. Aplica la misma regla que los listados y
   * `findBySlug` (solo ACTIVE y visible) salvo que quien llama pueda administrar categorías
   * (DEF-BE-008). Los usos internos (update/changeStatus/remove) siguen usando `findOne`.
   */
  async findOneForViewer(
    referenceId: string,
    canSeeHidden: boolean,
  ): Promise<CategoryWithParent> {
    const category = await this.findOne(referenceId);
    if (
      !canSeeHidden &&
      (category.status !== CategoryStatus.ACTIVE || !category.isVisible)
    ) {
      throw new NotFoundException(t('categories.NOT_FOUND'));
    }
    return category;
  }

  async findBySlug(slug: string): Promise<CategoryWithParent> {
    const category = await this.categoriesDb.findFirst({
      slug,
      status: CategoryStatus.ACTIVE,
      isVisible: true,
    });
    if (!category) {
      throw new NotFoundException(t('categories.NOT_FOUND_BY_SLUG'));
    }
    return category;
  }

  async findMainCategories(): Promise<CategoryWithParent[]> {
    return this.categoriesDb.findMany({
      where: {
        parentCategoryId: null,
        status: CategoryStatus.ACTIVE,
        isVisible: true,
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async findSubcategories(
    parentReferenceId: string,
  ): Promise<CategoryWithParent[]> {
    return this.categoriesDb.findMany({
      where: {
        parentCategory: { referenceId: parentReferenceId },
        status: CategoryStatus.ACTIVE,
        isVisible: true,
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async searchCategories(query: string): Promise<CategoryWithParent[]> {
    if (!query) return [];
    return this.categoriesDb.search(query);
  }

  async update(
    referenceId: string,
    dto: UpdateCategoryDto,
  ): Promise<CategoryWithParent> {
    const category = await this.findOne(referenceId);
    const id = category.id;
    const { parentCategoryReferenceId, ...fields } = dto;
    let parentId: number | undefined;

    if (dto.name && dto.name !== category.name) {
      const existing = await this.categoriesDb.findUnique({ name: dto.name });
      if (existing && existing.id !== id) {
        throw new ConflictException(t('categories.NAME_ALREADY_TAKEN'));
      }
    }

    if (
      parentCategoryReferenceId &&
      parentCategoryReferenceId !== category.parentCategory?.referenceId
    ) {
      if (parentCategoryReferenceId === referenceId) {
        throw new BadRequestException(t('categories.CANNOT_BE_ITS_OWN_PARENT'));
      }
      const parent = await this.categoriesDb.findUnique({
        referenceId: parentCategoryReferenceId,
      });
      if (!parent) {
        throw new NotFoundException(t('categories.PARENT_NOT_FOUND'));
      }
      if (parent.parentCategoryId) {
        throw new BadRequestException(
          t('categories.CANNOT_NEST_MULTIPLE_SUBLEVELS'),
        );
      }
      parentId = parent.id;
    }

    const updateData: Prisma.CategoryUpdateInput = {
      ...fields,
      parentCategory: parentId ? { connect: { id: parentId } } : undefined,
      slug: dto.name ? this.slugify(dto.name) : undefined,
      metadata: (dto.metadata as Prisma.InputJsonValue) ?? undefined,
    };

    return this.categoriesDb.update(id, updateData);
  }

  async remove(referenceId: string): Promise<void> {
    const category = await this.categoriesDb.findUnique({ referenceId });
    if (!category) {
      throw new NotFoundException(t('categories.NOT_FOUND'));
    }

    // Casteo seguro de relaciones cargadas desde el db service
    const relations = category as unknown as {
      professionals: unknown[];
      services: unknown[];
    };

    if (relations.professionals?.length > 0) {
      throw new BadRequestException(
        t('categories.CANNOT_DELETE_WITH_ACTIVE_PROFESSIONALS'),
      );
    }

    if (relations.services?.length > 0) {
      throw new BadRequestException(
        t('categories.CANNOT_DELETE_WITH_LINKED_SERVICES'),
      );
    }

    const subCount = await this.categoriesDb.countSubcategories(category.id);
    if (subCount > 0) {
      throw new BadRequestException(
        t('categories.CANNOT_DELETE_WITH_CHILDREN'),
      );
    }

    await this.categoriesDb.delete(category.id);
  }

  async changeStatus(
    referenceId: string,
    status: CategoryStatus,
  ): Promise<CategoryWithParent> {
    const category = await this.findOne(referenceId);
    return this.categoriesDb.update(category.id, { status });
  }

  async toggleVisibility(referenceId: string): Promise<CategoryWithParent> {
    const category = await this.findOne(referenceId);
    return this.categoriesDb.update(category.id, {
      isVisible: !category.isVisible,
    });
  }

  async getCategoryStats(
    referenceId: string,
  ): Promise<CategoryStatsResponseDTO> {
    const category = await this.findOne(referenceId);
    const relations = category as unknown as {
      professionals: { averageRating: number }[];
      services: unknown[];
    };

    const professionalCount = relations.professionals?.length || 0;
    const serviceCount = relations.services?.length || 0;

    let totalRating = 0;
    let ratedProfessionals = 0;

    if (relations.professionals) {
      relations.professionals.forEach((p) => {
        if (p.averageRating > 0) {
          totalRating += p.averageRating;
          ratedProfessionals++;
        }
      });
    }

    const averageRating =
      ratedProfessionals > 0 ? totalRating / ratedProfessionals : 0;

    return {
      professionalCount,
      serviceCount,
      averageRating: Math.round(averageRating * 100) / 100,
      totalServices: serviceCount,
    };
  }
}
