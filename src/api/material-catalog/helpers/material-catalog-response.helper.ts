import { MaterialCatalogWithCategory } from '@modules/material-catalog-db/services/material-catalog-db.service';
import { MaterialCatalogItemResponseDTO } from '../dtos/response';

/**
 * Ítem del catálogo de materiales con lista cerrada de campos (S2-API3): la PK y la auditoría
 * (`createdBy`, `lastChanged*`, `changedReason`) no salen en el listado público.
 */
export function mapMaterialCatalogItemToResponse(
  item: MaterialCatalogWithCategory,
): MaterialCatalogItemResponseDTO {
  return {
    referenceId: item.referenceId,
    categoryReferenceId: item.category.referenceId,
    countryId: item.countryId,
    name: item.name,
    unit: item.unit,
    qualityTier: item.qualityTier,
    defaultPrice: Number(item.defaultPrice),
    isActive: item.isActive,
  };
}
