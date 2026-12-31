import { Test, TestingModule } from '@nestjs/testing';

import { MfaThrottleRepository } from '@modules/auth/repositories';
import { AuthService } from '@modules/auth/services/auth.service';
import { MfaService } from '@modules/auth/services/mfa.service';
import { EmailService } from '@modules/email/services/email.service';
import { UserSessionsDbService } from '@modules/user-sessions-db/services/user-sessions-db.service';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { AuthMfaApiService } from './auth-mfa-api.service';

const mockStatus = jest.fn();
const mockEnroll = jest.fn();
const mockConfirm = jest.fn();
const mockFindEnabled = jest.fn();
const mockVerify = jest.fn();
const mockDisable = jest.fn();
const mockRegenerate = jest.fn();
const mockVerifyPassword = jest.fn();
const mockRegister = jest.fn();
const mockClear = jest.fn();
const mockFindUser = jest.fn();
const mockSendEmail = jest.fn();
const mockRevokeOthers = jest.fn();

const USER = { id: 10, email: 'user@test.com' };
const flush = () => new Promise((resolve) => setImmediate(resolve));
const sentTypes = () =>
  mockSendEmail.mock.calls.map((call: unknown[]) => call[1]);

describe('AuthMfaApiService', () => {
  let service: AuthMfaApiService;

  beforeEach(async () => {
    mockRegister.mockResolvedValue({ count: 1, retryAfterSeconds: 900 });
    mockFindUser.mockResolvedValue(USER);
    mockVerifyPassword.mockResolvedValue(true);
    mockFindEnabled.mockResolvedValue({ id: 1 });
    mockVerify.mockResolvedValue('TOTP');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthMfaApiService,
        {
          provide: MfaService,
          useValue: {
            status: mockStatus,
            enroll: mockEnroll,
            confirm: mockConfirm,
            findEnabled: mockFindEnabled,
            verify: mockVerify,
            disable: mockDisable,
            regenerateRecoveryCodes: mockRegenerate,
          },
        },
        {
          provide: AuthService,
          useValue: { verifyOwnPassword: mockVerifyPassword },
        },
        {
          provide: MfaThrottleRepository,
          useValue: { register: mockRegister, clear: mockClear },
        },
        { provide: UsersDBService, useValue: { findUserById: mockFindUser } },
        {
          provide: UserSessionsDbService,
          useValue: { revokeOthers: mockRevokeOthers },
        },
        { provide: EmailService, useValue: { sendEmailByType: mockSendEmail } },
      ],
    }).compile();
    service = module.get(AuthMfaApiService);
  });

  afterEach(() => jest.resetAllMocks());

  const disable = () =>
    service.disable(10, USER.email, { password: 'enc', code: '123456' });

  it('debe devolver el estado y dar el alta con la contraseña correcta', async () => {
    mockStatus.mockResolvedValue({ enabled: false });
    mockEnroll.mockResolvedValue({ secret: 'S' });

    await expect(service.status(10)).resolves.toEqual({ enabled: false });
    await expect(service.enroll(10, USER.email, 'enc')).resolves.toEqual({
      secret: 'S',
    });
    expect(mockVerifyPassword).toHaveBeenCalledWith(USER.email, 'enc');
    expect(mockClear).toHaveBeenCalledWith(10);
  });

  it('debe rechazar el alta con contraseña incorrecta y contar el fallo', async () => {
    mockVerifyPassword.mockResolvedValue(false);

    const error = (await service
      .enroll(10, USER.email, 'enc')
      .catch((e: unknown) => e)) as {
      getResponse: () => { errorCode: string };
    };

    expect(error.getResponse().errorCode).toBe('MFA_INVALID_CREDENTIALS');
    expect(mockEnroll).not.toHaveBeenCalled();
    expect(mockRegister).toHaveBeenCalledWith(10);
    expect(mockClear).not.toHaveBeenCalled();
  });

  it('no debe comprobar la contraseña pasados los 5 fallos', async () => {
    mockRegister.mockResolvedValue({ count: 6, retryAfterSeconds: 120 });

    await expect(service.enroll(10, USER.email, 'enc')).rejects.toMatchObject({
      status: 429,
    });
    expect(mockVerifyPassword).not.toHaveBeenCalled();
  });

  it.each([
    ['las demás sesiones', 'sid-actual', 'sid-actual'],
    ['todas si el token no tiene sid', undefined, ''],
  ])('debe cerrar %s al activar el MFA', async (_case, sid, kept) => {
    mockConfirm.mockResolvedValue(['a']);

    await service.confirm(10, '1', sid);

    expect(mockRevokeOthers).toHaveBeenCalledWith(10, kept, 'USER_REVOKED');
  });

  it('debe entregar los códigos aunque falle el cierre de sesiones', async () => {
    mockConfirm.mockResolvedValue(['a']);
    mockRevokeOthers.mockRejectedValue(new Error('db'));

    await expect(service.confirm(10, '1', 'sid')).resolves.toEqual({
      recoveryCodes: ['a'],
    });
  });

  it('no debe cerrar sesiones al regenerar los códigos ni al fallar la confirmación', async () => {
    mockRegenerate.mockResolvedValue(['b']);
    mockConfirm.mockRejectedValue(new Error('código'));

    await service.regenerateRecoveryCodes(10, '1');
    await expect(service.confirm(10, '1', 'sid')).rejects.toThrow('código');

    expect(mockRevokeOthers).not.toHaveBeenCalled();
  });

  it('debe entregar los códigos al confirmar y avisar por correo', async () => {
    mockConfirm.mockResolvedValue(['a']);

    await expect(service.confirm(10, '1', 'sid')).resolves.toEqual({
      recoveryCodes: ['a'],
    });
    await flush();

    expect(sentTypes()).toEqual(['MFA-ENABLED']);
    expect(mockClear).toHaveBeenCalledWith(10);
  });

  it('no debe borrar el contador cuando el intento falla', async () => {
    mockConfirm.mockRejectedValue(new Error('código'));

    await expect(service.confirm(10, '1', 'sid')).rejects.toThrow('código');
    expect(mockClear).not.toHaveBeenCalled();
  });

  it('debe responder 429 pasados los 5 fallos sin ejecutar la operación', async () => {
    mockRegister.mockResolvedValue({ count: 6, retryAfterSeconds: 120 });

    const error = (await service
      .regenerateRecoveryCodes(10, '1')
      .catch((e: unknown) => e)) as {
      getStatus: () => number;
      getResponse: () => object;
    };

    expect(error.getStatus()).toBe(429);
    expect(error.getResponse()).toMatchObject({
      errorCode: 'MFA_TOO_MANY_ATTEMPTS',
      details: { retryAfter: 120 },
    });
    expect(mockRegenerate).not.toHaveBeenCalled();
  });

  it('debe regenerar los códigos de recuperación', async () => {
    mockRegenerate.mockResolvedValue(['b']);

    await expect(service.regenerateRecoveryCodes(10, '1')).resolves.toEqual({
      recoveryCodes: ['b'],
    });
  });

  it('debe desactivar con contraseña y código válidos y avisar', async () => {
    await disable();
    await flush();

    expect(mockDisable).toHaveBeenCalledWith(1);
    expect(sentTypes()).toEqual(['MFA-DISABLED']);
  });

  it('debe avisar además cuando se desactiva con un código de recuperación', async () => {
    mockVerify.mockResolvedValue('RECOVERY_CODE');

    await disable();
    await flush();

    expect(sentTypes()).toEqual(['MFA-RECOVERY-CODE-USED', 'MFA-DISABLED']);
  });

  it.each([
    [
      'contraseña incorrecta',
      () => mockVerifyPassword.mockResolvedValue(false),
    ],
    ['código incorrecto', () => mockVerify.mockResolvedValue(null)],
    ['MFA sin activar', () => mockFindEnabled.mockResolvedValue(null)],
  ])('debe responder el mismo 400 con %s', async (_case, arrange) => {
    arrange();

    const error = (await disable().catch((e: unknown) => e)) as {
      getStatus: () => number;
      getResponse: () => { errorCode: string };
    };

    expect(error.getStatus()).toBe(400);
    expect(error.getResponse().errorCode).toBe('MFA_INVALID_CREDENTIALS');
    expect(mockDisable).not.toHaveBeenCalled();
  });

  it('no debe fallar la respuesta si el correo no se puede enviar', async () => {
    mockSendEmail.mockRejectedValue(new Error('smtp'));

    await expect(disable()).resolves.toBeUndefined();
    await flush();
  });
});
