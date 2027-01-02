/* eslint-disable */
/**
 * Suite: M9 Cumplimiento contra el stack real: consentimientos legales (pendientes, aceptar, duplicado, bloqueo
 * de operaciones protegidas, historial propio, revocación de consentimiento de contenido), administración legal,
 * disclosure de IA (declarar, ver, retirar, IDOR, auditoría admin), hallazgo USER_CONTENT_LIABILITY y eliminación
 * de cuenta completa (solicitar, cancelar, bloqueantes, anonimización por el job verificada en la DB).
 * Casos: CP-BE-CMP-001..030 y CP-BE-CMP-036 (ver test/qa/casos/CP-CMP.md)
 * Tipo: e2e   Prioridad: P2
 * Precondiciones: pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API.
 *        El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest.
 * Trazabilidad: M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4";
 *        DEF-BE-072 (USER_CONTENT_LIABILITY no exigido: ABIERTO, espera decisión legal), DEF-BE-076..079.
 */
import { randomUUID } from 'crypto';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import { AccountDeletionAnonymizationJob } from '../../src/api/account-deletion/jobs/account-deletion-anonymization.job';
import {
  asClient,
  bearer,
  bootApp,
  E2eApp,
  E2E_PASSWORD,
  FIXTURE,
  login,
  PREFIX,
  rawLogin,
  unwrap,
} from './helpers/e2e-app';
import {
  acceptConsent,
  ApprovedPro,
  applyAsProfessional,
  createApprovedPro,
  createService,
  firstServiceTypeId,
  NewUser,
  plomeriaCategoryRef,
  registerUser,
  tinyPdf,
} from './helpers/w2';
import { completedService } from './helpers/w3';
import { completedPaymentFor } from './helpers/w4';

const UNKNOWN_UUID = '11111111-1111-4111-8111-111111111111';

