import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AiDisclosureEntityType, LegalDocumentType } from '@prisma/client';
import { LegalConsentsService } from './legal-consents.service';
import { LegalConsentsDbService } from '@modules/legal-consents-db/services/legal-consents-db.service';

const mockFindVersionByReferenceId = jest.fn();
const mockFindConsentByUserAndVersion = jest.fn();
const mockCreateConsent = jest.fn();
const mockFindActiveContentGrantByReferenceId = jest.fn();
const mockFindRetentionPolicy = jest.fn();
const mockRevokeContentGrant = jest.fn();
const mockFindPendingVersionsForUser = jest.fn();
const mockFindCurrentVersion = jest.fn();
const mockFindConsentsAuditPaginated = jest.fn();
const mockFindContentConsentGrantsAuditPaginated = jest.fn();

describe('LegalConsentsService', () => {
  let service: LegalConsentsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LegalConsentsService,
        {
          provide: LegalConsentsDbService,
          useValue: {
            findVersionByReferenceId: mockFindVersionByReferenceId,
            findConsentByUserAndVersion: mockFindConsentByUserAndVersion,
            createConsent: mockCreateConsent,
            findActiveContentGrantByReferenceId:
              mockFindActiveContentGrantByReferenceId,
            findRetentionPolicy: mockFindRetentionPolicy,
            revokeContentGrant: mockRevokeContentGrant,
            findPendingVersionsForUser: mockFindPendingVersionsForUser,
            findCurrentVersion: mockFindCurrentVersion,
            findConsentsAuditPaginated: mockFindConsentsAuditPaginated,
            findContentConsentGrantsAuditPaginated:
              mockFindContentConsentGrantsAuditPaginated,
          },
        },
      ],
    }).compile();

    service = module.get<LegalConsentsService>(LegalConsentsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('findCurrentDocument', () => {
    const row = {
      id: 7,
      countryId: null,
      documentType: LegalDocumentType.PRIVACY_POLICY,
      version: '2.0',
      contentUrl: 'https://example.com/privacidad.pdf',
      publishedAt: new Date('2026-01-01T00:00:00Z'),
      createdBy: 'staff',
    };
    const publicView = {
      documentType: row.documentType,
      version: row.version,
      contentUrl: row.contentUrl,
      publishedAt: row.publishedAt,
    };

    it('prefiere la versión del país y devuelve solo los campos públicos', async () => {
      mockFindCurrentVersion.mockResolvedValue(row);

      await expect(
        service.findCurrentDocument(LegalDocumentType.PRIVACY_POLICY, 'PY'),
      ).resolves.toEqual(publicView);
      expect(mockFindCurrentVersion).toHaveBeenCalledTimes(1);
      expect(mockFindCurrentVersion).toHaveBeenCalledWith(
        LegalDocumentType.PRIVACY_POLICY,
        'PY',
      );
    });

    it('cae a la internacional cuando el país no tiene versión', async () => {
      mockFindCurrentVersion
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(row);

      await expect(
        service.findCurrentDocument(LegalDocumentType.PRIVACY_POLICY, 'PY'),
      ).resolves.toEqual(publicView);
      expect(mockFindCurrentVersion).toHaveBeenLastCalledWith(
        LegalDocumentType.PRIVACY_POLICY,
        null,
      );
    });

    it('sin país consulta solo la internacional y lanza 404 si no hay', async () => {
      mockFindCurrentVersion.mockResolvedValue(null);

      await expect(
        service.findCurrentDocument(LegalDocumentType.PRIVACY_POLICY),
      ).rejects.toThrow(NotFoundException);
      expect(mockFindCurrentVersion).toHaveBeenCalledTimes(1);
    });
  });

  describe('findPendingForUser', () => {
    it('debe retornar las versiones pendientes del usuario', async () => {
      // Arrange
      const pending = [
        { id: 1, documentType: LegalDocumentType.TERMS_OF_SERVICE },
      ];
      mockFindPendingVersionsForUser.mockResolvedValue(pending);

      // Act
      const result = await service.findPendingForUser(5);

      // Assert
      expect(result).toEqual(pending);
      expect(mockFindPendingVersionsForUser).toHaveBeenCalledWith(5);
    });
  });

  describe('acceptVersion', () => {
    const version = {
      id: 10,
      documentType: LegalDocumentType.TERMS_OF_SERVICE,
    };

    it('debe crear el consentimiento y devolverlo con la versión aceptada cuando existe y no fue aceptada antes', async () => {
      // Arrange
      mockFindVersionByReferenceId.mockResolvedValue(version);
      mockFindConsentByUserAndVersion.mockResolvedValue(null);
      const created = { id: 1, referenceId: 'ref-1' };
      mockCreateConsent.mockResolvedValue(created);

      // Act
      const result = await service.acceptVersion(
        5,
        'version-ref',
        '127.0.0.1',
        'jest-agent',
      );

      // Assert
      expect(result).toEqual({ ...created, legalDocumentVersion: version });
      expect(mockCreateConsent).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 5,
          legalDocumentVersionId: 10,
          ipAddress: '127.0.0.1',
          userAgent: 'jest-agent',
          acceptanceHash: expect.any(String) as string,
        }),
      );
    });

    it('debe lanzar NotFoundException si la versión no existe', async () => {
      // Arrange
      mockFindVersionByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.acceptVersion(5, 'version-ref', '127.0.0.1', 'jest-agent'),
      ).rejects.toThrow(NotFoundException);
      expect(mockCreateConsent).not.toHaveBeenCalled();
    });

    it('debe lanzar ConflictException si el usuario ya aceptó esa versión', async () => {
      // Arrange
      mockFindVersionByReferenceId.mockResolvedValue(version);
      mockFindConsentByUserAndVersion.mockResolvedValue({ id: 99 });

      // Act & Assert
      await expect(
        service.acceptVersion(5, 'version-ref', '127.0.0.1', 'jest-agent'),
      ).rejects.toThrow(ConflictException);
      expect(mockCreateConsent).not.toHaveBeenCalled();
    });
  });

  describe('revokeContentConsent', () => {
    const grant = {
      id: 1,
      uploaderUserId: 5,
      contentType: AiDisclosureEntityType.IMAGE,
    };

    it('debe revocar el grant cuando el dueño lo pide y no hay retención legal', async () => {
      // Arrange
      mockFindActiveContentGrantByReferenceId.mockResolvedValue(grant);
      mockFindRetentionPolicy.mockResolvedValue({ requiresLegalHold: false });

      // Act
      await service.revokeContentConsent(5, 'content-ref');

      // Assert
      expect(mockRevokeContentGrant).toHaveBeenCalledWith(1);
    });

    it('debe lanzar NotFoundException si no hay un grant vigente', async () => {
      // Arrange
      mockFindActiveContentGrantByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.revokeContentConsent(5, 'content-ref'),
      ).rejects.toThrow(NotFoundException);
    });

    it('DEF-BE-076: debe lanzar NotFoundException (no 409) si quien revoca no es el dueño del contenido', async () => {
      // Arrange
      mockFindActiveContentGrantByReferenceId.mockResolvedValue(grant);

      // Act & Assert
      await expect(
        service.revokeContentConsent(999, 'content-ref'),
      ).rejects.toThrow(NotFoundException);
      expect(mockRevokeContentGrant).not.toHaveBeenCalled();
    });

    it('debe lanzar ConflictException (LEGAL_HOLD_ACTIVE) si la política exige retención legal', async () => {
      // Arrange
      mockFindActiveContentGrantByReferenceId.mockResolvedValue(grant);
      mockFindRetentionPolicy.mockResolvedValue({ requiresLegalHold: true });

      // Act & Assert
      await expect(
        service.revokeContentConsent(5, 'content-ref'),
      ).rejects.toThrow(ConflictException);
      expect(mockRevokeContentGrant).not.toHaveBeenCalled();
    });
  });

  describe('findConsentsAuditPaginated', () => {
    it('debe mapear cada fila cruda al DTO de auditoría (con IP/hash/usuario)', async () => {
      // Arrange
      mockFindConsentsAuditPaginated.mockResolvedValue({
        data: [
          {
            referenceId: 'consent-1',
            acceptedAt: new Date('2026-01-01'),
            ipAddress: '127.0.0.1',
            userAgent: 'jest',
            acceptanceHash: 'hash',
            legalDocumentVersion: {
              referenceId: 'version-1',
              documentType: LegalDocumentType.TERMS_OF_SERVICE,
              countryId: null,
              version: '1.0.0',
              contentUrl: 'https://example.com/tos.pdf',
              publishedAt: new Date('2025-12-01'),
              isActive: true,
            },
            user: {
              referenceId: 'user-1',
              firstName: 'Ana',
              lastName: 'Gómez',
            },
          },
        ],
        pagination: { total: 1, page: 1, pageSize: 10, totalPages: 1 },
      });

      // Act
      const result = await service.findConsentsAuditPaginated({
        page: 1,
        pageSize: 10,
      });

      // Assert
      expect(result.data[0]).toEqual(
        expect.objectContaining({
          referenceId: 'consent-1',
          ipAddress: '127.0.0.1',
          acceptanceHash: 'hash',
          user: { referenceId: 'user-1', firstName: 'Ana', lastName: 'Gómez' },
        }),
      );
    });
  });

  describe('findContentConsentGrantsAuditPaginated', () => {
    it('debe mapear cada fila cruda al DTO de auditoría (con quién lo subió)', async () => {
      // Arrange
      mockFindContentConsentGrantsAuditPaginated.mockResolvedValue({
        data: [
          {
            referenceId: 'grant-1',
            contentType: AiDisclosureEntityType.IMAGE,
            contentReferenceId: 'content-1',
            usageScope: 'APP_INTERNAL_ONLY',
            grantedAt: new Date('2026-01-01'),
            revokedAt: null,
            uploader: {
              referenceId: 'user-1',
              firstName: 'Ana',
              lastName: 'Gómez',
            },
          },
        ],
        pagination: { total: 1, page: 1, pageSize: 10, totalPages: 1 },
      });

      // Act
      const result = await service.findContentConsentGrantsAuditPaginated({
        page: 1,
        pageSize: 10,
      });

      // Assert
      expect(result.data[0]).toEqual(
        expect.objectContaining({
          referenceId: 'grant-1',
          uploader: {
            referenceId: 'user-1',
            firstName: 'Ana',
            lastName: 'Gómez',
          },
        }),
      );
    });
  });
});
