import { Test, TestingModule } from '@nestjs/testing';
import { AiDisclosureEntityType, LegalDocumentType } from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { PrismaPaginationUtil } from '@common/utils/prisma-pagination.util';
import { LegalConsentsDbService } from './legal-consents-db.service';

jest.mock('@common/utils/prisma-pagination.util');
// eslint-disable-next-line @typescript-eslint/unbound-method -- static method mockeado por jest.mock, nunca se invoca desatado de la clase
const mockPaginate = jest.mocked(PrismaPaginationUtil.paginate);

const mockLegalDocumentVersionsFindMany = jest.fn();
const mockLegalDocumentVersionsFindUnique = jest.fn();
const mockLegalDocumentVersionsFindFirst = jest.fn();
const mockUserConsentsCount = jest.fn();
const mockUserConsentsFindUnique = jest.fn();
const mockUserConsentsCreate = jest.fn();
const mockContentConsentGrantsFindFirst = jest.fn();
const mockContentConsentGrantsUpdate = jest.fn();
const mockContentConsentGrantsFindMany = jest.fn();
const mockDataRetentionPoliciesFindFirst = jest.fn();
const mockDataRetentionPoliciesUpdate = jest.fn();
const mockDataRetentionPoliciesCreate = jest.fn();
const mockTransaction = jest.fn();

const mockPrisma = {
  extended: {
    legalDocumentVersions: {
      findMany: mockLegalDocumentVersionsFindMany,
      findUnique: mockLegalDocumentVersionsFindUnique,
      findFirst: mockLegalDocumentVersionsFindFirst,
    },
    userConsents: {
      count: mockUserConsentsCount,
      findUnique: mockUserConsentsFindUnique,
      create: mockUserConsentsCreate,
    },
    contentConsentGrants: {
      findFirst: mockContentConsentGrantsFindFirst,
      update: mockContentConsentGrantsUpdate,
      findMany: mockContentConsentGrantsFindMany,
    },
    dataRetentionPolicies: {
      findFirst: mockDataRetentionPoliciesFindFirst,
      update: mockDataRetentionPoliciesUpdate,
      create: mockDataRetentionPoliciesCreate,
    },
  },
};

