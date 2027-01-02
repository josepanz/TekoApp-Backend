import { Injectable } from '@nestjs/common';
import { PrismaDatasource } from '@/core/database/services/prisma.service';
import { Category, Prisma, CategoryStatus } from '@prisma/client';

/** La API expone la categoría padre por su `referenceId`, nunca por el id interno. */
const withParentReference = {
  parentCategory: { select: { referenceId: true } },
} satisfies Prisma.CategoryInclude;

export type CategoryWithParent = Category & {
  parentCategory: { referenceId: string } | null;
};

/** Las escrituras van por `prisma.extended`: es lo que deja actor e IP en la auditoría. */
@Injectable()
export class CategoriesDbService {
  constructor(private readonly prisma: PrismaDatasource) {}

  async create(data: Prisma.CategoryCreateInput): Promise<CategoryWithParent> {
    return this.prisma.extended.category.create({
      data,
      include: withParentReference,
    });
  }

  async findUnique(
    where: Prisma.CategoryWhereUniqueInput,
  ): Promise<CategoryWithParent | null> {
    return this.prisma.category.findUnique({
      where,
      include: {
        ...withParentReference,
        professionals: true,
        services: true,
      },
    });
  }

  async findFirst(
    where: Prisma.CategoryWhereInput,
  ): Promise<CategoryWithParent | null> {
    return this.prisma.category.findFirst({
      where,
      include: withParentReference,
    });
  }

  async findMany(
    args?: Omit<Prisma.CategoryFindManyArgs, 'include' | 'select'>,
  ): Promise<CategoryWithParent[]> {
    return this.prisma.category.findMany({
      ...args,
      include: withParentReference,
    });
  }

  async count(where?: Prisma.CategoryWhereInput): Promise<number> {
    return this.prisma.category.count({ where });
  }

  async update(
    id: number,
    data: Prisma.CategoryUpdateInput,
  ): Promise<CategoryWithParent> {
    return this.prisma.extended.category.update({
      where: { id },
      data,
      include: withParentReference,
    });
  }

  async delete(id: number): Promise<Category> {
    return this.prisma.extended.category.delete({
      where: { id },
    });
  }

  async countSubcategories(parentCategoryId: number): Promise<number> {
    return this.prisma.category.count({
      where: { parentCategoryId },
    });
  }

  async search(query: string): Promise<CategoryWithParent[]> {
    return this.prisma.category.findMany({
      include: withParentReference,
      where: {
        status: CategoryStatus.ACTIVE,
        isVisible: true,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { description: { contains: query, mode: 'insensitive' } },
        ],
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }
}
