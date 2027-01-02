import { Injectable } from '@nestjs/common';
import {
  DocumentReviewStatus,
  PortfolioReviewStatus,
  ProfessionalStatus,
  ServiceStatus,
} from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';

/** A qué registro pertenece una key de S3, resuelto SIEMPRE desde la DB (nunca desde la key). */
export type StorageKeyOwner =
  | {
      kind: 'professional-document';
      ownerUserId: number;
      /** Aprobado y de un tipo visible al cliente: lo ve cualquier usuario autenticado. */
      isPublic: boolean;
    }
  | {
      kind: 'portfolio-item';
      ownerUserId: number;
      /** Aprobado, visible y activo: lo ve cualquier usuario autenticado. */
      isPublic: boolean;
    }
  | { kind: 'avatar'; ownerUserId: number }
  | { kind: 'contract'; clientUserId: number; professionalUserId: number }
  | {
      kind: 'service-progress';
      clientUserId: number;
      professionalUserId: number | null;
      authorUserId: number;
    }
  | {
      kind: 'service-image';
      clientUserId: number | null;
      professionalUserId: number | null;
      status: ServiceStatus;
    };

/**
 * Resuelve qué registro referencia una key de S3. El orden es la prioridad de sensibilidad: si una
 * key figura en un documento/portafolio/avatar/contrato, solo rigen las reglas de ese registro, aunque
 * alguien la haya adjuntado también a un servicio o a una entrada de bitácora (key forjada).
 */
/** Forma de las keys que genera `POST /uploads/image` (16 hex + extensión opcional, sin carpetas). */
const ATTACHABLE_IMAGE_KEY = /^[0-9a-f]{16}(\.[A-Za-z0-9]{1,10})?$/;

@Injectable()
export class StorageAccessDbService {
  constructor(private readonly prisma: PrismaDatasource) {}

  /**
   * Keys de fotos que NO se pueden adjuntar a un servicio, a una entrada de bitácora o como evidencia
   * de una disputa: las que no
   * tienen la forma de una subida de `POST /uploads/image` o que ya referencia otro registro (el
   * acceso a un archivo se decide por el registro que lo referencia). `alreadyAttached` son las keys
   * que el mismo registro ya tenía y se pueden conservar.
   */
  async findNonAttachableImageKeys(
    keys: string[],
    alreadyAttached: string[] = [],
  ): Promise<string[]> {
    const rejected: string[] = [];
    for (const key of new Set(keys)) {
      if (alreadyAttached.includes(key)) continue;
      if (
        !ATTACHABLE_IMAGE_KEY.test(key) ||
        (await this.findOwnerByKey(key)) ||
        (await this.isDisputeEvidence(key))
      ) {
        rejected.push(key);
      }
    }
    return rejected;
  }

  /**
   * La evidencia de disputas no tiene reglas de acceso propias en `/uploads` (no decide dueño), pero
   * una key ya usada como evidencia tampoco se puede volver a adjuntar en otro registro.
   */
  private async isDisputeEvidence(key: string): Promise<boolean> {
    const count = await this.prisma.extended.paymentDisputes.count({
      where: { evidenceKeys: { has: key } },
    });
    return count > 0;
  }

  async findOwnerByKey(key: string): Promise<StorageKeyOwner | null> {
    const db = this.prisma.extended;

    const document = await db.professionalDocuments.findFirst({
      where: { fileKey: key },
      include: {
        professional: { select: { userId: true } },
        professionalDocumentType: { select: { isVisibleToClient: true } },
      },
    });
    if (document) {
      return {
        kind: 'professional-document',
        ownerUserId: document.professional.userId,
        isPublic:
          document.isActive &&
          document.status === DocumentReviewStatus.APPROVED &&
          document.professionalDocumentType.isVisibleToClient,
      };
    }

    const portfolio = await db.professionalPortfolioItems.findFirst({
      where: { fileKey: key },
      include: { professional: { select: { userId: true } } },
    });
    if (portfolio) {
      return {
        kind: 'portfolio-item',
        ownerUserId: portfolio.professional.userId,
        isPublic:
          portfolio.isActive &&
          portfolio.isVisible &&
          portfolio.status === PortfolioReviewStatus.APPROVED,
      };
    }

    const avatarOwner = await db.users.findFirst({
      where: { avatarKey: key },
      select: { id: true },
    });
    if (avatarOwner) return { kind: 'avatar', ownerUserId: avatarOwner.id };

    const contract = await db.contracts.findFirst({
      where: { pdfKey: key },
      select: {
        clientUserId: true,
        professional: { select: { userId: true } },
      },
    });
    if (contract) {
      return {
        kind: 'contract',
        clientUserId: contract.clientUserId,
        professionalUserId: contract.professional.userId,
      };
    }

    const progress = await db.serviceProgressEntries.findFirst({
      where: { images: { has: key } },
      select: {
        professional: { select: { userId: true } },
        service: {
          select: {
            userId: true,
            professional: { select: { userId: true } },
          },
        },
      },
    });
    if (progress) {
      return {
        kind: 'service-progress',
        clientUserId: progress.service.userId,
        professionalUserId: progress.service.professional?.userId ?? null,
        authorUserId: progress.professional.userId,
      };
    }

    const service = await db.services.findFirst({
      where: { images: { has: key } },
      select: {
        userId: true,
        status: true,
        professional: { select: { userId: true } },
      },
    });
    if (service) {
      return {
        kind: 'service-image',
        clientUserId: service.userId,
        professionalUserId: service.professional?.userId ?? null,
        status: service.status,
      };
    }

    return null;
  }

  /** ¿El usuario tiene un perfil profesional APPROVED y activo? (explora el marketplace). */
  async isOperatingProfessional(userId: number): Promise<boolean> {
    const professional = await this.prisma.extended.professionals.findUnique({
      where: { userId },
      select: { status: true, isActive: true },
    });
    return (
      !!professional &&
      professional.status === ProfessionalStatus.APPROVED &&
      professional.isActive
    );
  }
}
