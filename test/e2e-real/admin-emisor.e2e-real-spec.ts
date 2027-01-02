/* eslint-disable */
/**
 * Suite: dos emisores — `/admin/*` solo para staff (emisor externo o, en transición, JWT propio con
 * permisos de staff); el resto de las rutas solo con JWT propio. El emisor externo es un JWKS local
 * (ES256 generado en el test y servido por http en un puerto libre).
 * Casos: CP-BE-ADM-020..031 y 050..052 (ver test/qa/casos/CP-ADM.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up (con la migración de staff_members) + e2e:seed.
 * Trazabilidad: openspec/decisions.md "Dos emisores".
 */
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import { createServer, Server } from 'http';
import { AddressInfo } from 'net';
import { exportJWK, generateKeyPair, KeyLike, SignJWT } from 'jose';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import {
  bearer,
  bootApp,
  E2eApp,
  FIXTURE,
  login,
  PREFIX,
  uniqueSuffix,
  unwrap,
} from './helpers/e2e-app';
import {
  createApprovedPro,
  plomeriaCategoryRef,
  registerUser,
} from './helpers/w2';

const AUDIENCE = 'urn:tekoapp:admin';
const TENANT = 'ten_e2e_staff';
const ACTOR = 'e2e-core-bff';
const ADMIN_URL = `${PREFIX}/admin/audit-logs`;

interface TokenOptions {
  claims?: Record<string, unknown>;
  header?: Record<string, unknown>;
  issuer?: string;
  audience?: string;
  expiresIn?: string;
  subject?: string;
  key?: KeyLike;
}