describe('M9 Cumplimiento (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let admin: string;
  let categoryRef: string;
  let serviceTypeId: number;
  let pro: ApprovedPro;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    admin = (await login(http, FIXTURE.admin.email, FIXTURE.admin.password))
      .accessToken;
    categoryRef = await plomeriaCategoryRef(http);
    serviceTypeId = await firstServiceTypeId(http);
    pro = await createApprovedPro(http, admin, categoryRef);
  });

  afterAll(async () => {
    await ctx?.close();
  });

  // ---- helpers ----
  const get = (url: string, token: string) =>
    http.get(`${PREFIX}${url}`).set(bearer(token));
  const assertEnvelope = (res: { body: any }) => {
    expect(res.body.success).toBe(false);
    expect(typeof res.body.error.message).toBe('string');
  };
  const pending = async (token: string) =>
    unwrap(
      (await get('/legal/consents/pending', token).expect(200)).body,
    ) as any[];
  const pkOf = async (email: string) =>
    (
      await db.extended.users.findFirstOrThrow({
        where: { email },
        select: { id: true },
      })
    ).id;
  /** Cuenta ACTIVE (`registerUser` ya verifica el correo). */
  const activeUser = async (label: string): Promise<NewUser> => {
    const u = await registerUser(http, 'del', label);
    await db.extended.users.updateMany({
      where: { email: u.email },
      data: { status: 'ACTIVE' },
    });
    return u;
  };
  const activate = (u: NewUser) =>
    db.extended.users.updateMany({
      where: { email: u.email },
      data: { status: 'ACTIVE' },
    });
  const service = async (token: string) =>
    unwrap(
      (
        await createService(http, token, categoryRef, serviceTypeId, {
          fixedPrice: 50000,
        }).expect(201)
      ).body,
    ) as { referenceId: string };

  // ======================= CONSENTIMIENTOS =======================
  describe('Consentimientos legales', () => {
    // CP-BE-CMP-001
    it('sin token -> 401 en pendientes, aceptar, historial y revocación; un cliente en /admin/legal/* -> 403', async () => {
      const probes: Array<[string, string]> = [
        ['get', '/legal/consents/pending'],
        ['post', `/legal/consents/${UNKNOWN_UUID}/accept`],
        ['get', '/users/me/data-consents'],
        ['delete', `/users/me/content/${UNKNOWN_UUID}/consent`],
      ];
      for (const [m, url] of probes) {
        const res = await (http as any)[m](`${PREFIX}${url}`);
        expect([m, url, res.status]).toEqual([m, url, 401]);
        assertEnvelope(res);
      }
      const c = await registerUser(http, 'cmp', 'Cliente');
      for (const url of [
        '/admin/legal/document-versions',
        '/admin/legal/retention-policies',
        '/admin/legal/consents',
        '/admin/legal/content-consents',
      ]) {
        expect([url, (await get(url, c.token)).status]).toEqual([url, 403]);
      }
      await http
        .post(`${PREFIX}/admin/legal/document-versions`)
        .set(bearer(c.token))
        .send({})
        .expect(403);
    });

    // CP-BE-CMP-002
    it('un usuario nuevo tiene versiones pendientes; aceptar una (201) la quita de pendientes y la deja en su historial', async () => {
      const u = await registerUser(http, 'cmp', 'Cliente');
      const list = await pending(u.token);
      const version = list.find(
        (v) => v.documentType === 'IMAGE_USAGE_CONSENT',
      );
      expect(version).toBeDefined();
      const res = await http
        .post(`${PREFIX}/legal/consents/${version.referenceId}/accept`)
        .set(bearer(u.token))
        .expect(201);
      const accepted = unwrap(res.body);
      expect(accepted.referenceId).toEqual(expect.any(String));
      // la aceptación sale mapeada: sin PK ni ids internos de usuario o versión
      for (const key of ['id', 'userId', 'legalDocumentVersionId']) {
        expect(accepted).not.toHaveProperty(key);
      }
      expect(accepted.legalDocumentVersion).not.toHaveProperty('id');
      expect(accepted.legalDocumentVersion.referenceId).toBe(
        version.referenceId,
      );
      const after = await pending(u.token);
      expect(after.map((v) => v.documentType)).not.toContain(
        'IMAGE_USAGE_CONSENT',
      );
      const history = unwrap(
        (await get('/users/me/data-consents', u.token).expect(200)).body,
      );
      expect(JSON.stringify(history.consents)).toContain('IMAGE_USAGE_CONSENT');
      expect(Array.isArray(history.contentGrants)).toBe(true);
    });

    // CP-BE-CMP-003
    it('aceptar dos veces -> 409; versión inexistente -> 404; id no UUID -> 400', async () => {
      const u = await registerUser(http, 'cmp', 'Cliente');
      const version = (await pending(u.token))[0];
      const accept = (ref: string) =>
        http
          .post(`${PREFIX}/legal/consents/${ref}/accept`)
          .set(bearer(u.token));
      await accept(version.referenceId).expect(201);
      assertEnvelope(await accept(version.referenceId).expect(409));
      assertEnvelope(await accept(UNKNOWN_UUID).expect(404));
      await accept('no-es-uuid').expect(400);
    });

    // CP-BE-CMP-004
    it('el consentimiento pendiente bloquea la operación protegida (403 CONSENT_REQUIRED) y aceptarlo la habilita; el de otro usuario no cuenta', async () => {
      const a = await registerUser(http, 'cmp', 'Pro');
      const b = await registerUser(http, 'cmp', 'Pro');
      const cat = await plomeriaCategoryRef(http);
      await applyAsProfessional(http, a.token, cat).expect(201);
      await applyAsProfessional(http, b.token, cat).expect(201);
      const types = unwrap(
        (await get('/professional-document-types', a.token).expect(200)).body,
      );
      const list = (Array.isArray(types) ? types : types.data) as any[];
      const typeRef = list[0].referenceId;
      const upload = (token: string) =>
        http
          .post(`${PREFIX}/professionals/me/documents`)
          .set(bearer(token))
          .field('professionalDocumentTypeReferenceId', typeRef)
          .attach('file', tinyPdf(), {
            filename: 'doc.pdf',
            contentType: 'application/pdf',
          });
      const blocked = await upload(a.token).expect(403);
      expect(blocked.body.error.errorCode).toBe('CONSENT_REQUIRED');
      await acceptConsent(http, a.token, 'DATA_PROCESSING_CONSENT');
      expect((await upload(a.token)).status).not.toBe(403);
      // el consentimiento de A no habilita a B
      const stillBlocked = await upload(b.token).expect(403);
      expect(stillBlocked.body.error.errorCode).toBe('CONSENT_REQUIRED');
    });

    // CP-BE-CMP-005
    it('el historial es propio: no muestra los consentimientos de otro usuario', async () => {
      const a = await registerUser(http, 'cmp', 'Cliente');
      const b = await registerUser(http, 'cmp', 'Cliente');
      await acceptConsent(http, a.token, 'DATA_PROCESSING_CONSENT');
      const hb = unwrap(
        (await get('/users/me/data-consents', b.token).expect(200)).body,
      );
      expect(JSON.stringify(hb.consents)).not.toContain(
        'DATA_PROCESSING_CONSENT',
      );
      const ha = unwrap(
        (await get('/users/me/data-consents', a.token).expect(200)).body,
      );
      expect(JSON.stringify(ha.consents)).toContain('DATA_PROCESSING_CONSENT');
    });

    // CP-BE-CMP-006
    it('DEF-BE-076: revocar el consentimiento de contenido de otro usuario -> 403/404 y el consentimiento sigue vigente', async () => {
      const owner = await registerUser(http, 'cmp', 'Dueno');
      const other = await registerUser(http, 'cmp', 'Otro');
      const g = await db.extended.contentConsentGrants.create({
        data: {
          contentType: 'IMAGE' as any,
          contentReferenceId: randomUUID(),
          uploaderUserId: await pkOf(owner.email),
        },
      });
      const intruder = await http
        .delete(`${PREFIX}/users/me/content/${g.contentReferenceId}/consent`)
        .set(bearer(other.token));
      expect([403, 404]).toContain(intruder.status);
      assertEnvelope(intruder);
      const row = await db.extended.contentConsentGrants.findUniqueOrThrow({
        where: { id: g.id },
      });
      expect(row.revokedAt).toBeNull();
    });

    // CP-BE-CMP-006b
    it('DEF-BE-080: el dueño revoca su consentimiento de contenido (204, queda revocado); repetir o un id inexistente 404; id no UUID 400', async () => {
      const owner = await registerUser(http, 'cmp', 'Dueno');
      const g = await db.extended.contentConsentGrants.create({
        data: {
          contentType: 'IMAGE' as any,
          contentReferenceId: randomUUID(),
          uploaderUserId: await pkOf(owner.email),
        },
      });
      const revoke = (ref: string) =>
        http
          .delete(`${PREFIX}/users/me/content/${ref}/consent`)
          .set(bearer(owner.token));
      await revoke(g.contentReferenceId).expect(204);
      const row = await db.extended.contentConsentGrants.findUniqueOrThrow({
        where: { id: g.id },
      });
      expect(row.revokedAt).not.toBeNull();
      await revoke(g.contentReferenceId).expect(404);
      await revoke(UNKNOWN_UUID).expect(404);
      await revoke('no-es-uuid').expect(400);
    });

    // CP-BE-CMP-006c
    it('DEF-BE-080: con retención legal activa para el tipo de contenido no se puede revocar (409 LEGAL_HOLD_ACTIVE)', async () => {
      const owner = await registerUser(http, 'cmp', 'Dueno');
      const g = await db.extended.contentConsentGrants.create({
        data: {
          contentType: 'PROGRESS_NOTE' as any,
          contentReferenceId: randomUUID(),
          uploaderUserId: await pkOf(owner.email),
        },
      });
      const policy = (body: Record<string, unknown>) =>
        http
          .patch(`${PREFIX}/admin/legal/retention-policies`)
          .set(bearer(admin))
          .send({ contentType: 'PROGRESS_NOTE', ...body });
      await policy({ requiresLegalHold: true, retentionDays: 365 }).expect(200);
      try {
        const held = await http
          .delete(`${PREFIX}/users/me/content/${g.contentReferenceId}/consent`)
          .set(bearer(owner.token))
          .expect(409);
        expect(held.body.error.errorCode).toBe('LEGAL_HOLD_ACTIVE');
      } finally {
        await policy({ requiresLegalHold: false }).expect(200);
      }
      // el upsert sin país actualiza la misma fila (no crea otra)
      const rows = await db.extended.dataRetentionPolicies.count({
        where: { contentType: 'PROGRESS_NOTE' as any, countryId: null },
      });
      expect(rows).toBe(1);
      await http
        .delete(`${PREFIX}/users/me/content/${g.contentReferenceId}/consent`)
        .set(bearer(owner.token))
        .expect(204);
    });

    // CP-BE-CMP-007
    it('administración legal: el admin crea (201), lista y edita una versión; datos inválidos -> 400 con el campo', async () => {
      const version = `e2e-${Date.now()}`;
      const body = {
        documentType: 'PRIVACY_POLICY',
        version,
        contentUrl: 'https://tekoapp.com.py/legal/privacidad-e2e',
        publishedAt: new Date().toISOString(),
        isActive: false,
      };
      const created = unwrap(
        (
          await http
            .post(`${PREFIX}/admin/legal/document-versions`)
            .set(bearer(admin))
            .send(body)
            .expect(201)
        ).body,
      );
      expect(created.version).toBe(version);
      const listed = unwrap(
        (
          await get(
            '/admin/legal/document-versions?documentType=PRIVACY_POLICY',
            admin,
          ).expect(200)
        ).body,
      ) as any[];
      expect(listed.some((v) => v.referenceId === created.referenceId)).toBe(
        true,
      );
      const patched = unwrap(
        (
          await http
            .patch(
              `${PREFIX}/admin/legal/document-versions/${created.referenceId}`,
            )
            .set(bearer(admin))
            .send({
              contentUrl: 'https://tekoapp.com.py/legal/privacidad-e2e-2',
            })
            .expect(200)
        ).body,
      );
      expect(patched.contentUrl).toContain('privacidad-e2e-2');
      const bad = await http
        .post(`${PREFIX}/admin/legal/document-versions`)
        .set(bearer(admin))
        .send({ ...body, documentType: 'NADA', contentUrl: 'no-es-url' })
        .expect(400);
      expect(JSON.stringify(bad.body.error)).toContain('documentType');
      await http
        .patch(`${PREFIX}/admin/legal/document-versions/${UNKNOWN_UUID}`)
        .set(bearer(admin))
        .send({ isActive: true })
        .expect(404);
      const audit = unwrap(
        (await get('/admin/legal/consents', admin).expect(200)).body,
      );
      expect(Array.isArray(audit.data)).toBe(true);
    });

    // CP-BE-CMP-008
    it('DEF-BE-072: crear contenido de usuario (servicio y calificación) exige USER_CONTENT_LIABILITY_DISCLAIMER; tras aceptarlo la creación pasa', async () => {
      const u = await registerUser(http, 'cmp', 'Cliente', {
        acceptContentLiability: false,
      });
      const blocked = await createService(
        http,
        u.token,
        categoryRef,
        serviceTypeId,
        { fixedPrice: 50000 },
      );
      expect(blocked.status).toBe(403);
      expect(blocked.body?.error?.errorCode).toBe('CONSENT_REQUIRED');
      const blockedRating = await http
        .post(`${PREFIX}/ratings`)
        .set(bearer(u.token))
        .send({});
      expect(blockedRating.status).toBe(403);
      expect(blockedRating.body?.error?.errorCode).toBe('CONSENT_REQUIRED');

      await acceptConsent(http, u.token, 'USER_CONTENT_LIABILITY_DISCLAIMER');

      const ok = await createService(
        http,
        u.token,
        categoryRef,
        serviceTypeId,
        {
          fixedPrice: 50000,
        },
      );
      expect(ok.status).toBe(201);
    });
  });

  // ======================= DISCLOSURE DE IA =======================
  describe('Disclosure de contenido asistido por IA', () => {
    const declare = (token: string, body: Record<string, unknown>) =>
      http.put(`${PREFIX}/ai-disclosures`).set(bearer(token)).send(body);

    // CP-BE-CMP-009
    it('el dueño declara su descripción de servicio como asistida por IA; es visible para otros usuarios y queda en la auditoría admin', async () => {
      const owner = await registerUser(http, 'ai', 'Dueno');
      const viewer = await registerUser(http, 'ai', 'Viewer');
      const svc = await service(owner.token);
      const res = await declare(owner.token, {
        entityType: 'SERVICE_DESCRIPTION',
        entityReferenceId: svc.referenceId,
        note: 'Redactada con asistente',
      }).expect(200);
      const d = unwrap(res.body);
      expect(d.source).toBe('USER_DECLARED_AI');
      for (const token of [viewer.token, owner.token, admin]) {
        const seen = unwrap(
          (
            await get(
              `/ai-disclosures/SERVICE_DESCRIPTION/${svc.referenceId}`,
              token,
            ).expect(200)
          ).body,
        );
        expect(seen.entityReferenceId).toBe(svc.referenceId);
      }
      const audit = unwrap(
        (await get('/admin/ai-disclosures?pageSize=100', admin).expect(200))
          .body,
      );
      expect(
        audit.data.some((x: any) => x.entityReferenceId === svc.referenceId),
      ).toBe(true);
      await get('/admin/ai-disclosures', owner.token).expect(403);
    });

    // CP-BE-CMP-036
    it('la lectura de una declaración de IA devuelve solo los campos públicos; la auditoría admin incluye quién declaró', async () => {
      const owner = await registerUser(http, 'ai', 'Dueno');
      const viewer = await registerUser(http, 'ai', 'Viewer');
      const svc = await service(owner.token);
      const declared = unwrap(
        (
          await declare(owner.token, {
            entityType: 'SERVICE_DESCRIPTION',
            entityReferenceId: svc.referenceId,
          }).expect(200)
        ).body,
      );
      const seen = unwrap(
        (
          await get(
            `/ai-disclosures/SERVICE_DESCRIPTION/${svc.referenceId}`,
            viewer.token,
          ).expect(200)
        ).body,
      );
      const publicKeys = [
        'aiProvider',
        'createdAt',
        'entityReferenceId',
        'entityType',
        'note',
        'referenceId',
        'source',
      ].sort();
      expect(Object.keys(seen).sort()).toEqual(publicKeys);
      expect(Object.keys(declared).sort()).toEqual(publicKeys);
      const audit = unwrap(
        (await get('/admin/ai-disclosures?pageSize=100', admin).expect(200))
          .body,
      );
      const row = audit.data.find(
        (x: any) => x.entityReferenceId === svc.referenceId,
      );
      expect(row.declaredByUserReferenceId).toBe(owner.referenceId);
      expect(row).not.toHaveProperty('declaredByUserId');
      expect(row).not.toHaveProperty('createdBy');
      expect(row).not.toHaveProperty('id');
    });

    // CP-BE-CMP-010
    it('IDOR: otro usuario no puede declarar ni retirar la declaración de un contenido ajeno (403); sin token 401', async () => {
      const owner = await registerUser(http, 'ai', 'Dueno');
      const other = await registerUser(http, 'ai', 'Otro');
      const svc = await service(owner.token);
      const body = {
        entityType: 'SERVICE_DESCRIPTION',
        entityReferenceId: svc.referenceId,
      };
      assertEnvelope(await declare(other.token, body).expect(403));
      await declare(owner.token, body).expect(200);
      await http
        .delete(
          `${PREFIX}/ai-disclosures/SERVICE_DESCRIPTION/${svc.referenceId}`,
        )
        .set(bearer(other.token))
        .expect(403);
      await http.put(`${PREFIX}/ai-disclosures`).send(body).expect(401);
      await http
        .get(`${PREFIX}/ai-disclosures/SERVICE_DESCRIPTION/${svc.referenceId}`)
        .expect(401);
    });

    // CP-BE-CMP-011
    it('retirar la declaración (204) la quita; retirar otra vez 404; el GET de una entidad sin declaración devuelve vacío', async () => {
      const owner = await registerUser(http, 'ai', 'Dueno');
      const svc = await service(owner.token);
      await declare(owner.token, {
        entityType: 'SERVICE_DESCRIPTION',
        entityReferenceId: svc.referenceId,
      }).expect(200);
      const url = `/ai-disclosures/SERVICE_DESCRIPTION/${svc.referenceId}`;
      await http.delete(`${PREFIX}${url}`).set(bearer(owner.token)).expect(204);
      const after = await get(url, owner.token).expect(200);
      expect(unwrap(after.body) ?? null).toBeNull();
      assertEnvelope(
        await http
          .delete(`${PREFIX}${url}`)
          .set(bearer(owner.token))
          .expect(404),
      );
    });

    // CP-BE-CMP-012
    it('validación: tipo no declarable 400, entidad inexistente 404, UUID inválido 400, nota > 500 caracteres 400; declarar de nuevo es idempotente', async () => {
      const owner = await registerUser(http, 'ai', 'Dueno');
      const svc = await service(owner.token);
      const ok = {
        entityType: 'SERVICE_DESCRIPTION',
        entityReferenceId: svc.referenceId,
      };
      await declare(owner.token, { ...ok, entityType: 'BUDGET_OPTION' }).expect(
        400,
      );
      await declare(owner.token, { ...ok, entityType: 'NADA' }).expect(400);
      await declare(owner.token, {
        ...ok,
        entityReferenceId: UNKNOWN_UUID,
      }).expect(404);
      await declare(owner.token, {
        ...ok,
        entityReferenceId: 'no-es-uuid',
      }).expect(400);
      const long = await declare(owner.token, {
        ...ok,
        note: 'x'.repeat(501),
      }).expect(400);
      expect(JSON.stringify(long.body.error)).toContain('note');
      await declare(owner.token, ok).expect(200);
      await declare(owner.token, { ...ok, note: 'segunda vez' }).expect(200);
      const n = await db.extended.aiContentDisclosures.count({
        where: { entityReferenceId: svc.referenceId },
      });
      expect(n).toBe(1);
    });

    // CP-BE-CMP-013
    it('el profesional declara la descripción de su perfil (PROFESSIONAL_DESCRIPTION) y otro profesional no puede', async () => {
      const other = await createApprovedPro(http, admin, categoryRef);
      const body = {
        entityType: 'PROFESSIONAL_DESCRIPTION',
        entityReferenceId: pro.proReferenceId,
      };
      await declare(pro.token, body).expect(200);
      await declare(other.token, body).expect(403);
    });
  });

  // ======================= ELIMINACIÓN DE CUENTA =======================
  describe('Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización', () => {
    const request = (token: string) =>
      http.post(`${PREFIX}/auth/me/deletion-request`).set(bearer(token));
    const cancel = (token: string) =>
      http.post(`${PREFIX}/auth/me/deletion-request/cancel`).set(bearer(token));
    const runJob = () => ctx.app.get(AccountDeletionAnonymizationJob).run();
    const userRow = (email: string) =>
      db.extended.users.findFirstOrThrow({ where: { email } });

    // CP-BE-CMP-014
    it('sin token -> 401 en solicitar y cancelar', async () => {
      await http.post(`${PREFIX}/auth/me/deletion-request`).expect(401);
      await http.post(`${PREFIX}/auth/me/deletion-request/cancel`).expect(401);
    });

    // CP-BE-CMP-014b
    it('DEF-BE-077: una cuenta sin verificar (PENDING_VERIFICATION) que pide la baja se borra de inmediato (borrado lógico) y ya no puede entrar', async () => {
      const u = await registerUser(http, 'del', 'SinVerificar');
      const pk = (await userRow(u.email)).id;
      // Sin verificar ya no se puede abrir sesión: se revierte con la sesión ya emitida.
      await db.extended.users.update({
        where: { id: pk },
        data: { status: 'PENDING_VERIFICATION' },
      });
      expect((await userRow(u.email)).status).toBe('PENDING_VERIFICATION');

      const res = await request(u.token).expect(200);

      const body = unwrap(res.body);
      expect(body.status).toBe('DELETED');
      const row = await db.extended.users.findUniqueOrThrow({
        where: { id: pk },
      });
      expect(row.status).toBe('DELETED');
      expect(row.email).toBe(`deleted+${row.referenceId}@invalid`);
      expect(row.firstName).toBe('Usuario');
      expect(
        await db.extended.userCredentials.count({ where: { userId: pk } }),
      ).toBe(0);
      expect((await rawLogin(http, u.email, E2E_PASSWORD)).status).toBe(401);
      // pedirlo otra vez ya no es posible: la cuenta no existe para el login
      await get('/auth/scope', u.token).expect(401);
    });

    // CP-BE-CMP-015
    it('DEF-BE-079: solicitar (200, PENDING_DELETION con fecha de gracia) -> cancelar (200, ACTIVE) -> cancelar otra vez 400 DELETION_NOT_REQUESTED', async () => {
      const u = await activeUser('Baja');
      const before = Date.now();
      const r = unwrap((await request(u.token).expect(200)).body);
      expect(r.status).toBe('PENDING_DELETION');
      expect(new Date(r.deletionScheduledAt).getTime()).toBeGreaterThan(before);
      const row = await userRow(u.email);
      expect(row.status).toBe('PENDING_DELETION');
      const c = unwrap((await cancel(u.token).expect(200)).body);
      expect(c.status).toBe('ACTIVE');
      const after = await userRow(u.email);
      expect(after.status).toBe('ACTIVE');
      expect(after.deletionScheduledAt).toBeNull();
      const again = await cancel(u.token).expect(400);
      expect(again.body.error.errorCode).toBe('DELETION_NOT_REQUESTED');
    });

    // CP-BE-CMP-016
    it('DEF-BE-079: durante la ventana de gracia el usuario puede iniciar sesión, usar su token y cancelar el pedido', async () => {
      const u = await activeUser('Gracia');
      await request(u.token).expect(200);
      // un login nuevo funciona (la política documenta "login permitido, cancelable")
      const s = await login(http, u.email, E2E_PASSWORD);
      // y el token (el vigente y el nuevo) sigue sirviendo para consultar y cancelar
      await get('/auth/scope', s.accessToken).expect(200);
      const second = await request(s.accessToken);
      expect(second.status).toBe(409);
      expect(second.body.error.errorCode).toBe('DELETION_ALREADY_REQUESTED');
      await cancel(s.accessToken).expect(200);
    });

    // CP-BE-CMP-017
    it('bloqueantes: un servicio activo (PENDING) impide la baja con 409 DELETION_BLOCKED y detalle ACTIVE_SERVICE; completado no bloquea', async () => {
      const u = await activeUser('Bloq');
      const svc = await service(u.token);
      const res = await request(u.token).expect(409);
      expect(res.body.error.errorCode).toBe('DELETION_BLOCKED');
      expect(JSON.stringify(res.body)).toContain('ACTIVE_SERVICE');
      await http
        .delete(`${PREFIX}/services/${svc.referenceId}`)
        .set(bearer(u.token))
        .send({ reason: 'Ya no lo necesito' })
        .expect(200);
      await request(u.token).expect(200);
    });

    // CP-BE-CMP-018
    it('bloqueantes: una disputa abierta impide la baja (OPEN_DISPUTE) y al resolverla se permite', async () => {
      const u = await activeUser('Disp');
      const p = await completedPaymentFor(
        http,
        u,
        pro,
        categoryRef,
        serviceTypeId,
      );
      const d = unwrap(
        (
          await http
            .post(`${PREFIX}/payments/${p.payment.referenceId}/disputes`)
            .set(bearer(u.token))
            .send({
              reason: 'POOR_SERVICE_QUALITY',
              description: 'El trabajo quedó mal terminado',
            })
            .expect(201)
        ).body,
      );
      const blocked = await request(u.token).expect(409);
      expect(JSON.stringify(blocked.body)).toContain('OPEN_DISPUTE');
      await http
        .patch(`${PREFIX}/admin/disputes/${d.referenceId}/resolve`)
        .set(bearer(admin))
        .send({ resolution: 'NO_REFUND', resolutionNotes: 'Improcedente' })
        .expect(200);
      await request(u.token).expect(200);
    });

    // CP-BE-CMP-019
    it('DEF-BE-079: pedido y cancelación de OTRO usuario no afectan a terceros: cada endpoint opera solo sobre el JWT', async () => {
      const a = await activeUser('A');
      const b = await activeUser('B');
      await request(a.token).expect(200);
      expect((await userRow(b.email)).status).toBe('ACTIVE');
      const noop = await cancel(b.token).expect(400);
      expect(noop.body.error.errorCode).toBe('DELETION_NOT_REQUESTED');
      expect((await userRow(a.email)).status).toBe('PENDING_DELETION');
      await cancel(a.token).expect(200);
    });

    // CP-BE-CMP-020
    it('DEF-BE-079: el job no toca a quien sigue dentro de la ventana de gracia ni a quien canceló', async () => {
      const inGrace = await activeUser('Gracia');
      const cancelled = await activeUser('Cancela');
      await request(inGrace.token).expect(200);
      await request(cancelled.token).expect(200);
      await cancel(cancelled.token).expect(200);
      await runJob();
      expect((await userRow(inGrace.email)).status).toBe('PENDING_DELETION');
      expect((await userRow(cancelled.email)).status).toBe('ACTIVE');
      expect((await userRow(inGrace.email)).email).toBe(inGrace.email);
      await cancel(inGrace.token).expect(200);
    });

    // CP-BE-CMP-021
    it('anonimización completa de un cliente: el job vacía sus datos personales y la cuenta deja de existir para el login, el token y el refresh', async () => {
      const u = await activeUser('Eliminar');
      const pk = await pkOf(u.email);
      const s = await login(http, u.email, E2E_PASSWORD);
      // genera historial de contraseñas (fila inactiva + fila activa) para verificar su purga
      await db.extended.userCredentials.create({
        data: {
          userId: pk,
          passwordHash: 'hash-historico-e2e',
          isActive: false,
        },
      });
      expect(
        await db.extended.userCredentials.count({ where: { userId: pk } }),
      ).toBeGreaterThanOrEqual(2);
      await db.extended.users.update({
        where: { id: pk },
        data: { phoneNumber: '0981123456', documentNumber: '1234567' },
      });
      await request(u.token).expect(200);
      // vence la ventana de gracia
      await db.extended.users.update({
        where: { id: pk },
        data: { deletionScheduledAt: new Date(Date.now() - 60_000) },
      });
      await runJob();
      const row = await db.extended.users.findUniqueOrThrow({
        where: { id: pk },
      });
      expect(row.status).toBe('DELETED');
      expect(row.email).toBe(`deleted+${row.referenceId}@invalid`);
      expect(row.firstName).toBe('Usuario');
      expect(row.lastName).toBe('eliminado');
      expect(row.phoneNumber).toBeNull();
      expect(row.documentNumber).toBeNull();
      expect(row.unverifiedEmail).toBeNull();
      expect(row.avatarKey).toBeNull();
      // OBS-W4-03: no queda ningún hash de contraseña (ni el activo ni el histórico)
      expect(
        await db.extended.userCredentials.count({ where: { userId: pk } }),
      ).toBe(0);
      // login con el email original: rechazado
      const relogin = await rawLogin(http, u.email, E2E_PASSWORD);
      expect(relogin.status).toBe(401);
      // el access token viejo ya no sirve
      await get('/auth/scope', s.accessToken).expect(401);
      // el refresh viejo ya no emite tokens nuevos
      const refreshed = await asClient(
        http.post(`${PREFIX}/auth/refresh-token`),
      ).set('Cookie', s.refreshCookie!);
      expect(refreshed.status).toBe(401);
    });

    // CP-BE-CMP-022
    it('anonimización de un profesional: queda SUSPENDED e inactivo, sus documentos pierden la key de archivo y sale de las búsquedas', async () => {
      const p = await createApprovedPro(http, admin, categoryRef);
      await activate(p);
      await acceptConsent(http, p.token, 'DATA_PROCESSING_CONSENT');
      const types = unwrap(
        (await get('/professional-document-types', p.token).expect(200)).body,
      );
      const typeRef = ((Array.isArray(types) ? types : types.data) as any[])[0]
        .referenceId;
      const up = await http
        .post(`${PREFIX}/professionals/me/documents`)
        .set(bearer(p.token))
        .field('professionalDocumentTypeReferenceId', typeRef)
        .attach('file', tinyPdf(), {
          filename: 'doc.pdf',
          contentType: 'application/pdf',
        });
      expect(up.status).toBe(201);
      const docs = await db.extended.professionalDocuments.findMany({
        where: { professionalId: p.proId },
      });
      expect(docs.length).toBeGreaterThan(0);
      expect(docs.every((d) => d.fileKey)).toBe(true);
      await request(p.token).expect(200);
      const pk = await pkOf(p.email);
      await db.extended.users.update({
        where: { id: pk },
        data: { deletionScheduledAt: new Date(Date.now() - 60_000) },
      });
      await runJob();
      const prof = await db.extended.professionals.findUniqueOrThrow({
        where: { id: p.proId },
      });
      expect(prof.status).toBe('SUSPENDED');
      expect(prof.isActive).toBe(false);
      const after = await db.extended.professionalDocuments.findMany({
        where: { professionalId: p.proId },
      });
      expect(after.every((d) => d.fileKey === null)).toBe(true);
      expect(
        (await db.extended.users.findUniqueOrThrow({ where: { id: pk } }))
          .status,
      ).toBe('DELETED');
    });

    // CP-BE-CMP-023
    it('DEF-BE-078: tras la anonimización el profesional queda fuera de nearby, offline y sin su última ubicación guardada', async () => {
      const p = await createApprovedPro(http, admin, categoryRef);
      await activate(p);
      await http
        .post(`${PREFIX}/professionals/${p.proReferenceId}/availability`)
        .set(bearer(p.token))
        .send({ isAvailable: true })
        .expect(201);
      await http
        .patch(`${PREFIX}/locations/online`)
        .set(bearer(p.token))
        .send({ isOnline: true })
        .expect(200);
      await http
        .post(`${PREFIX}/locations/update`)
        .set(bearer(p.token))
        .send({ latitude: -25.2637, longitude: -57.5759 })
        .expect(200);
      await request(p.token).expect(200);
      const pk = await pkOf(p.email);
      await db.extended.users.update({
        where: { id: pk },
        data: { deletionScheduledAt: new Date(Date.now() - 60_000) },
      });
      await runJob();
      const viewer = await activeUser('Viewer');
      const near = unwrap(
        (
          await get(
            '/locations/nearby?latitude=-25.2637&longitude=-57.5759&radius=5&limit=100',
            viewer.token,
          ).expect(200)
        ).body,
      ) as any[];
      expect(near.some((x) => x.referenceId === p.proReferenceId)).toBe(false);
      const row = await db.extended.professionals.findUniqueOrThrow({
        where: { id: p.proId },
        select: {
          isOnline: true,
          isAvailable: true,
          currentLatitude: true,
          currentLongitude: true,
        },
      });
      expect(row.isOnline).toBe(false);
      expect(row.isAvailable).toBe(false);
      expect(row.currentLatitude).toBeNull();
      expect(row.currentLongitude).toBeNull();
    });

    // CP-BE-CMP-024
    it('las calificaciones de una cuenta eliminada muestran el nombre anonimizado y no el original', async () => {
      const u = await activeUser('NombreReal');
      const svc = await completedService(
        http,
        u.token,
        pro,
        categoryRef,
        serviceTypeId,
      );
      await http
        .post(`${PREFIX}/ratings`)
        .set(bearer(u.token))
        .send({
          professionalId: pro.referenceId,
          serviceRequestId: svc.referenceId,
          type: 'CLIENT_TO_PROFESSIONAL',
          rating: 5,
          comment: 'Muy bien',
        })
        .expect(201);
      await request(u.token).expect(200);
      const pk = await pkOf(u.email);
      await db.extended.users.update({
        where: { id: pk },
        data: { deletionScheduledAt: new Date(Date.now() - 60_000) },
      });
      await runJob();
      const reviews = unwrap(
        (
          await get(
            `/professionals/${pro.proReferenceId}/reviews?pageSize=100`,
            admin,
          ).expect(200)
        ).body,
      ).data as any[];
      expect(JSON.stringify(reviews)).not.toContain(u.email);
      expect(JSON.stringify(reviews)).not.toContain('NombreReal');
    });
  });
});
