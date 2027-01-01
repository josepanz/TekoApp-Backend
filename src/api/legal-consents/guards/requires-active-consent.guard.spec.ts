import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { LegalDocumentType } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import { RequiresActiveConsentGuard } from './requires-active-consent.guard';
import { LegalConsentsDbService } from '@modules/legal-consents-db/services/legal-consents-db.service';

const mockGetAllAndOverride = jest.fn();
const mockHasActiveConsent = jest.fn();
const mockFindActiveVersionByType = jest.fn();
let userContentLiabilityRequired = true;

function buildContext(userId = 1): ExecutionContext {
  const request = { user: { id: userId } };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => jest.fn(),
    getClass: () => jest.fn(),
  } as unknown as ExecutionContext;
}

describe('RequiresActiveConsentGuard', () => {
  let guard: RequiresActiveConsentGuard;

  beforeEach(() => {
    jest.clearAllMocks();
    const reflector = {
      getAllAndOverride: mockGetAllAndOverride,
    } as unknown as Reflector;
    const legalConsentsDb = {
      hasActiveConsent: mockHasActiveConsent,
      findActiveVersionByType: mockFindActiveVersionByType,
    } as unknown as LegalConsentsDbService;
    userContentLiabilityRequired = true;
    mockFindActiveVersionByType.mockResolvedValue({ id: 1 });
    guard = new RequiresActiveConsentGuard(reflector, legalConsentsDb, {
      get consents() {
        return { userContentLiabilityRequired };
      },
    } as never);
  });

  describe('USER_CONTENT_LIABILITY_DISCLAIMER', () => {
    it('bloquea con CONSENT_REQUIRED si está exigido, hay versión publicada y el usuario no aceptó', async () => {
      // Arrange
      mockGetAllAndOverride.mockReturnValue(
        LegalDocumentType.USER_CONTENT_LIABILITY_DISCLAIMER,
      );
      mockHasActiveConsent.mockResolvedValue(false);

      // Act & Assert
      await expect(guard.canActivate(buildContext())).rejects.toMatchObject({
        response: { errorCode: 'CONSENT_REQUIRED' },
      });
    });

    it('deja pasar sin consultar consentimiento si el flag lo desactiva', async () => {
      // Arrange
      userContentLiabilityRequired = false;
      mockGetAllAndOverride.mockReturnValue(
        LegalDocumentType.USER_CONTENT_LIABILITY_DISCLAIMER,
      );

      // Act
      const result = await guard.canActivate(buildContext());

      // Assert
      expect(result).toBe(true);
      expect(mockHasActiveConsent).not.toHaveBeenCalled();
    });

    it('deja pasar si staff todavía no publicó ninguna versión activa', async () => {
      // Arrange
      mockGetAllAndOverride.mockReturnValue(
        LegalDocumentType.USER_CONTENT_LIABILITY_DISCLAIMER,
      );
      mockFindActiveVersionByType.mockResolvedValue(null);

      // Act
      const result = await guard.canActivate(buildContext());

      // Assert
      expect(result).toBe(true);
      expect(mockHasActiveConsent).not.toHaveBeenCalled();
    });
  });

  it('deja pasar el endpoint si no declara @RequiresActiveConsent', async () => {
    // Arrange
    mockGetAllAndOverride.mockReturnValue(undefined);

    // Act
    const result = await guard.canActivate(buildContext());

    // Assert
    expect(result).toBe(true);
    expect(mockHasActiveConsent).not.toHaveBeenCalled();
  });

  it('deja pasar si el usuario tiene consentimiento vigente para el documento requerido', async () => {
    // Arrange
    mockGetAllAndOverride.mockReturnValue(
      LegalDocumentType.IMAGE_USAGE_CONSENT,
    );
    mockHasActiveConsent.mockResolvedValue(true);

    // Act
    const result = await guard.canActivate(buildContext(7));

    // Assert
    expect(result).toBe(true);
    expect(mockHasActiveConsent).toHaveBeenCalledWith(
      7,
      LegalDocumentType.IMAGE_USAGE_CONSENT,
    );
  });

  it('bloquea con ForbiddenException (CONSENT_REQUIRED) si no hay consentimiento vigente', async () => {
    // Arrange
    mockGetAllAndOverride.mockReturnValue(
      LegalDocumentType.IMAGE_USAGE_CONSENT,
    );
    mockHasActiveConsent.mockResolvedValue(false);

    // Act & Assert
    await expect(guard.canActivate(buildContext(7))).rejects.toThrow(
      ForbiddenException,
    );
  });
});
