import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { Prisma, UserStatus, UserProfileStatus, Users } from '@prisma/client';

import { OnboardingService } from './onboarding.service';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { AuthPasswordService } from '@modules/auth/services/auth-password.service';
import { EmailService } from '@modules/email/services/email.service';
import { EmailQuotaService } from '@modules/email/services/email-quota.service';
import { EmailRulesService } from '@modules/email-rules/services/email-rules.service';
import { EmailTypeEnum } from '@modules/email/enum/email-type.enum';
import { PrismaErrorCodes } from '@common/enum/prisma-error-codes.enum';

// ─── Mocks de dependencias ────────────────────────────────────────────────────

const mockUsersCreate = jest.fn();
const mockCreateOrUpdatePassword = jest.fn();
const mockSendEmailByType = jest.fn();
const mockFindByEmail = jest.fn();
const mockHashPassword = jest.fn();
const mockTryAcquire = jest.fn();
const mockIsAllowed = jest.fn();

// ─── Fixture de usuario creado ────────────────────────────────────────────────

const createdUser = {
  id: 1,
  referenceId: 'ref-new-001',
  email: 'nuevo@test.com',
  firstName: 'Luis',
  lastName: 'Rodriguez',
  status: UserStatus.PENDING_VERIFICATION,
  profileStatus: UserProfileStatus.DOCUMENT_PENDING,
  isEmployee: false,
  isLdap: false,
  phoneNumber: '+595 981 000 000',
  documentNumber: null,
  documentTypeId: 1,
  accessLevelId: null,
  lastLogin: null,
  acceptedTermsAt: new Date(),
  unverifiedEmail: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  createdBy: 'nuevo@test.com',
  lastChangedBy: null,
  lastChangedAt: null,
  changedReason: null,
} as unknown as Users;

