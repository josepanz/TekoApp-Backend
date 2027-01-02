import { Injectable, NotFoundException } from '@nestjs/common';
import { MaterialCatalogDbService } from '@modules/material-catalog-db/services/material-catalog-db.service';
import { PaginationQueryDTO } from '@common/dtos/pagination.dto';
import { t } from '@common/i18n/i18n.helper';
import {
  CreateMaterialCatalogItemRequestDTO,
  GetMaterialCatalogListQueryDTO,
  UpdateMaterialCatalogItemRequestDTO,
} from '../dtos/request';
import {
  MaterialCatalogItemResponseDTO,
  MaterialCatalogListResponseDTO,
} from '../dtos/response';
import { mapMaterialCatalogItemToResponse } from '../helpers/material-catalog-response.helper';

@Injectable()
export class MaterialCatalogService {
  constructor(private readonly db: MaterialCatalogDbService) {}

  /** La categoría llega por `referenceId`; la tabla guarda el id interno. 404 si no existe. */
  private async resolveCategoryId(
    categoryReferenceId: string,
  ): Promise<number> {
    const categoryId =
      await this.db.findCategoryIdByReferenceId(categoryReferenceId);
    if (categoryId === null) {
      throw new NotFoundException(t('material-catalog.CATEGORY_NOT_FOUND'));
    }
    return categoryId;
  }

  async list(
    query: GetMaterialCatalogListQueryDTO,
  ): Promise<MaterialCatalogListResponseDTO> {
    const page = await this.db.findPaginated(
      query as unknown as PaginationQueryDTO & Record<string, unknown>,
    );
    return {
      data: page.data.map(mapMaterialCatalogItemToResponse),
      pagination: page.pagination,
    };
  }

  async create(
    dto: CreateMaterialCatalogItemRequestDTO,
    createdBy: string,
  ): Promise<MaterialCatalogItemResponseDTO> {
    const { categoryReferenceId, ...fields } = dto;
    const created = await this.db.create({
      ...fields,
      categoryId: await this.resolveCategoryId(categoryReferenceId),
      createdBy,
    });
    return mapMaterialCatalogItemToResponse(created);
  }

  async update(
    referenceId: string,
    dto: UpdateMaterialCatalogItemRequestDTO,
    lastChangedBy: string,
  ): Promise<MaterialCatalogItemResponseDTO> {
    const existing = await this.db.findByReferenceId(referenceId);
    if (!existing) {
      throw new NotFoundException(t('material-catalog.NOT_FOUND'));
    }
    const { categoryReferenceId, ...fields } = dto;
    const updated = await this.db.update(existing.id, {
      ...fields,
      ...(categoryReferenceId
        ? { categoryId: await this.resolveCategoryId(categoryReferenceId) }
        : {}),
      lastChangedBy,
    });
    return mapMaterialCatalogItemToResponse(updated);
  }
}
