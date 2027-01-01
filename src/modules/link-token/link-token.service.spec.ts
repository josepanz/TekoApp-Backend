/**
 * Suite: LinkTokenService (links de un solo uso, formatos jwt y opaco)
 * Casos: CP-BE-AUTH-065 (ver test/qa/casos/CP-AUTH.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: Redis en memoria (doble de prueba) y par RSA generado en el test
 * Trazabilidad: openspec/decisions.md (tipos de token y links de un solo uso)
 */
import { createHash, generateKeyPairSync } from 'crypto';
import { UnauthorizedException } from '@nestjs/common';

import { CryptoHelper } from '@common/helpers/crypto-helpers';
import { TokenType } from '@common/enum/token-type.enum';
import { LinkTokenService, LinkTokenType } from './link-token.service';

/** Doble de ioredis: solo los comandos que usa el servicio, con expiración por `Date.now()`. */
class FakeRedis {
  readonly store = new Map<string, { value: string; expiresAt: number }>();
  down = false;

  private live(key: string) {
    if (this.down) throw new Error('redis caído');
    const entry = this.store.get(key);
    if (entry && entry.expiresAt <= Date.now()) this.store.delete(key);
    return this.store.get(key);
  }

  get(key: string): Promise<string | null> {
    return Promise.resolve().then(() => this.live(key)?.value ?? null);
  }

  set(key: string, value: string, ...args: (string | number)[]) {
    return Promise.resolve().then(() => {
      const current = this.live(key);
      if (args.includes('NX') && current) return null;
      const ex = args.indexOf('EX');
      const expiresAt = args.includes('KEEPTTL')
        ? (current?.expiresAt ?? Infinity)
        : ex >= 0
          ? Date.now() + Number(args[ex + 1]) * 1000
          : Infinity;
      this.store.set(key, { value, expiresAt });
      return 'OK';
    });
  }

  /** Emula el script "borrar si el valor coincide". */
  eval(_script: string, _keys: number, key: string, expected: string) {
    return Promise.resolve().then(() => {
      if (this.live(key)?.value !== expected) return 0;
      this.store.delete(key);
      return 1;
    });
  }
}

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const LINK_TYPES: LinkTokenType[] = [
  TokenType.EMAIL_VERIFICATION,
  TokenType.PASSWORD_CREATE,
  TokenType.PASSWORD_RESET,
];
const SUB = 'ref-123';

