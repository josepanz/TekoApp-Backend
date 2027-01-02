import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { mapDocumentTypeToResponse } from '@api/professional-documents/helpers/professional-documents-response.helper';
import { ProfessionalDocumentTypeResponseDTO } from '../dtos/response/professional-document-type.response.dto';
import { PrismaErrorCodes } from '@common/enum/prisma-error-codes.enum';
import { ProfessionalDocumentTypesDbService } from '@modules/professional-document-types-db/services/professional-document-types-db.service';
import { t } from '@common/i18n/i18n.helper';
import {
  CreateProfessionalDocumentTypeRequestDTO,
  GetProfessionalDocumentTypesListQueryDTO,
  UpdateProfessionalDocumentTypeRequestDTO,
} from '../dtos/request';

@Injectable()
export class ProfessionalDocumentTypesService {
  constructor(private readonly db: ProfessionalDocumentTypesDbService) {}

  async list(
    query: GetProfessionalDocumentTypesListQueryDTO,
  ): Promise<{ data: ProfessionalDocumentTypeResponseDTO[] }> {
    const data = await this.db.findFiltered({
      countryId: query.countryId,
      professionalCategoryReferenceId: query.professionalCategoryReferenceId,
      category: query.category,
    });
    return { data: data.map(mapDocumentTypeToResponse) };
  }

  /** La categoría llega por `referenceId`; la tabla guarda el id interno. 404 si no existe. */
  private async toWriteInput(
    dto: UpdateProfessionalDocumentTypeRequestDTO,
  ): Promise<Prisma.ProfessionalDocumentTypesUncheckedUpdateInput> {
    const { professionalCategoryReferenceId, ...fields } = dto;
    if (professionalCategoryReferenceId === undefined) return fields;
    // `null` explícito: el tipo vuelve a aplicar a todas las categorías.
    if (professionalCategoryReferenceId === null) {
      return { ...fields, professionalCategoryId: null };
    }
    const professionalCategoryId = await this.db.findCategoryIdByReferenceId(
      professionalCategoryReferenceId,
    );
    if (professionalCategoryId === null) {
      throw new NotFoundException(
        t('professional-document-types.CATEGORY_NOT_FOUND'),
      );
    }
    return { ...fields, professionalCategoryId };
  }

  async create(
    dto: CreateProfessionalDocumentTypeRequestDTO,
    createdBy: string,
  ): Promise<ProfessionalDocumentTypeResponseDTO> {
    const data = (await this.toWriteInput(
      dto,
    )) as Prisma.ProfessionalDocumentTypesUncheckedCreateInput;
    try {
      return mapDocumentTypeToResponse(
        await this.db.create({ ...data, createdBy }),
      );
    } catch (error) {
      this.rethrowIfDuplicateCode(error);
      throw error;
    }
  }

  async update(
    referenceId: string,
    dto: UpdateProfessionalDocumentTypeRequestDTO,
    lastChangedBy: string,
  ): Promise<ProfessionalDocumentTypeResponseDTO> {
    const existing = await this.db.findByReferenceId(referenceId);
    if (!existing) {
      throw new NotFoundException(t('professional-document-types.NOT_FOUND'));
    }
    const data = await this.toWriteInput(dto);
    try {
      return mapDocumentTypeToResponse(
        await this.db.update(existing.id, { ...data, lastChangedBy }),
      );
    } catch (error) {
      this.rethrowIfDuplicateCode(error);
      throw error;
    }
  }

  /** DEF-BE-010: `code` es único; el P2002 de Prisma se traduce a 409 en vez de caer en 500. */
  private rethrowIfDuplicateCode(error: unknown): void {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === (PrismaErrorCodes.UniqueConstraintFailed as string)
    ) {
      throw new ConflictException(
        t('professional-document-types.CODE_ALREADY_EXISTS'),
      );
    }
  }
}
