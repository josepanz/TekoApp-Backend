/* eslint-disable */
/**
 * Helper compartido de los specs e2e-real (smoke, auth, catálogos): arranca AppModule +
 * MiddlewareConfig in-process contra el stack docker-compose.e2e.yml y expone login RSA + nonce.
 * Extraído de smoke.e2e-real-spec.ts (no duplicar: los specs nuevos lo importan de acá).
 */
import { Test } from '@nestjs/testing';
import { INestApplication, VersioningType } from '@nestjs/common';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { GUARDIAN_KEY_RESOLVER } from '../../../src/modules/auth/staff/guardian-token.verifier';
import { ConfigService } from '@nestjs/config';
import { constants, publicEncrypt, randomBytes } from 'crypto';
import request = require('supertest');
import { AppModule } from '../../../src/app.module';
import { MiddlewareConfig } from '../../../src/core/config/middleware.config';
import { RateLimitConfig } from '../../../src/core/config/rate-limit.config';
import { assertSafeEnv } from '../../../scripts/e2e/env';

export const PREFIX = '/tekoapp-backend/api/v1';
/** Cliente público del entorno e2e (`PUBLIC_CLIENT_IDS`): basta para las rutas previas a la sesión. */
export const PUBLIC_CLIENT = 'tekoapp-mobile';

/** Clientes de máquina que `pnpm e2e:up` crea en el guardian local. */
export type MachineClient =
  'bff' | 'noScope' | 'otherAudience' | 'noForward' | 'untrusted';

/** Token `client_credentials` real del guardian local. */
export async function machineToken(
  client: MachineClient,
  audience?: string,
): Promise<string> {
  const prefix = `E2E_M2M_${client.toUpperCase()}`;
  const id = process.env[`${prefix}_ID`];
  const secret = process.env[`${prefix}_SECRET`];
  if (!id || !secret) {
    throw new Error(`[e2e] falta el cliente ${client}: correr pnpm e2e:up`);
  }
  const res = await fetch(`${process.env.GUARDIAN_ISSUER}/oauth2/token`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      ...(audience ? { audience } : {}),
    }).toString(),
  });
  if (!res.ok) {
    throw new Error(`[e2e] guardian no emitió token: HTTP ${res.status}`);
  }
  return ((await res.json()) as { access_token: string }).access_token;
}
export const E2E_PASSWORD = 'E2e-Passw0rd!';
export const FIXTURE = {
  admin: { email: 'admin@tekoapp.com.py', password: 'Tekoapp123!' },
  clienteA: { email: 'cliente_a@e2e.tekoapp.local', password: E2E_PASSWORD },
  clienteB: { email: 'cliente_b@e2e.tekoapp.local', password: E2E_PASSWORD },
  proAprobado: {
    email: 'pro_aprobado@e2e.tekoapp.local',
    password: E2E_PASSWORD,
  },
  proPendiente: {
    email: 'pro_pendiente@e2e.tekoapp.local',
    password: E2E_PASSWORD,
  },
  compliance: { email: 'compliance@e2e.tekoapp.local', password: E2E_PASSWORD },
} as const;

export type Http = ReturnType<typeof request>;
export interface E2eApp {
  app: INestApplication;
  http: Http;
  close: () => Promise<void>;
}

export const unwrap = (body: any) =>
  body && body.data !== undefined ? body.data : body;

/** Par ES256 con el que el arnés firma los tokens de staff ya canjeados. */
const staffKeys = generateKeyPair('ES256');

/**
 * Token de staff como el que entrega el canje (RFC 8693) del BFF del backoffice. Lo acepta una app
 * arrancada con las claves locales (por defecto en `bootApp`).
 */
export async function staffToken(
  permissions: string[] = ['admin:all'],
  email: string = FIXTURE.admin.email,
): Promise<string> {
  return new SignJWT({
    acr: 'urn:guardian:acr:2',
    tid: process.env.GUARDIAN_TENANT_ID,
    act: { sub: process.env.TRUSTED_ADMIN_ACTORS?.split(',')[0] },
    permissions,
    email,
    name: 'Staff E2E',
  })
    .setProtectedHeader({ alg: 'ES256', kid: 'e2e-staff', typ: 'at+jwt' })
    .setIssuer(process.env.GUARDIAN_ISSUER as string)
    .setAudience(process.env.GUARDIAN_AUDIENCE || 'urn:tekoapp:admin')
    .setSubject(`e2e-staff-${email}`)
    .setIssuedAt()
    .setExpirationTime('30m')
    .sign((await staffKeys).privateKey);
}

