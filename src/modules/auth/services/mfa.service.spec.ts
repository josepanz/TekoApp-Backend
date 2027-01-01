import { Test, TestingModule } from '@nestjs/testing';
import { randomBytes } from 'crypto';
import { UserMfa } from '@prisma/client';

import { APP_CONFIG } from '@core/config/config-loader';
import { MfaCryptoHelper } from '@modules/auth/helpers/mfa-crypto.helper';
import { TotpHelper } from '@modules/auth/helpers/totp.helper';
import { UserMfaDbService } from '@modules/user-mfa-db/services/user-mfa-db.service';
import { MfaService } from './mfa.service';

const mockFindByUserId = jest.fn();
const mockCountUnused = jest.fn();
const mockSavePending = jest.fn();
const mockEnable = jest.fn();
const mockReplaceCodes = jest.fn();
const mockAdvanceStep = jest.fn();
const mockConsumeCode = jest.fn();
const mockDelete = jest.fn();
const mockReplaceSecret = jest.fn();
const mockFindSecrets = jest.fn();
const mockCountStale = jest.fn();

const KEY = randomBytes(32);
const SECRET = randomBytes(20);
const authentication: {
  mfaEncryptionKey?: string;
  mfaPreviousEncryptionKeys?: string[];
} = {};

const buildMfa = (override: Partial<UserMfa> = {}): UserMfa =>
  ({
    id: 1,
    userId: 10,
    secretEncrypted: MfaCryptoHelper.encrypt(SECRET, KEY),
    enabledAt: new Date(),
    lastUsedStep: null,
    ...override,
  }) as UserMfa;

const currentCode = () =>
  TotpHelper.generate(SECRET, TotpHelper.stepAt(Date.now()));
const wrongCode = () => (currentCode() === '000000' ? '111111' : '000000');

