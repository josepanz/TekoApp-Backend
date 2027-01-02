import { Injectable } from '@nestjs/common';
import { Prisma, ProfessionalDocumentTypes } from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';

/** El tipo viaja con el `referenceId` de su categoría: la API no expone el id interno. */
export const documentTypeWithCategoryInclude = {
  professionalCategory: { select: { referenceId: true } },
} satisfies Prisma.ProfessionalDocumentTypesInclude;

export type DocumentTypeWithCategory = ProfessionalDocumentTypes & {
  professionalCategory: { referenceId: string } | null;
};

@Injectable()
export class ProfessionalDocumentTypesDbService {
  constructor(private readonly prisma: PrismaDatasource) {}

  /** Listado filtrable simple (catálogo, siempre chico — no pagina, mismo criterio que Category). */
  async findFiltered(filters: {
    countryId?: number;
    professionalCategoryReferenceId?: string;
    category?: Prisma.EnumDocumentCategoryFilter['equals'];
  }): Promise<DocumentTypeWithCategory[]> {
    return this.prisma.extended.professionalDocumentTypes.findMany({
      include: documentTypeWithCategoryInclude,
      where: {
        isActive: true,
        ...(filters.countryId !== undefined && {
          countryId: filters.countryId,
        }),
        ...(filters.professionalCategoryReferenceId !== undefined && {
          professionalCategory: {
            referenceId: filters.professionalCategoryReferenceId,
          },
        }),
        ...(filters.category !== undefined && { category: filters.category }),
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async findById(id: number): Promise<ProfessionalDocumentTypes | null> {
    return this.prisma.extended.professionalDocumentTypes.findUnique({
      where: { id },
    });
  }

  async findByReferenceId(
    referenceId: string,
  ): Promise<DocumentTypeWithCategory | null> {
    return this.prisma.extended.professionalDocumentTypes.findUnique({
      where: { referenceId },
      include: documentTypeWithCategoryInclude,
    });
  }

  /**
   * Tipos activos que aplican a un profesional según su categoría — `countryId` siempre se
   * filtra a `null` (catálogo internacional) porque `Users`/`Professionals` todavía no tienen un
   * campo de país (misma limitación ya documentada en `legal-consents-db.service.ts`); cuando
   * exista, esto extiende a `OR countryId: professional.countryId` sin romper nada.
   */
  async findApplicableForCategory(
    professionalCategoryId: number,
  ): Promise<DocumentTypeWithCategory[]> {
    return this.prisma.extended.professionalDocumentTypes.findMany({
      include: documentTypeWithCategoryInclude,
      where: {
        isActive: true,
        countryId: null,
        OR: [{ professionalCategoryId: null }, { professionalCategoryId }],
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async create(
    data: Prisma.ProfessionalDocumentTypesUncheckedCreateInput,
  ): Promise<DocumentTypeWithCategory> {
    return this.prisma.extended.professionalDocumentTypes.create({
      data,
      include: documentTypeWithCategoryInclude,
    });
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

  async update(
    id: number,
    data: Prisma.ProfessionalDocumentTypesUncheckedUpdateInput,
  ): Promise<DocumentTypeWithCategory> {
    return this.prisma.extended.professionalDocumentTypes.update({
      where: { id },
      data,
      include: documentTypeWithCategoryInclude,
    });
  }
}
