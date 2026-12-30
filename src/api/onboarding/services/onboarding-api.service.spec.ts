import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { OnboardingApiService } from '@api/onboarding/services/onboarding-api.service';
import { OnboardingService } from '@modules/onboarding/services/onboarding.service';
import { CryptoHelper } from '@common/helpers/crypto-helpers';
import { OnboardingUserRequestDTO } from '@api/onboarding/dtos/request/onboarding-user.request.dto';
import { t } from '@common/i18n/i18n.helper';

// --- Mocks nivel módulo ---
const mockRegisterUser = jest.fn();

describe('OnboardingApiService', () => {
  let service: OnboardingApiService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OnboardingApiService,
        {
          provide: OnboardingService,
          useValue: {
            registerUser: mockRegisterUser,
          },
        },
      ],
    }).compile();

    service = module.get<OnboardingApiService>(OnboardingApiService);
  });

  afterEach(() => jest.clearAllMocks());

  // ==================== onboarding ====================
  describe('onboarding', () => {
    const encryptedPassword = 'dGVzdA=='; // base64 de "test"
    const encryptedConfirm = 'dGVzdA==';
    const decryptedPassword = 'MiContraseña123!';

    const dto: OnboardingUserRequestDTO = {
      firstName: 'Juan',
      lastName: 'Perez',
      email: 'juan@example.com',
      phoneNumber: '0981234567',
      password: encryptedPassword,
      confirmPassword: encryptedConfirm,
      acceptTerms: true,
    };

    it('debe registrar y responder la confirmación uniforme', async () => {
      // Arrange
      jest
        .spyOn(CryptoHelper, 'decrypt')
        .mockReturnValue(Buffer.from(decryptedPassword));
      mockRegisterUser.mockResolvedValue(undefined);

      // Act
      const result = await service.onboarding(dto);

      // Assert
      expect(mockRegisterUser).toHaveBeenCalledWith({
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        phoneNumber: dto.phoneNumber,
        password: decryptedPassword,
        acceptedTerms: dto.acceptTerms,
      });
      expect(result).toEqual({
        accepted: true,
        message: t('onboarding.CHECK_YOUR_EMAIL'),
      });
    });

    it('debe lanzar BadRequestException cuando las contraseñas desencriptadas no coinciden', async () => {
      // Arrange
      jest
        .spyOn(CryptoHelper, 'decrypt')
        .mockReturnValueOnce(Buffer.from('contraseña1'))
        .mockReturnValueOnce(Buffer.from('contraseña2'));

      // Act — guardar la promesa para reutilizarla en ambas aserciones
      const promise = service.onboarding(dto);

      // Assert
      await expect(promise).rejects.toThrow(BadRequestException);
      await expect(promise).rejects.toThrow('Las contraseñas no coinciden.');
      expect(mockRegisterUser).not.toHaveBeenCalled();
    });

    it('debe llamar a decrypt con algoritmo sha256 para ambas contraseñas', async () => {
      // Arrange
      const decryptSpy = jest
        .spyOn(CryptoHelper, 'decrypt')
        .mockReturnValue(Buffer.from(decryptedPassword));
      mockRegisterUser.mockResolvedValue(undefined);

      // Act
      await service.onboarding(dto);

      // Assert
      expect(decryptSpy).toHaveBeenCalledTimes(2);
      expect(decryptSpy).toHaveBeenCalledWith(dto.password, 'sha256');
      expect(decryptSpy).toHaveBeenCalledWith(dto.confirmPassword, 'sha256');
    });

    it('debe propagar errores del servicio de onboarding al llamador', async () => {
      // Arrange
      jest
        .spyOn(CryptoHelper, 'decrypt')
        .mockReturnValue(Buffer.from(decryptedPassword));
      const serviceError = new Error('Error interno del servicio');
      mockRegisterUser.mockRejectedValue(serviceError);

      // Act & Assert
      await expect(service.onboarding(dto)).rejects.toThrow(serviceError);
    });
  });
});
