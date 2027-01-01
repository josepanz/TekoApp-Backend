import { Category } from '@prisma/client';
import { CategoryDetailResponseDTO } from '../dtos/response';

/** Solo lo que declara el DTO: la consulta por id también trae profesionales y servicios. */
export function mapCategoryDetail(
  category: Category,
): CategoryDetailResponseDTO {
  return {
    id: category.id,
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
    parentCategoryId: category.parentCategoryId,
    createdAt: category.createdAt,
    lastChangedAt: category.lastChangedAt,
  };
}
