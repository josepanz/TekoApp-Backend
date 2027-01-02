import { MaterialCatalog } from '@prisma/client';
import { MaterialCatalogItemResponseDTO } from '../dtos/response';

/**
 * Ítem del catálogo de materiales con lista cerrada de campos (S2-API3): la PK y la auditoría
 * (`createdBy`, `lastChanged*`, `changedReason`) no salen en el listado público.
 */
export function mapMaterialCatalogItemToResponse(
  item: MaterialCatalog,
): MaterialCatalogItemResponseDTO {
  return {
    referenceId: item.referenceId,
    categoryId: item.categoryId,
    countryId: item.countryId,
    name: item.name,
    unit: item.unit,
    qualityTier: item.qualityTier,
    defaultPrice: Number(item.defaultPrice),
    isActive: item.isActive,
  };
}
