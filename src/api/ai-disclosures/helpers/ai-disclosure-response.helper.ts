import { AiDisclosureWithDeclarer } from '@modules/ai-disclosures-db/services/ai-disclosures-db.service';
import { AiDisclosureResponseDTO } from '../dtos/response';

/**
 * Disclosure de IA con lista cerrada de campos (S2-API3): nunca salen la PK ni `createdBy`.
 * `declaredByUserReferenceId` solo lo recibe la auditoría (`includeDeclarer`); la lectura pública por
 * entidad y la respuesta de declarar no lo incluyen.
 */
export function mapAiDisclosureToResponse(
  disclosure: AiDisclosureWithDeclarer,
  options: { includeDeclarer: boolean } = { includeDeclarer: false },
): AiDisclosureResponseDTO {
  return {
    referenceId: disclosure.referenceId,
    entityType: disclosure.entityType,
    entityReferenceId: disclosure.entityReferenceId,
    source: disclosure.source,
    aiProvider: disclosure.aiProvider,
    note: disclosure.note,
    createdAt: disclosure.createdAt,
    ...(options.includeDeclarer
      ? {
          declaredByUserReferenceId:
            disclosure.declaredByUser?.referenceId ?? null,
        }
      : {}),
  };
}
