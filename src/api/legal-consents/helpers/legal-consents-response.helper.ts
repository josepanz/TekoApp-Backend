import {
  ContentConsentGrants,
  DataRetentionPolicies,
  LegalDocumentVersions,
  UserConsents,
  Users,
} from '@prisma/client';
import { UserConsentResponseDTO } from '../dtos/response/user-consent.response.dto';
import { ContentConsentGrantResponseDTO } from '../dtos/response/content-consent-grant.response.dto';
import { DataConsentsHistoryResponseDTO } from '../dtos/response/data-consents-history.response.dto';
import { RetentionPolicyResponseDTO } from '../dtos/response/retention-policy.response.dto';
import { UserConsentAuditResponseDTO } from '../dtos/response/user-consent-audit.response.dto';
import { LegalDocumentVersionResponseDTO } from '../dtos/response/legal-document-version.response.dto';
import { ContentConsentGrantAuditResponseDTO } from '../dtos/response/content-consent-grant-audit.response.dto';

type UserSummary = Pick<Users, 'referenceId' | 'firstName' | 'lastName'>;

/** Versión de documento legal: sale su `referenceId`, nunca la PK. */
export function mapVersionToResponse(
  version: LegalDocumentVersions,
): LegalDocumentVersionResponseDTO {
  return {
    referenceId: version.referenceId,
    documentType: version.documentType,
    countryId: version.countryId,
    version: version.version,
    contentUrl: version.contentUrl,
    publishedAt: version.publishedAt,
    isActive: version.isActive,
  };
}

export function mapVersionsToResponse(
  versions: LegalDocumentVersions[],
): LegalDocumentVersionResponseDTO[] {
  return versions.map(mapVersionToResponse);
}

/** Aceptación propia: sin PK ni ids internos de usuario o versión. */
export function mapUserConsentToResponse(
  consent: UserConsents & { legalDocumentVersion: LegalDocumentVersions },
): UserConsentResponseDTO {
  return {
    referenceId: consent.referenceId,
    acceptedAt: consent.acceptedAt,
    legalDocumentVersion: mapVersionToResponse(consent.legalDocumentVersion),
  };
}

export function mapContentConsentGrantToResponse(
  grant: ContentConsentGrants,
): ContentConsentGrantResponseDTO {
  return {
    referenceId: grant.referenceId,
    contentType: grant.contentType,
    contentReferenceId: grant.contentReferenceId,
    usageScope: grant.usageScope,
    grantedAt: grant.grantedAt,
    revokedAt: grant.revokedAt,
  };
}

export function mapDataConsentsHistoryToResponse(history: {
  consents: (UserConsents & { legalDocumentVersion: LegalDocumentVersions })[];
  contentGrants: ContentConsentGrants[];
}): DataConsentsHistoryResponseDTO {
  return {
    consents: history.consents.map(mapUserConsentToResponse),
    contentGrants: history.contentGrants.map(mapContentConsentGrantToResponse),
  };
}

export function mapRetentionPolicyToResponse(
  policy: DataRetentionPolicies,
): RetentionPolicyResponseDTO {
  return {
    referenceId: policy.referenceId,
    countryId: policy.countryId,
    contentType: policy.contentType,
    retentionDays: policy.retentionDays,
    allowsUserDeletion: policy.allowsUserDeletion,
    requiresLegalHold: policy.requiresLegalHold,
  };
}

// Mapeo explícito (no cast crudo) porque este DTO expone campos sensibles (IP, user-agent, hash de
// aceptación) — controlar a mano exactamente qué sale, ver openspec/decisions.md, Fase 0006 (ext).
export function mapUserConsentAuditToResponse(
  consent: UserConsents & {
    legalDocumentVersion: LegalDocumentVersions;
    user: UserSummary;
  },
): UserConsentAuditResponseDTO {
  return {
    referenceId: consent.referenceId,
    acceptedAt: consent.acceptedAt,
    legalDocumentVersion: mapVersionToResponse(consent.legalDocumentVersion),
    user: {
      referenceId: consent.user.referenceId,
      firstName: consent.user.firstName,
      lastName: consent.user.lastName,
    },
    ipAddress: consent.ipAddress,
    userAgent: consent.userAgent,
    acceptanceHash: consent.acceptanceHash,
  };
}

export function mapUserConsentsAuditToResponse(
  consents: (UserConsents & {
    legalDocumentVersion: LegalDocumentVersions;
    user: UserSummary;
  })[],
): UserConsentAuditResponseDTO[] {
  return consents.map(mapUserConsentAuditToResponse);
}

export function mapContentConsentGrantAuditToResponse(
  grant: ContentConsentGrants & { uploader: UserSummary },
): ContentConsentGrantAuditResponseDTO {
  return {
    referenceId: grant.referenceId,
    contentType: grant.contentType,
    contentReferenceId: grant.contentReferenceId,
    usageScope: grant.usageScope,
    grantedAt: grant.grantedAt,
    revokedAt: grant.revokedAt,
    uploader: {
      referenceId: grant.uploader.referenceId,
      firstName: grant.uploader.firstName,
      lastName: grant.uploader.lastName,
    },
  };
}

export function mapContentConsentGrantsAuditToResponse(
  grants: (ContentConsentGrants & { uploader: UserSummary })[],
): ContentConsentGrantAuditResponseDTO[] {
  return grants.map(mapContentConsentGrantAuditToResponse);
}