describe('Dos emisores en /admin (e2e real)', () => {
  let jwks: Server;
  let privateKey: KeyLike;
  // El propio servidor del JWKS hace de emisor, para que `userinfo` sea alcanzable.
  let issuer: string;
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let admin: string;
  let client: string;

  const sign = (o: TokenOptions = {}) =>
    new SignJWT({
      acr: 'urn:guardian:acr:2',
      tid: TENANT,
      act: { sub: ACTOR },
      permissions: ['admin:all'],
      email: 'staff@guardian.e2e.local',
      name: 'Staff E2E',
      ...o.claims,
    })
      .setProtectedHeader({
        alg: 'ES256',
        kid: 'e2e',
        typ: 'at+jwt',
        ...o.header,
      })
      .setIssuer(o.issuer ?? issuer)
      .setAudience(o.audience ?? AUDIENCE)
      .setSubject(o.subject ?? 'e2e-staff')
      .setIssuedAt()
      .setExpirationTime(o.expiresIn ?? '5m')
      .sign(o.key ?? privateKey);

  const boot = async (legacy: boolean) => {
    process.env.ADMIN_LEGACY_STAFF_TOKENS = String(legacy);
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
  };

  beforeAll(async () => {
    const pair = await generateKeyPair('ES256');
    privateKey = pair.privateKey;
    const jwk = {
      ...(await exportJWK(pair.publicKey)),
      kid: 'e2e',
      alg: 'ES256',
    };
    jwks = createServer((req, res) => {
      res.setHeader('content-type', 'application/json');
      if (req.url === '/userinfo') {
        const [, payload] = String(req.headers.authorization).split('.');
        const { sub } = JSON.parse(
          Buffer.from(payload, 'base64url').toString(),
        );
        res.end(
          JSON.stringify({
            sub,
            email: `${sub}@guardian.e2e.local`,
            name: 'Perfil E2E',
          }),
        );
        return;
      }
      res.end(JSON.stringify({ keys: [jwk] }));
    });
    await new Promise<void>((done) => jwks.listen(0, '127.0.0.1', done));
    issuer = `http://127.0.0.1:${(jwks.address() as AddressInfo).port}`;
    process.env.GUARDIAN_ISSUER = issuer;
    process.env.GUARDIAN_JWKS_URI = `${issuer}/jwks`;
    process.env.GUARDIAN_AUDIENCE = AUDIENCE;
    process.env.GUARDIAN_TENANT_ID = TENANT;
    process.env.TRUSTED_ADMIN_ACTORS = ACTOR;
    await boot(true);
    admin = (await login(http, FIXTURE.admin.email, FIXTURE.admin.password))
      .accessToken;
    client = (await registerUser(http, 'adm', 'Cliente')).token;
  });

  afterAll(async () => {
    await ctx?.close();
    await new Promise((done) => jwks.close(done));
    for (const key of [
      'GUARDIAN_ISSUER',
      'GUARDIAN_JWKS_URI',
      'GUARDIAN_TENANT_ID',
      'TRUSTED_ADMIN_ACTORS',
      'ADMIN_LEGACY_STAFF_TOKENS',
    ]) {
      process.env[key] = '';
    }
  });

  // CP-BE-ADM-020
  it('un token válido del emisor externo entra a /admin', async () => {
    await http
      .get(ADMIN_URL)
      .set(bearer(await sign()))
      .expect(200);
  });

  // CP-BE-ADM-021
  it('rechaza con 401 audiencia, emisor, alg, typ, acr, permissions, vencimiento y kid incorrectos', async () => {
    const rsa = await generateKeyPair('RS256');
    const cases: Array<[string, TokenOptions]> = [
      ['aud', { audience: 'otra' }],
      ['iss', { issuer: 'https://otro.local' }],
      ['alg', { header: { alg: 'RS256' }, key: rsa.privateKey }],
      ['typ', { header: { typ: 'JWT' } }],
      ['acr', { claims: { acr: 'urn:guardian:acr:1' } }],
      ['sin permissions', { claims: { permissions: undefined } }],
      ['vencido', { expiresIn: '-1m' }],
      ['kid', { header: { kid: 'desconocido' } }],
      ['sin canje', { claims: { act: undefined } }],
      ['actor ajeno', { claims: { act: { sub: 'otro-servicio' } } }],
      ['tenant ajeno', { claims: { tid: 'ten_ajeno' } }],
    ];
    for (const [name, options] of cases) {
      const res = await http.get(ADMIN_URL).set(bearer(await sign(options)));
      expect([name, res.status]).toEqual([name, 401]);
    }
  });

  // CP-BE-ADM-022
  it('con permiso insuficiente responde 403', async () => {
    const token = await sign({ claims: { permissions: ['dashboard:read'] } });
    await http.get(ADMIN_URL).set(bearer(token)).expect(403);
  });

  // CP-BE-ADM-032
  it('el permiso escrito como lo emite el emisor externo abre la ruta que lo exige', async () => {
    const refunds = `${PREFIX}/admin/refund-requests`;
    const allowed = await sign({
      claims: { permissions: ['payments:refund:manage'] },
    });
    const unknown = await sign({
      claims: { permissions: ['payments:inventado:manage'] },
    });

    await http.get(refunds).set(bearer(allowed)).expect(200);
    await http.get(refunds).set(bearer(unknown)).expect(403);
  });

  // CP-BE-ADM-033
  it('el 401 informa si el token venció o si es inválido', async () => {
    const expired = await http
      .get(ADMIN_URL)
      .set(bearer(await sign({ expiresIn: '-1m' })))
      .expect(401);
    const invalid = await http
      .get(ADMIN_URL)
      .set(bearer(await sign({ audience: 'otra' })))
      .expect(401);

    expect(expired.body.error.errorCode).toBe('TOKEN_EXPIRED');
    expect(invalid.body.error.errorCode).toBe('INVALID_TOKEN');
  });

  // CP-BE-ADM-035
  it('ver pagos no alcanza para reembolsar ni confirmar reembolsos', async () => {
    const payment = `${PREFIX}/admin/payments/00000000-0000-4000-8000-000000000000`;
    const refund = { amount: 1000, reason: 'customer_request' };
    const reader = bearer(
      await sign({ claims: { permissions: ['payments:audit:read'] } }),
    );
    const refunder = bearer(
      await sign({ claims: { permissions: ['payments:refund:manage'] } }),
    );

    await http.post(`${payment}/refund`).set(reader).send(refund).expect(403);
    await http
      .post(`${payment}/refunds/00000000-0000-4000-8000-000000000001/confirm`)
      .set(reader)
      .send({ note: 'transferido' })
      .expect(403);
    // Con el permiso de reembolso pasa la autorización y recién ahí no encuentra el pago.
    await http.post(`${payment}/refund`).set(refunder).send(refund).expect(404);
  });

  // CP-BE-ADM-036
  it('el alta de un staff sin email en el token lo completa desde userinfo', async () => {
    const subject = `e2e-info-${uniqueSuffix()}`;
    const token = await sign({
      subject,
      claims: { email: undefined, name: undefined },
    });

    await http.get(ADMIN_URL).set(bearer(token)).expect(200);

    const staff = await db.extended.staffMembers.findUniqueOrThrow({
      where: { guardianSub: subject },
    });
    expect(staff.email).toBe(`${subject}@guardian.e2e.local`);
    expect(staff.displayName).toBe('Perfil E2E');
  });

  // CP-BE-ADM-023
  it('en transición, un token de cliente en /admin responde 403', async () => {
    await http.get(ADMIN_URL).set(bearer(client)).expect(403);
  });

  // CP-BE-ADM-024
  it('un token del emisor externo en una ruta de usuario responde 401', async () => {
    await http
      .get(`${PREFIX}/auth/me`)
      .set(bearer(await sign()))
      .expect(401);
  });

  // CP-BE-ADM-025
  it('da de alta al staff una sola vez aunque las primeras requests sean simultáneas', async () => {
    const subject = `e2e-jit-${uniqueSuffix()}`;
    const token = await sign({ subject });

    const results = await Promise.all(
      Array.from({ length: 5 }, () => http.get(ADMIN_URL).set(bearer(token))),
    );

    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(
      await db.extended.staffMembers.count({ where: { guardianSub: subject } }),
    ).toBe(1);
  });

  // CP-BE-ADM-026
  it('un staff deshabilitado recibe 403', async () => {
    const subject = `e2e-off-${uniqueSuffix()}`;
    const token = await sign({ subject });
    await http.get(ADMIN_URL).set(bearer(token)).expect(200);
    await db.extended.staffMembers.update({
      where: { guardianSub: subject },
      data: { status: 'DISABLED' },
    });

    await http.get(ADMIN_URL).set(bearer(token)).expect(403);
  });

  // CP-BE-ADM-027
  it('el actor de una escritura de staff es StaffMembers.referenceId', async () => {
    const subject = `e2e-actor-${uniqueSuffix()}`;
    const code = `E2E_ADM_${uniqueSuffix().toUpperCase()}`;

    const res = await http
      .post(`${PREFIX}/admin/professional-document-types`)
      .set(bearer(await sign({ subject })))
      .send({
        code,
        name: 'Documento E2E',
        category: 'QUALIFICATION',
        isRequired: false,
      })
      .expect(201);

    const staff = await db.extended.staffMembers.findUniqueOrThrow({
      where: { guardianSub: subject },
    });
    const row = await db.extended.professionalDocumentTypes.findUniqueOrThrow({
      where: { referenceId: unwrap(res.body).referenceId },
    });
    expect(row.createdBy).toBe(staff.referenceId);
  });

  // CP-BE-ADM-028
  it('en transición, el JWT propio de un usuario con permisos de staff entra a /admin', async () => {
    await http.get(ADMIN_URL).set(bearer(admin)).expect(200);
  });

  // CP-BE-ADM-029
  it('ninguna ruta registrada bajo /admin responde sin token algo distinto de 401', async () => {
    const routes: Array<[string, string]> = [];
    for (const module of ctx.app.get(ModulesContainer).values()) {
      for (const wrapper of module.controllers.values()) {
        const type = wrapper.metatype as any;
        if (!type) continue;
        const base = String(Reflect.getMetadata(PATH_METADATA, type) ?? '');
        for (const name of Object.getOwnPropertyNames(type.prototype)) {
          const handler = type.prototype[name];
          const verb =
            name === 'constructor'
              ? undefined
              : Reflect.getMetadata(METHOD_METADATA, handler);
          if (verb === undefined) continue;
          const path = `${base}/${Reflect.getMetadata(PATH_METADATA, handler)}`
            .split('/')
            .filter(Boolean)
            .map((s) => (s.startsWith(':') ? '1' : s))
            .join('/');
          if (path.startsWith('admin/')) {
            routes.push([RequestMethod[verb].toLowerCase(), path]);
          }
        }
      }
    }
    expect(routes.length).toBeGreaterThan(20);

    for (const [verb, path] of routes) {
      const res = await (http as any)[verb](`${PREFIX}/${path}`);
      expect([verb, path, res.status]).toEqual([verb, path, 401]);
    }
  });

  // CP-BE-ADM-030
  it('tampoco entra un cliente cambiando mayúsculas en la URL', async () => {
    await http
      .get(`${PREFIX}/ADMIN/Audit-Logs`)
      .set(bearer(client))
      .expect(403);
  });

  // CP-BE-ADM-034
  it('si las claves del emisor no responden devuelve 503, no 401', async () => {
    const jwksUri = process.env.GUARDIAN_JWKS_URI;
    await ctx.close();
    process.env.GUARDIAN_JWKS_URI = 'http://127.0.0.1:1/jwks';
    try {
      await boot(true);
      const res = await http
        .get(ADMIN_URL)
        .set(bearer(await sign()))
        .expect(503);
      expect(res.body.error.errorCode).toBe('AUTH_PROVIDER_UNAVAILABLE');
    } finally {
      await ctx.close();
      process.env.GUARDIAN_JWKS_URI = jwksUri;
      await boot(true);
    }
  });

  const staffOf = async (subject: string) =>
    db.extended.staffMembers.findUniqueOrThrow({
      where: { guardianSub: subject },
    });
  const lastAudit = (tableName: string, recordId: number) =>
    db.extended.auditLogs.findFirst({
      where: { tableName, recordId: String(recordId) },
      orderBy: { id: 'desc' },
    });

  // CP-BE-ADM-050
  it('actualizar un rol registra como actor al staff', async () => {
    const subject = `e2e-role-${uniqueSuffix()}`;
    const token = await sign({ subject });
    const created = unwrap(
      (
        await http
          .post(`${PREFIX}/admin/roles`)
          .set(bearer(token))
          .send({ name: `E2eRole${uniqueSuffix()}` })
          .expect(201)
      ).body,
    );

    expect(created).not.toHaveProperty('id');

    await http
      .put(`${PREFIX}/admin/roles/${created.referenceId}`)
      .set(bearer(token))
      .send({ description: 'Actualizado por e2e' })
      .expect(200);

    const staff = await staffOf(subject);
    const role = await db.extended.roles.findUniqueOrThrow({
      where: { referenceId: created.referenceId },
    });
    expect(role.lastChangedBy).toBe(staff.referenceId);
    expect((await lastAudit('roles', role.id))?.changedBy).toBe(
      staff.referenceId,
    );
  });

  // CP-BE-ADM-051
  it('asignar roles y permisos a un usuario registra como actor al staff', async () => {
    const subject = `e2e-assign-${uniqueSuffix()}`;
    const token = await sign({ subject });
    const user = await registerUser(http, 'adm', 'Asignado');
    const { id: userId } = await db.extended.users.findUniqueOrThrow({
      where: { email: user.email },
    });
    const role = unwrap(
      (
        await http
          .post(`${PREFIX}/admin/roles`)
          .set(bearer(token))
          .send({ name: `E2eAssign${uniqueSuffix()}` })
          .expect(201)
      ).body,
    );
    const permission = await db.extended.permissions.findFirstOrThrow();

    const roles = await http
      .post(`${PREFIX}/admin/users/${user.referenceId}/roles`)
      .set(bearer(token))
      .send({ roles: [{ referenceId: role.referenceId }] })
      .expect(200);
    await http
      .post(`${PREFIX}/admin/users/${user.referenceId}/permissions`)
      .set(bearer(token))
      .send({ permissions: [{ name: permission.name }] })
      .expect(200);

    const { referenceId } = await staffOf(subject);
    const assigned = unwrap(roles.body);
    expect(assigned.assignedBy).toBe(referenceId);
    expect(assigned).not.toHaveProperty('userId');
    const { id: roleId } = await db.extended.roles.findUniqueOrThrow({
      where: { referenceId: role.referenceId },
    });
    const userRole = await db.extended.userRoles.findFirstOrThrow({
      where: { userId, roleId },
    });
    const userPermission = await db.extended.userPermissions.findFirstOrThrow({
      where: { userId, permissionId: permission.id },
    });
    expect([userRole.createdBy, userPermission.createdBy]).toEqual([
      referenceId,
      referenceId,
    ]);
  });

  // CP-BE-ADM-052
  it('el historial de estados resuelve al staff que suspendió y reactivó', async () => {
    const subject = `e2e-hist-${uniqueSuffix()}`;
    const token = await sign({ subject });
    const pro = await createApprovedPro(
      http,
      admin,
      await plomeriaCategoryRef(http),
    );
    for (const action of ['suspend', 'reactivate']) {
      await http
        .post(`${PREFIX}/admin/professionals/${pro.proReferenceId}/${action}`)
        .set(bearer(token))
        .send({ reason: 'Prueba de historial' })
        .expect(201);
    }

    const history = unwrap(
      (
        await http
          .get(
            `${PREFIX}/admin/professionals/${pro.proReferenceId}/status-history`,
          )
          .set(bearer(token))
          .expect(200)
      ).body,
    );

    const { referenceId } = await staffOf(subject);
    for (const item of history.data.slice(0, 2)) {
      expect(item.actor).toEqual({
        referenceId,
        name: 'Staff E2E',
        email: 'staff@guardian.e2e.local',
      });
    }
  });

  // CP-BE-ADM-031
  it('con la transición apagada el JWT propio responde 401 en /admin (staff y cliente)', async () => {
    await ctx.close();
    await boot(false);

    await http.get(ADMIN_URL).set(bearer(admin)).expect(401);
    await http.get(ADMIN_URL).set(bearer(client)).expect(401);
    await http
      .get(ADMIN_URL)
      .set(bearer(await sign()))
      .expect(200);
    await http.get(`${PREFIX}/auth/me`).set(bearer(admin)).expect(200);
  });
});