const registerPayload = {
  firstName: 'Luis',
  lastName: 'Rodriguez',
  email: 'nuevo@test.com',
  phoneNumber: '+595 981 000 000',
  password: 'Password_plano1!',
  acceptedTerms: true,
};

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('OnboardingService', () => {
  let service: OnboardingService;

  beforeEach(async () => {
    mockIsAllowed.mockResolvedValue(true);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OnboardingService,
        { provide: EmailRulesService, useValue: { isAllowed: mockIsAllowed } },
        {
          provide: UsersDBService,
          useValue: {
            create: mockUsersCreate,
            findByEmail: mockFindByEmail,
          },
        },
        {
          provide: AuthPasswordService,
          useValue: {
            createOrUpdatePassword: mockCreateOrUpdatePassword,
            hashPassword: mockHashPassword,
          },
        },
        {
          provide: EmailService,
          useValue: {
            sendEmailByType: mockSendEmailByType,
          },
        },
        {
          provide: EmailQuotaService,
          useValue: { tryAcquire: mockTryAcquire },
        },
      ],
    }).compile();

    service = module.get<OnboardingService>(OnboardingService);
  });

  afterEach(() => jest.clearAllMocks());

  // ──────────────────────────────────────────────────────────────────────────
  // registerUser
  // ──────────────────────────────────────────────────────────────────────────

  describe('registerUser', () => {
    it('debe registrar el usuario, crear contraseña y disparar email de verificación', async () => {
      // Arrange
      mockUsersCreate.mockResolvedValue(createdUser);
      mockCreateOrUpdatePassword.mockResolvedValue(undefined);
      mockSendEmailByType.mockResolvedValue(undefined);

      // Act
      const result = await service.registerUser(registerPayload);

      // Assert
      expect(result).toBeUndefined();
      expect(mockUsersCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Luis',
          lastName: 'Rodriguez',
          email: 'nuevo@test.com',
          phoneNumber: '+595 981 000 000',
          status: UserStatus.PENDING_VERIFICATION,
          profileStatus: UserProfileStatus.DOCUMENT_PENDING,
          isEmployee: false,
          isLdap: false,
          createdBy: 'nuevo@test.com',
        }),
      );
      expect(mockCreateOrUpdatePassword).toHaveBeenCalledWith(
        1,
        'Password_plano1!',
      );
    });

    it('debe disparar el email de verificación de forma asíncrona sin bloquear el flujo', async () => {
      // Arrange
      mockUsersCreate.mockResolvedValue(createdUser);
      mockCreateOrUpdatePassword.mockResolvedValue(undefined);
      // El email puede resolverse de forma diferida
      mockSendEmailByType.mockResolvedValue(undefined);

      // Act
      await service.registerUser(registerPayload);

      // Assert: el resultado se retorna independientemente del email
      // El email se invoca en void — puede que no sea awaited, así que verificamos con un pequeño flush
      await Promise.resolve();
      expect(mockSendEmailByType).toHaveBeenCalledWith(
        'nuevo@test.com',
        EmailTypeEnum.VERIFICATION,
        createdUser,
      );
    });

    it('debe registrar con acceptedTermsAt null cuando acceptedTerms es false', async () => {
      // Arrange
      mockUsersCreate.mockResolvedValue({
        ...createdUser,
        acceptedTermsAt: null,
      });
      mockCreateOrUpdatePassword.mockResolvedValue(undefined);
      mockSendEmailByType.mockResolvedValue(undefined);

      // Act
      await service.registerUser({ ...registerPayload, acceptedTerms: false });

      // Assert
      expect(mockUsersCreate).toHaveBeenCalledWith(
        expect.objectContaining({ acceptedTermsAt: null }),
      );
    });

    describe('cuando el correo ya está registrado', () => {
      const duplicate = () =>
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: PrismaErrorCodes.UniqueConstraintFailed,
          clientVersion: '5.0.0',
        });
      const flush = () => new Promise((resolve) => setImmediate(resolve));

      it('debe terminar sin error, sin tocar la cuenta y avisando al dueño', async () => {
        mockUsersCreate.mockRejectedValue(duplicate());
        mockFindByEmail.mockResolvedValue(createdUser);
        mockTryAcquire.mockResolvedValue(true);
        mockSendEmailByType.mockResolvedValue(undefined);

        await expect(
          service.registerUser(registerPayload),
        ).resolves.toBeUndefined();
        await flush();

        expect(mockCreateOrUpdatePassword).not.toHaveBeenCalled();
        expect(mockHashPassword).toHaveBeenCalledWith('Password_plano1!');
        expect(mockSendEmailByType).toHaveBeenCalledWith(
          'nuevo@test.com',
          EmailTypeEnum.REGISTRATION_ATTEMPT,
          createdUser,
        );
      });

      it('no debe enviar el aviso si la dirección superó su cupo', async () => {
        mockUsersCreate.mockRejectedValue(duplicate());
        mockTryAcquire.mockResolvedValue(false);

        await service.registerUser(registerPayload);
        await flush();

        expect(mockSendEmailByType).not.toHaveBeenCalled();
      });

      it('no debe propagar un fallo al enviar el aviso', async () => {
        mockUsersCreate.mockRejectedValue(duplicate());
        mockTryAcquire.mockRejectedValue(new Error('redis'));

        await expect(
          service.registerUser(registerPayload),
        ).resolves.toBeUndefined();
        await flush();
      });
    });

    it('debe rechazar una contraseña débil antes de consultar si el correo existe', async () => {
      await expect(
        service.registerUser({ ...registerPayload, password: 'corta' }),
      ).rejects.toThrow(BadRequestException);
      expect(mockUsersCreate).not.toHaveBeenCalled();
    });

    it('debe propagar errores no relacionados con unicidad sin transformarlos', async () => {
      // Arrange
      const genericError = new Error('DB connection lost');
      mockUsersCreate.mockRejectedValue(genericError);

      // Act & Assert
      await expect(service.registerUser(registerPayload)).rejects.toThrow(
        'DB connection lost',
      );
    });
  });

  describe('reglas de email', () => {
    it('debe terminar sin crear la cuenta ni mandar correo si el email se rechaza', async () => {
      mockIsAllowed.mockResolvedValue(false);

      await expect(
        service.registerUser(registerPayload),
      ).resolves.toBeUndefined();

      expect(mockUsersCreate).not.toHaveBeenCalled();
      expect(mockSendEmailByType).not.toHaveBeenCalled();
      expect(mockHashPassword).toHaveBeenCalledWith(registerPayload.password);
      expect(mockIsAllowed).toHaveBeenCalledWith(
        registerPayload.email,
        'onboarding',
      );
    });
  });
});