describe('LinkTokenService', () => {
  let redis: FakeRedis;
  let service: LinkTokenService;

  const build = (linkTokenFormat: 'jwt' | 'opaque' = 'jwt') =>
    new LinkTokenService(
      redis as never,
      { authentication: { privateKey, publicKey, linkTokenFormat } } as never,
    );

  const decode = (token: string) =>
    JSON.parse(
      Buffer.from(token.split('.')[1], 'base64url').toString(),
    ) as Record<string, unknown>;

  const expectRejected = (promise: Promise<unknown>) =>
    expect(promise).rejects.toThrow(UnauthorizedException);

  beforeEach(() => {
    redis = new FakeRedis();
    service = build();
  });

  afterEach(() => jest.useRealTimers());

  it('el JWT de link lleva sub, tokenType, jti, emisor, audiencia y vigencia', async () => {
    // Act
    const token = await service.issue(TokenType.EMAIL_VERIFICATION, SUB, '1h');

    // Assert
    const payload = decode(token);
    expect(Object.keys(payload).sort()).toEqual(
      ['aud', 'exp', 'iat', 'iss', 'jti', 'sub', 'tokenType'].sort(),
    );
    expect(payload.tokenType).toBe(TokenType.EMAIL_VERIFICATION);
    expect(Number(payload.exp) - Number(payload.iat)).toBe(3600);
  });

  it('toma el formato por defecto de la configuración', async () => {
    // Act
    const token = await build('opaque').issue(
      TokenType.PASSWORD_RESET,
      SUB,
      '1h',
    );

    // Assert
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  describe.each(['jwt', 'opaque'] as const)('formato %s', (format) => {
    const issue = (type: LinkTokenType, sub = SUB, ttl = '1h') =>
      service.issue(type, sub, ttl, { format });

    it('consume una vez y devuelve el sub', async () => {
      const token = await issue(TokenType.PASSWORD_RESET);

      await expect(
        service.consume(TokenType.PASSWORD_RESET, token),
      ).resolves.toMatchObject({ sub: SUB });
    });

    it('rechaza el segundo uso', async () => {
      const token = await issue(TokenType.PASSWORD_RESET);
      await service.consume(TokenType.PASSWORD_RESET, token);

      await expectRejected(service.consume(TokenType.PASSWORD_RESET, token));
    });

    it('rechaza dos consumos concurrentes salvo uno', async () => {
      const token = await issue(TokenType.PASSWORD_RESET);

      const results = await Promise.allSettled([
        service.consume(TokenType.PASSWORD_RESET, token),
        service.consume(TokenType.PASSWORD_RESET, token),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    });

    it('rechaza un link expirado', async () => {
      jest.useFakeTimers();
      const token = await issue(TokenType.PASSWORD_CREATE);
      jest.setSystemTime(Date.now() + 3601 * 1000);

      await expectRejected(service.consume(TokenType.PASSWORD_CREATE, token));
    });

    it.each(
      LINK_TYPES.flatMap((issued) =>
        LINK_TYPES.filter((t) => t !== issued).map((asked) => [issued, asked]),
      ),
    )(
      'un token %s no sirve como %s y sigue vigente para su uso',
      async (issued, asked) => {
        const token = await issue(issued);

        await expectRejected(service.consume(asked, token));
        await expect(service.consume(issued, token)).resolves.toBeDefined();
      },
    );

    it('pedir un link nuevo invalida el anterior del mismo tipo y usuario', async () => {
      const first = await issue(TokenType.PASSWORD_RESET);
      const second = await issue(TokenType.PASSWORD_RESET);

      await expectRejected(service.consume(TokenType.PASSWORD_RESET, first));
      await expect(
        service.consume(TokenType.PASSWORD_RESET, second),
      ).resolves.toBeDefined();
    });

    it('un link nuevo no invalida los de otro tipo ni los de otro usuario', async () => {
      const reset = await issue(TokenType.PASSWORD_RESET);
      const other = await issue(TokenType.PASSWORD_RESET, 'ref-999');
      await issue(TokenType.PASSWORD_CREATE);

      await expect(
        service.consume(TokenType.PASSWORD_RESET, reset),
      ).resolves.toBeDefined();
      await expect(
        service.consume(TokenType.PASSWORD_RESET, other),
      ).resolves.toMatchObject({ sub: 'ref-999' });
    });

    it('falla cerrado si Redis no responde', async () => {
      const token = await issue(TokenType.PASSWORD_RESET);
      redis.down = true;

      await expectRejected(service.consume(TokenType.PASSWORD_RESET, token));
    });

    it('redeem devuelve el link si la operación falla y lo quema si termina bien', async () => {
      const token = await issue(TokenType.PASSWORD_RESET);
      const fail = () => Promise.reject(new Error('contraseña débil'));

      await expect(
        service.redeem(TokenType.PASSWORD_RESET, token, fail),
      ).rejects.toThrow('contraseña débil');
      await expect(
        service.redeem(TokenType.PASSWORD_RESET, token, (sub) =>
          Promise.resolve(sub),
        ),
      ).resolves.toBe(SUB);
      await expectRejected(service.consume(TokenType.PASSWORD_RESET, token));
    });
  });

  it('del token opaco solo guarda el hash y registra cuándo se usó', async () => {
    const token = await service.issue(TokenType.PASSWORD_RESET, SUB, '1h', {
      format: 'opaque',
    });
    const hash = createHash('sha256').update(token).digest('hex');

    await service.consume(TokenType.PASSWORD_RESET, token);

    const dump = JSON.stringify([...redis.store.entries()]);
    expect(dump).not.toContain(token);
    const record = JSON.parse(
      redis.store.get(`link:opaque:${hash}`)?.value ?? '{}',
    ) as Record<string, unknown>;
    expect(record).toMatchObject({
      type: TokenType.PASSWORD_RESET,
      sub: SUB,
    });
    expect(typeof record.exp).toBe('number');
    expect(typeof record.usedAt).toBe('string');
  });

  it.each(['', 'basura', 'a.b.c'])(
    'rechaza un valor que no es un link emitido: "%s"',
    async (value) => {
      await expectRejected(service.consume(TokenType.PASSWORD_RESET, value));
    },
  );

  it.each([TokenType.ACCESS, TokenType.REFRESH])(
    'un token de sesión %s no sirve como link',
    async (type) => {
      const token = CryptoHelper.generateToken(
        type,
        { sub: SUB, jti: 'x' },
        'RS256',
        '1h',
      );

      await expectRejected(service.consume(TokenType.PASSWORD_RESET, token));
    },
  );

  it('rechaza un ttl que no puede interpretar', async () => {
    await expect(
      service.issue(TokenType.PASSWORD_RESET, SUB, 'mañana'),
    ).rejects.toThrow('mañana');
  });
});
