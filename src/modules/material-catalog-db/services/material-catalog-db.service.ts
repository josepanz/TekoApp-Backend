import { Injectable } from '@nestjs/common';
import { MaterialCatalog, Prisma } from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { PrismaPaginationUtil } from '@common/utils/prisma-pagination.util';
import {
  PaginationQueryDTO,
  PaginationResponseDTO,
} from '@common/dtos/pagination.dto';

/** El ítem viaja con el `referenceId` de su categoría: la API no expone el id interno. */
const categoryReferenceInclude = {
  category: { select: { referenceId: true } },
} satisfies Prisma.MaterialCatalogInclude;

export type MaterialCatalogWithCategory = MaterialCatalog & {
  category: { referenceId: string };
};

@Injectable()
export class MaterialCatalogDbService {
  constructor(private readonly prisma: PrismaDatasource) {}

  /**
   * `countryId`/`qualityTier`/`isActive` son columnas directas de la tabla — se dejan que
   * `PrismaPaginationUtil` las mapee al `where`. La categoría llega por `referenceId` y se filtra
   * por la relación.
   */
  async findPaginated(
    query: PaginationQueryDTO & Record<string, unknown>,
  ): Promise<{
    data: MaterialCatalogWithCategory[];
    pagination: PaginationResponseDTO;
  }> {
    const categoryReferenceId = query.categoryReferenceId as string | undefined;
    return PrismaPaginationUtil.paginate<MaterialCatalogWithCategory>(
      this.prisma.extended.materialCatalog,
      query,
      {
        defaultOrderByField: 'name',
        include: categoryReferenceInclude,
        where: categoryReferenceId
          ? { category: { referenceId: categoryReferenceId } }
          : {},
        fieldMapping: { categoryReferenceId: '' },
      },
    );
  }

  /** Id interno de la categoría por su `referenceId`, o null si no existe. */
  async findCategoryIdByReferenceId(
    referenceId: string,
  ): Promise<number | null> {
    const category = await this.prisma.extended.category.findUnique({
      where: { referenceId },
      select: { id: true },
    });
    return category?.id ?? null;
  }

  async findById(id: number): Promise<MaterialCatalog | null> {
    return this.prisma.extended.materialCatalog.findUnique({ where: { id } });
  }

  async findByReferenceId(
    referenceId: string,
  ): Promise<MaterialCatalog | null> {
    return this.prisma.extended.materialCatalog.findUnique({
      where: { referenceId },
    });
  }

  async findManyByReferenceIds(
    referenceIds: string[],
  ): Promise<MaterialCatalog[]> {
    return this.prisma.extended.materialCatalog.findMany({
      where: { referenceId: { in: referenceIds } },
    });
  }

  async create(
    data: Prisma.MaterialCatalogUncheckedCreateInput,
  ): Promise<MaterialCatalogWithCategory> {
    return this.prisma.extended.materialCatalog.create({
      data,
      include: categoryReferenceInclude,
    });
  }

  async update(
    id: number,
    data: Prisma.MaterialCatalogUncheckedUpdateInput,
  ): Promise<MaterialCatalogWithCategory> {
    return this.prisma.extended.materialCatalog.update({
      where: { id },
      data,
      include: categoryReferenceInclude,
    });
  }
}