describe('LegalConsentsDbService', () => {
  let service: LegalConsentsDbService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LegalConsentsDbService,
        { provide: PrismaDatasource, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<LegalConsentsDbService>(LegalConsentsDbService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('hasActiveConsent', () => {
    it('debe retornar true cuando existe un consentimiento vigente para el tipo de documento', async () => {
      // Arrange
      mockUserConsentsCount.mockResolvedValue(1);

      // Act
      const result = await service.hasActiveConsent(
        5,
        LegalDocumentType.IMAGE_USAGE_CONSENT,
      );

      // Assert
      expect(result).toBe(true);
      expect(mockUserConsentsCount).toHaveBeenCalledWith({
        where: {
          userId: 5,
          legalDocumentVersion: {
            documentType: LegalDocumentType.IMAGE_USAGE_CONSENT,
            isActive: true,
            countryId: null,
          },
        },
      });
    });

    it('debe retornar false cuando no hay ningún consentimiento vigente', async () => {
      // Arrange
      mockUserConsentsCount.mockResolvedValue(0);

      // Act
      const result = await service.hasActiveConsent(
        5,
        LegalDocumentType.IMAGE_USAGE_CONSENT,
      );

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('findCurrentVersion', () => {
    it('sin país busca la versión internacional activa, ya publicada y más reciente', async () => {
      mockLegalDocumentVersionsFindFirst.mockResolvedValue(null);

      await service.findCurrentVersion(LegalDocumentType.PRIVACY_POLICY, null);

      expect(mockLegalDocumentVersionsFindFirst).toHaveBeenCalledWith({
        where: {
          documentType: LegalDocumentType.PRIVACY_POLICY,
          isActive: true,
          publishedAt: { lte: expect.any(Date) as Date },
          countryId: null,
        },
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      });
    });

    it('con país filtra por su código ISO2', async () => {
      mockLegalDocumentVersionsFindFirst.mockResolvedValue(null);

      await service.findCurrentVersion(LegalDocumentType.PRIVACY_POLICY, 'PY');

      expect(mockLegalDocumentVersionsFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            country: { iso2: 'PY' },
          }) as object,
        }),
      );
    });
  });

  describe('findPendingVersionsForUser', () => {
    it('debe buscar solo versiones activas, internacionales, sin consentimiento del usuario', async () => {
      // Arrange
      mockLegalDocumentVersionsFindMany.mockResolvedValue([]);

      // Act
      await service.findPendingVersionsForUser(5);

      // Assert
      expect(mockLegalDocumentVersionsFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            isActive: true,
            countryId: null,
            consents: { none: { userId: 5 } },
          },
        }),
      );
    });
  });

  describe('createConsent', () => {
    it('debe crear el UserConsents con los datos provistos', async () => {
      // Arrange
      const data = {
        userId: 5,
        legalDocumentVersionId: 10,
        ipAddress: '127.0.0.1',
        userAgent: 'jest',
        acceptanceHash: 'hash',
      };
      const created = { id: 1, ...data };
      mockUserConsentsCreate.mockResolvedValue(created);

      // Act
      const result = await service.createConsent(data);

      // Assert
      expect(result).toEqual(created);
      expect(mockUserConsentsCreate).toHaveBeenCalledWith({ data });
    });
  });

  describe('revokeContentGrant', () => {
    it('debe marcar revokedAt en el grant indicado', async () => {
      // Arrange
      mockContentConsentGrantsUpdate.mockResolvedValue({
        id: 1,
        revokedAt: new Date(),
      });

      // Act
      await service.revokeContentGrant(1);

      // Assert
      expect(mockContentConsentGrantsUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { revokedAt: expect.any(Date) as Date },
      });
    });
  });

  describe('findRetentionPolicy', () => {
    it('DEF-BE-080: debe buscar con findFirst por (countryId=null, contentType) por default (la clave compuesta no admite null)', async () => {
      // Arrange
      mockDataRetentionPoliciesFindFirst.mockResolvedValue(null);

      // Act
      await service.findRetentionPolicy(AiDisclosureEntityType.IMAGE);

      // Assert
      expect(mockDataRetentionPoliciesFindFirst).toHaveBeenCalledWith({
        where: { countryId: null, contentType: AiDisclosureEntityType.IMAGE },
      });
    });
  });

  describe('upsertRetentionPolicy', () => {
    const tx = {
      dataRetentionPolicies: {
        findFirst: mockDataRetentionPoliciesFindFirst,
        update: mockDataRetentionPoliciesUpdate,
        create: mockDataRetentionPoliciesCreate,
      },
    };

    beforeEach(() => {
      mockTransaction.mockImplementation((fn: (t: typeof tx) => unknown) =>
        Promise.resolve(fn(tx)),
      );
      (mockPrisma.extended as Record<string, unknown>).$transaction =
        mockTransaction;
    });

    it('DEF-BE-080: debe actualizar la fila existente sin país en vez de crear otra', async () => {
      // Arrange
      mockDataRetentionPoliciesFindFirst.mockResolvedValue({ id: 7 });
      mockDataRetentionPoliciesUpdate.mockResolvedValue({ id: 7 });

      // Act
      await service.upsertRetentionPolicy(null, AiDisclosureEntityType.IMAGE, {
        retentionDays: 30,
      });

      // Assert
      expect(mockDataRetentionPoliciesUpdate).toHaveBeenCalledWith({
        where: { id: 7 },
        data: { retentionDays: 30 },
      });
      expect(mockDataRetentionPoliciesCreate).not.toHaveBeenCalled();
    });

    it('DEF-BE-080: debe crear la política cuando no existe una para ese país y tipo', async () => {
      // Arrange
      mockDataRetentionPoliciesFindFirst.mockResolvedValue(null);
      mockDataRetentionPoliciesCreate.mockResolvedValue({ id: 8 });

      // Act
      await service.upsertRetentionPolicy(null, AiDisclosureEntityType.IMAGE, {
        requiresLegalHold: true,
      });

      // Assert
      expect(mockDataRetentionPoliciesCreate).toHaveBeenCalledWith({
        data: {
          countryId: null,
          contentType: AiDisclosureEntityType.IMAGE,
          requiresLegalHold: true,
        },
      });
      expect(mockDataRetentionPoliciesUpdate).not.toHaveBeenCalled();
    });
  });

  describe('findConsentsAuditPaginated', () => {
    it('arma el where anidado a partir de los filtros y excluye createdAt (la tabla no lo tiene)', async () => {
      // Arrange
      mockPaginate.mockResolvedValue({
        data: [],
        pagination: { total: 0, page: 1, pageSize: 10, totalPages: 0 },
      });
      const startDate = new Date('2026-01-01');
      const endDate = new Date('2026-01-31');

      // Act
      await service.findConsentsAuditPaginated(
        {
          documentType: LegalDocumentType.TERMS_OF_SERVICE,
          countryId: 1,
          userReferenceId: 'user-ref-1',
          startDate,
          endDate,
        },
        { page: 1, pageSize: 10, startDate, endDate },
      );

      // Assert
      expect(mockPaginate).toHaveBeenCalledWith(
        mockPrisma.extended.userConsents,
        { page: 1, pageSize: 10 },
        expect.objectContaining({
          where: {
            legalDocumentVersion: {
              documentType: LegalDocumentType.TERMS_OF_SERVICE,
              countryId: 1,
            },
            user: { referenceId: 'user-ref-1' },
            acceptedAt: { gte: startDate, lte: endDate },
          },
          defaultOrderByField: 'acceptedAt',
        }),
      );
    });
  });

  describe('findContentConsentGrantsAuditPaginated', () => {
    it('arma el where anidado a partir de los filtros (incluyendo revoked como filtro de revokedAt)', async () => {
      // Arrange
      mockPaginate.mockResolvedValue({
        data: [],
        pagination: { total: 0, page: 1, pageSize: 10, totalPages: 0 },
      });

      // Act
      await service.findContentConsentGrantsAuditPaginated(
        {
          contentType: AiDisclosureEntityType.IMAGE,
          revoked: false,
          uploaderReferenceId: 'user-ref-2',
        },
        { page: 1, pageSize: 10 },
      );

      // Assert
      expect(mockPaginate).toHaveBeenCalledWith(
        mockPrisma.extended.contentConsentGrants,
        { page: 1, pageSize: 10 },
        expect.objectContaining({
          where: {
            contentType: AiDisclosureEntityType.IMAGE,
            revokedAt: null,
            uploader: { referenceId: 'user-ref-2' },
          },
          defaultOrderByField: 'grantedAt',
        }),
      );
    });
  });
});
