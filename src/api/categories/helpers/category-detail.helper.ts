import { CategoryWithParent } from '@modules/categories-db/services/categories-db.service';
import { CategoryDetailResponseDTO } from '../dtos/response';

/**
 * Solo lo que declara el DTO: la consulta por referenceId también trae profesionales y servicios,
 * y ni el id interno ni el del padre salen de la API.
 */
export function mapCategoryDetail(
  category: CategoryWithParent,
): CategoryDetailResponseDTO {
  return {
    referenceId: category.referenceId,
    name: category.name,
    slug: category.slug,
    description: category.description,
    icon: category.icon,
    color: category.color,
    sortOrder: category.sortOrder,
    status: category.status,
    isVisible: category.isVisible,
    requiresVerification: category.requiresVerification,
    maxBudgetOptionsPerRequest: category.maxBudgetOptionsPerRequest,
    metadata: category.metadata as Record<string, unknown> | null,
    parentCategoryReferenceId: category.parentCategory?.referenceId ?? null,
    createdAt: category.createdAt,
    lastChangedAt: category.lastChangedAt,
  };
}

export function mapCategoryDetails(
  categories: CategoryWithParent[],
): CategoryDetailResponseDTO[] {
  return categories.map(mapCategoryDetail);
}