describe('MfaService', () => {
  let service: MfaService;

  beforeEach(async () => {
    authentication.mfaEncryptionKey = KEY.toString('base64');
    authentication.mfaPreviousEncryptionKeys = [];
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MfaService,
        {
          provide: UserMfaDbService,
          useValue: {
            findByUserId: mockFindByUserId,
            countUnusedRecoveryCodes: mockCountUnused,
            savePending: mockSavePending,
            enable: mockEnable,
            replaceRecoveryCodes: mockReplaceCodes,
            advanceStep: mockAdvanceStep,
            consumeRecoveryCode: mockConsumeCode,
            delete: mockDelete,
            replaceSecret: mockReplaceSecret,
            findSecrets: mockFindSecrets,
            countStaleRecoveryCodeOwners: mockCountStale,
          },
        },
        { provide: APP_CONFIG.KEY, useValue: { authentication } },
      ],
    }).compile();
    service = module.get(MfaService);
  });

  afterEach(() => jest.resetAllMocks());

  const errorCodeOf = async (promise: Promise<unknown>) => {
    const error = (await promise.catch((e: unknown) => e)) as {
      getStatus: () => number;
      getResponse: () => { errorCode: string };
    };
    return [error.getStatus(), error.getResponse().errorCode];
  };

  it('debe informar desactivado cuando no hay MFA o el alta está pendiente', async () => {
    mockFindByUserId.mockResolvedValue(buildMfa({ enabledAt: null }));

    await expect(service.status(10)).resolves.toEqual({
      enabled: false,
      enabledAt: null,
      recoveryCodesRemaining: 0,
    });
  });

  it('debe informar la fecha de alta y los códigos restantes', async () => {
    const mfa = buildMfa();
    mockFindByUserId.mockResolvedValue(mfa);
    mockCountUnused.mockResolvedValue(8);

    await expect(service.status(10)).resolves.toEqual({
      enabled: true,
      enabledAt: mfa.enabledAt,
      recoveryCodesRemaining: 8,
    });
  });

  it('debe guardar el secreto cifrado y devolver la URI otpauth', async () => {
    mockSavePending.mockResolvedValue(true);

    const { secret, otpauthUri } = await service.enroll(10, 'a+b@test.com');

    const stored = (mockSavePending.mock.calls[0] as [number, string])[1];
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(stored).not.toContain(secret);
    expect(
      TotpHelper.base32Encode(MfaCryptoHelper.decrypt(stored, [KEY])),
    ).toBe(secret);
    expect(otpauthUri).toBe(
      `otpauth://totp/TekoApp:a%2Bb%40test.com?secret=${secret}&issuer=TekoApp`,
    );
  });

  it('debe responder 409 al dar de alta con el MFA ya activo', async () => {
    mockSavePending.mockResolvedValue(false);

    await expect(errorCodeOf(service.enroll(10, 'a@b.com'))).resolves.toEqual([
      409,
      'MFA_ALREADY_ENABLED',
    ]);
  });

  it('debe activar con un código válido y devolver 10 códigos guardados como hash', async () => {
    mockFindByUserId.mockResolvedValue(buildMfa({ enabledAt: null }));
    mockEnable.mockResolvedValue(true);

    const codes = await service.confirm(10, currentCode());

    const { codeHashes } = (
      mockEnable.mock.calls[0] as [{ codeHashes: string[] }]
    )[0];
    expect(codes).toHaveLength(10);
    expect(codeHashes).toEqual(
      codes.map((c) => MfaCryptoHelper.hashRecoveryCode(c, KEY)),
    );
  });

  it('debe responder 400 al confirmar con un código incorrecto', async () => {
    mockFindByUserId.mockResolvedValue(buildMfa({ enabledAt: null }));

    await expect(
      errorCodeOf(service.confirm(10, wrongCode())),
    ).resolves.toEqual([400, 'MFA_INVALID_CODE']);
    expect(mockEnable).not.toHaveBeenCalled();
  });

  it.each([
    ['sin alta', null],
    ['ya activo', buildMfa()],
  ])('debe responder 409 al confirmar %s', async (_case, mfa) => {
    mockFindByUserId.mockResolvedValue(mfa);

    await expect(
      errorCodeOf(service.confirm(10, currentCode())),
    ).resolves.toEqual([409, 'MFA_NOT_PENDING']);
  });

  it('debe responder 409 si el alta cambió mientras se confirmaba', async () => {
    mockFindByUserId.mockResolvedValue(buildMfa({ enabledAt: null }));
    mockEnable.mockResolvedValue(false);

    await expect(
      errorCodeOf(service.confirm(10, currentCode())),
    ).resolves.toEqual([409, 'MFA_NOT_PENDING']);
  });

  it('debe aceptar el TOTP vigente y avanzar el paso usado', async () => {
    mockAdvanceStep.mockResolvedValue(true);

    await expect(
      service.verify(buildMfa(), { code: currentCode() }, 'a@b.com'),
    ).resolves.toBe('TOTP');
  });

  it('debe rechazar un TOTP ya usado, también si otro pedido lo usó recién', async () => {
    mockAdvanceStep.mockResolvedValue(false);
    const used = buildMfa({
      lastUsedStep: TotpHelper.stepAt(Date.now()) + 1,
    });

    await expect(
      service.verify(used, { code: currentCode() }, 'a'),
    ).resolves.toBeNull();
    expect(mockAdvanceStep).not.toHaveBeenCalled();
    await expect(
      service.verify(buildMfa(), { code: currentCode() }, 'a'),
    ).resolves.toBeNull();
  });

  it('debe rechazar un pedido sin código', async () => {
    await expect(service.verify(buildMfa(), {}, 'a')).resolves.toBeNull();
  });

  it('debe consumir un código de recuperación por su hash', async () => {
    mockConsumeCode.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const factor = { recoveryCode: 'ABCDE-FGHIJ' };

    await expect(service.verify(buildMfa(), factor, 'a@b.com')).resolves.toBe(
      'RECOVERY_CODE',
    );
    await expect(
      service.verify(buildMfa(), factor, 'a@b.com'),
    ).resolves.toBeNull();
    expect(mockConsumeCode).toHaveBeenCalledWith(
      1,
      [MfaCryptoHelper.hashRecoveryCode('abcdefghij', KEY)],
      'a@b.com',
    );
  });

  it('debe regenerar los códigos solo con un TOTP válido', async () => {
    mockFindByUserId.mockResolvedValue(buildMfa());
    mockAdvanceStep.mockResolvedValue(true);

    await expect(
      errorCodeOf(service.regenerateRecoveryCodes(10, wrongCode())),
    ).resolves.toEqual([400, 'MFA_INVALID_CODE']);
    const codes = await service.regenerateRecoveryCodes(10, currentCode());

    expect(codes).toHaveLength(10);
    expect(mockReplaceCodes).toHaveBeenCalledTimes(1);
  });

  it('debe responder 409 al regenerar sin MFA activo', async () => {
    mockFindByUserId.mockResolvedValue(null);

    await expect(
      errorCodeOf(service.regenerateRecoveryCodes(10, '123456')),
    ).resolves.toEqual([409, 'MFA_NOT_ENABLED']);
  });

  it('debe borrar la configuración al desactivar', async () => {
    await service.disable(1);

    expect(mockDelete).toHaveBeenCalledWith(1);
  });

  it.each([
    ['alta', () => service.enroll(10, 'a@b.com')],
    ['confirmación', () => service.confirm(10, '123456')],
    ['regeneración', () => service.regenerateRecoveryCodes(10, '123456')],
    ['verificación', () => service.verify(buildMfa(), { code: '1' }, 'a')],
  ])(
    'debe responder 503 MFA_UNAVAILABLE en %s sin clave configurada',
    async (_case, run) => {
      authentication.mfaEncryptionKey = undefined;

      await expect(errorCodeOf(run())).resolves.toEqual([
        503,
        'MFA_UNAVAILABLE',
      ]);
    },
  );

  describe('rotación de la clave', () => {
    const NEXT = randomBytes(32);
    const legacySecret = () =>
      MfaCryptoHelper.encrypt(SECRET, KEY).split(':')[1];

    beforeEach(() => {
      authentication.mfaEncryptionKey = NEXT.toString('base64');
      authentication.mfaPreviousEncryptionKeys = [KEY.toString('base64')];
      mockReplaceSecret.mockResolvedValue(true);
    });

    it('debe aceptar el código de un secreto anterior y recifrarlo con la clave vigente', async () => {
      mockAdvanceStep.mockResolvedValue(true);
      const mfa = buildMfa({ secretEncrypted: legacySecret() });

      await expect(
        service.verify(mfa, { code: currentCode() }, 'ref'),
      ).resolves.toBe('TOTP');

      const [, expected, next] = mockReplaceSecret.mock.calls[0] as string[];
      expect(expected).toBe(mfa.secretEncrypted);
      expect(MfaCryptoHelper.isStale(next, NEXT)).toBe(false);
      expect(MfaCryptoHelper.decrypt(next, [NEXT])).toEqual(SECRET);
    });

    it('no debe recifrar si el código es incorrecto', async () => {
      await expect(
        service.verify(buildMfa(), { code: wrongCode() }, 'ref'),
      ).resolves.toBeNull();

      expect(mockReplaceSecret).not.toHaveBeenCalled();
    });

    it('debe dejar entrar aunque el recifrado falle', async () => {
      mockAdvanceStep.mockResolvedValue(true);
      mockReplaceSecret.mockRejectedValue(new Error('base caída'));

      await expect(
        service.verify(buildMfa(), { code: currentCode() }, 'ref'),
      ).resolves.toBe('TOTP');
    });

    it('debe buscar el código de recuperación con la clave vigente y las anteriores', async () => {
      mockConsumeCode.mockResolvedValue(true);

      await service.verify(buildMfa(), { recoveryCode: 'abcde-fghij' }, 'ref');

      expect(mockConsumeCode).toHaveBeenCalledWith(
        1,
        [
          MfaCryptoHelper.hashRecoveryCode('abcde-fghij', NEXT),
          MfaCryptoHelper.hashRecoveryCode('abcde-fghij', KEY),
        ],
        'ref',
      );
    });

    it('debe recifrar solo lo desactualizado y contar lo que no se puede descifrar', async () => {
      mockFindSecrets.mockResolvedValue([
        { id: 1, secretEncrypted: legacySecret() },
        { id: 2, secretEncrypted: MfaCryptoHelper.encrypt(SECRET, NEXT) },
        {
          id: 3,
          secretEncrypted: MfaCryptoHelper.encrypt(SECRET, randomBytes(32)),
        },
      ]);
      mockCountStale.mockResolvedValue(2);

      await expect(service.reencryptAll()).resolves.toEqual({
        scanned: 3,
        reencrypted: 1,
        failed: 1,
        staleRecoveryCodeAccounts: 2,
      });
      expect(mockReplaceSecret).toHaveBeenCalledTimes(1);
    });

    it('debe recorrer la tabla en lotes', async () => {
      const row = { secretEncrypted: MfaCryptoHelper.encrypt(SECRET, NEXT) };
      mockFindSecrets
        .mockResolvedValueOnce(
          Array.from({ length: 100 }, (_, i) => ({ ...row, id: i + 1 })),
        )
        .mockResolvedValueOnce([]);

      await service.reencryptAll();

      expect(mockFindSecrets).toHaveBeenLastCalledWith(100, 100);
    });
  });
});