/** `localStaffKeys: false` deja que `/admin` use el JWKS configurado. */
export async function bootApp({
  localStaffKeys = true,
}: { localStaffKeys?: boolean } = {}): Promise<E2eApp> {
  // Defensa en profundidad: si alguien corre jest directo sin el CLI, igual no debe tocar Supabase.
  assertSafeEnv(process.env);
  const builder = Test.createTestingModule({ imports: [AppModule] });
  if (localStaffKeys) {
    const publicKey = await exportJWK((await staffKeys).publicKey);
    builder
      .overrideProvider(GUARDIAN_KEY_RESOLVER)
      .useValue(
        createLocalJWKSet({ keys: [{ ...publicKey, kid: 'e2e-staff' }] }),
      );
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication();
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.setGlobalPrefix('/tekoapp-backend/api');
  MiddlewareConfig.setup(app, app.get(ConfigService));
  await app.init();
  return {
    app,
    http: request(app.getHttpServer()) as any,
    close: async () => {
      await app.close();
      await RateLimitConfig.closeRedisClient();
    },
  };
}

export const asClient = (r: request.Test, clientId: string = PUBLIC_CLIENT) =>
  r.set('X-Client-Id', clientId);

export async function getPublicKey(http: Http): Promise<string> {
  const res = await asClient(http.get(`${PREFIX}/auth/public-key`)).expect(200);
  return unwrap(res.body).publicKeyPem;
}

export async function getNonce(http: Http): Promise<string> {
  const res = await asClient(http.post(`${PREFIX}/auth/nonce`)).expect(201);
  return unwrap(res.body).nonce;
}

export function rsaEncrypt(publicKeyPem: string, plain: string): string {
  return publicEncrypt(
    {
      key: publicKeyPem,
      padding: constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    Buffer.from(plain),
  ).toString('base64');
}

/** Login completo (clave pública + nonce + RSA); devuelve la respuesta cruda sin afirmar el status. */
export async function rawLogin(
  http: Http,
  email: string,
  password: string,
  extra: Record<string, unknown> = {},
): Promise<request.Response> {
  const pem = await getPublicKey(http);
  const nonce = await getNonce(http);
  const encryptedPassword = rsaEncrypt(
    pem,
    JSON.stringify({ password, nonce }),
  );
  return asClient(http.post(`${PREFIX}/auth/login`)).send({
    email,
    encryptedPassword,
    ...extra,
  });
}

export interface Session {
  accessToken: string;
  cookies: string[];
  refreshCookie?: string;
}

export async function login(
  http: Http,
  email: string,
  password: string,
  extra: Record<string, unknown> = {},
): Promise<Session> {
  const res = await rawLogin(http, email, password, extra);
  expect([200, 201]).toContain(res.status);
  const { accessToken } = unwrap(res.body);
  expect(typeof accessToken).toBe('string');
  const cookies = (
    (res.headers['set-cookie'] as unknown as string[]) ?? []
  ).map((c) => c.split(';')[0]);
  return {
    accessToken,
    cookies,
    refreshCookie: cookies.find((c) => c.startsWith('refreshToken=')),
  };
}

/**
 * Verifica el correo como lo haría el usuario: abre el link que llegó a MailHog. Un reenvío anula
 * los links anteriores (y llega después de responder), así que reintenta hasta dar con el vigente.
 */
export async function verifyEmail(http: Http, email: string): Promise<void> {
  const url = `http://localhost:58025/api/v2/search?kind=to&query=${encodeURIComponent(email)}`;
  for (let i = 0; i < 50; i++) {
    const { items } = (await (await fetch(url)).json()) as { items: any[] };
    for (const item of items) {
      // El cuerpo viaja en quoted-printable.
      const body = String(item.Content.Body)
        .replace(/=\r?\n/g, '')
        .replace(/=([0-9A-F]{2})/g, (_, hex) =>
          String.fromCharCode(parseInt(hex, 16)),
        );
      const token = /verify-email\/confirm\?token=([A-Za-z0-9._-]+)/.exec(body);
      if (token) {
        const res = await asClient(
          http.post(`${PREFIX}/auth/email/verify`),
        ).send({
          token: token[1],
        });
        if (res.status === 200) return;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`[e2e] no se pudo verificar el correo ${email}`);
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export const uniqueSuffix = () => randomBytes(4).toString('hex');
