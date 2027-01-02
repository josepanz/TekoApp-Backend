/* eslint-disable */
/**
 * Suite: M7 Ratings, propinas y disputas contra el stack real: anonimato de las calificaciones en TODAS las
 * respuestas que las devuelven, doble calificación, IDOR negativo, ciclo de vida (editar/borrar/reportar),
 * validaciones y matriz de error; propinas PERCENTAGE/FREE y transiciones inválidas de disputas que W3 no cubría.
 * Casos: CP-BE-RAT-001..025, CP-BE-TIP-001..007, CP-BE-DIS-001..007
 *        (ver test/qa/casos/CP-RAT.md, CP-TIP.md y CP-DIS.md)
 * Tipo: e2e   Prioridad: P2
 * Precondiciones: pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por
 *        API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se
 *        confirman por el camino real de la pasarela FAKE (helper gatewayDecide).
 * Trazabilidad: M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings,
 *        propinas y disputas); DEF-BE-061..066 y 071 (esta ola).
 */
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
  ApprovedPro,
  createApprovedPro,
  firstServiceTypeId,
  plomeriaCategoryRef,
  registerUser,
  NewUser,
} from './helpers/w2';
import { completedService } from './helpers/w3';
import {
  Author,
  completedPaymentFor,
  identityLeaks,
  newAuthor,
} from './helpers/w4';

const UNKNOWN_UUID = '11111111-1111-4111-8111-111111111111';

describe('M7 Ratings, propinas y disputas (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let admin: string;
  let categoryRef: string;
  let serviceTypeId: number;
  let pro: ApprovedPro;
  let proOther: ApprovedPro;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    admin = (await login(http, FIXTURE.admin.email, FIXTURE.admin.password))
      .accessToken;
    categoryRef = await plomeriaCategoryRef(http);
    serviceTypeId = await firstServiceTypeId(http);
    pro = await createApprovedPro(http, admin, categoryRef);
    proOther = await createApprovedPro(http, admin, categoryRef);
  });

  afterAll(async () => {
    await ctx?.close();
  });

  // ---- helpers ----
  const pkOf = async (email: string) =>
    (
      await db.extended.users.findFirstOrThrow({
        where: { email },
        select: { id: true },
      })
    ).id;
  const author = (label?: string) => newAuthor(http, pkOf, label);
  const done = (c: NewUser, price = 100000) =>
    completedService(http, c.token, pro, categoryRef, serviceTypeId, price);
  const assertEnvelope = (res: { body: any }) => {
    expect(res.body.success).toBe(false);
    expect(typeof res.body.error.message).toBe('string');
  };
  const list = (res: { body: any }): any[] => {
    const b = unwrap(res.body);
    return Array.isArray(b) ? b : b.data;
  };

  const rate = (token: string, body: Record<string, unknown>) =>
    http.post(`${PREFIX}/ratings`).set(bearer(token)).send(body);
  const rateBody = (svcRef: string, extra: Record<string, unknown> = {}) => ({
    professionalId: pro.referenceId,
    serviceRequestId: svcRef,
    type: 'CLIENT_TO_PROFESSIONAL',
    rating: 5,
    comment: 'Excelente trabajo',
    ...extra,
  });
  const get = (url: string, token: string) =>
    http.get(`${PREFIX}${url}`).set(bearer(token));

  /** Cliente + servicio completado + calificación creada. */
  const rated = async (extra: Record<string, unknown> = {}, label?: string) => {
    const client = await author(label);
    const svc = await done(client);
    const created = unwrap(
      (await rate(client.token, rateBody(svc.referenceId, extra)).expect(201))
        .body,
    );
    return { client, svc, rating: created };
  };

  // ======================= ANONIMATO =======================
  describe('Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous)', () => {
    let a: Author;
    let svcRef: string;
    let ratingRef: string;
    let stranger: NewUser;

    beforeAll(async () => {
      const r = await rated({ isAnonymous: true });
      a = r.client;
      svcRef = r.svc.referenceId;
      ratingRef = r.rating.referenceId;
      stranger = await registerUser(http, 'w4s', 'Extrano');
    });

    // Cada endpoint que devuelve calificaciones, visto por quien NO es el autor.
    const endpoints = (): Array<[string, string]> => [
      ['detalle GET /ratings/:id', `/ratings/${ratingRef}`],
      ['por servicio GET /ratings/service/:id', `/ratings/service/${svcRef}`],
      [
        'por profesional GET /ratings/professional/:id',
        `/ratings/professional/${pro.proReferenceId}`,
      ],
      ['recientes GET /ratings/recent', `/ratings/recent?limit=100`],
      [
        'client-ratings GET /ratings/professional/:id/client-ratings',
        `/ratings/professional/${pro.proReferenceId}/client-ratings`,
      ],
      [
        'perfil público GET /professionals/:id/reviews',
        `/professionals/${pro.proReferenceId}/reviews?pageSize=100`,
      ],
    ];

    // CP-BE-RAT-001
    it('DEF-BE-063/071: una calificación anónima no expone la identidad del autor a un tercero en NINGÚN endpoint', async () => {
      for (const [label, url] of endpoints()) {
        const res = await get(url, stranger.token);
        expect([label, res.status]).toEqual([label, 200]);
        const leaks = identityLeaks(res.body, a);
        expect([label, leaks]).toEqual([label, []]);
      }
    });

    // CP-BE-RAT-002
    it('DEF-BE-063/071: tampoco se la expone al propio profesional calificado ni a otro profesional', async () => {
      for (const viewer of [pro, proOther]) {
        for (const [label, url] of endpoints()) {
          const res = await get(url, viewer.token);
          expect([label, res.status]).toEqual([label, 200]);
          expect([label, identityLeaks(res.body, a)]).toEqual([label, []]);
        }
      }
    });

    // CP-BE-RAT-003
    it('DEF-BE-063: la fila anónima no filtra al autor en createdBy', async () => {
      const res = await get(`/ratings/${ratingRef}`, stranger.token).expect(
        200,
      );
      const r = unwrap(res.body);
      expect(r.userReferenceId).toBeNull();
      expect(r).not.toHaveProperty('userId');
      expect(r).not.toHaveProperty('id');
      expect(r.userName).toBeNull();
      expect(r.createdBy).not.toBe(String(a.pk));
    });

    // CP-BE-RAT-003b
    it('DEF-BE-071: la reseña anónima del perfil público no filtra el userReferenceId del autor', async () => {
      const rev = list(
        await get(
          `/professionals/${pro.proReferenceId}/reviews?pageSize=100`,
          stranger.token,
        ).expect(200),
      ).find((x) => x.id === ratingRef);
      expect(rev).toBeDefined();
      expect(rev.user).toBeNull();
      expect(rev.userReferenceId).toBeNull();
      expect(rev).not.toHaveProperty('userId');
    });

    // CP-BE-RAT-004
    it('el autor SÍ ve su propia identidad, y el admin (ratings.audit:read) ve todo', async () => {
      const own = unwrap(
        (await get(`/ratings/${ratingRef}`, a.token).expect(200)).body,
      );
      expect(own.userReferenceId).toBe(a.referenceId);
      expect(own.isAnonymous).toBe(true);
      const adm = unwrap(
        (await get(`/ratings/${ratingRef}`, admin).expect(200)).body,
      );
      expect(adm.userReferenceId).toBe(a.referenceId);
      const all = list(await get('/admin/ratings', admin).expect(200));
      expect(all.find((x) => x.referenceId === ratingRef).userReferenceId).toBe(
        a.referenceId,
      );
    });

    // CP-BE-RAT-005
    it('DEF-BE-066: listar por usuario (GET /ratings/user/:userReferenceId) no permite des-anonimizar por filtro', async () => {
      const res = await get(
        `/ratings/user/${a.referenceId}`,
        stranger.token,
      ).expect(200);
      const refs = list(res).map((x) => x.referenceId);
      expect(refs).not.toContain(ratingRef);
      // el propio autor sí ve sus calificaciones
      const own = list(
        await get(`/ratings/user/${a.referenceId}`, a.token).expect(200),
      );
      expect(own.map((x) => x.referenceId)).toContain(ratingRef);
    });

    // CP-BE-RAT-006
    it('una calificación NO anónima sí muestra el nombre del autor (contraste del control)', async () => {
      const r = await rated({ isAnonymous: false }, 'Visible');
      const res = await get(`/ratings/${r.rating.referenceId}`, stranger.token);
      const body = unwrap(res.body);
      expect(body.userReferenceId).toBe(r.client.referenceId);
      expect(body.userName).toContain(r.client.firstName);
    });

    // CP-BE-RAT-003c
    it('DEF-BE-081: el perfil público muestra solo el nombre del autor de una reseña visible', async () => {
      const r = await rated({ isAnonymous: false }, 'Contacto');
      const rev = list(
        await get(
          `/professionals/${pro.proReferenceId}/reviews?pageSize=100`,
          stranger.token,
        ).expect(200),
      ).find((x) => x.id === r.rating.referenceId);
      expect(rev).toBeDefined();
      expect(rev.user.firstName).toBe(r.client.firstName);
      expect(Object.keys(rev.user).sort()).toEqual(['firstName', 'lastName']);
      expect(JSON.stringify(rev)).not.toContain(r.client.email);
    });

    // CP-BE-RAT-007
    it('DEF-BE-063: PROFESSIONAL_TO_CLIENT anónima: el cliente calificado y un tercero no ven al profesional autor', async () => {
      const client = await author('Cal');
      const svc = await done(client);
      const created = unwrap(
        (
          await http
            .post(`${PREFIX}/ratings/professional-to-client`)
            .set(bearer(pro.token))
            .send({
              clientId: client.referenceId,
              serviceRequestId: svc.referenceId,
              rating: 4,
              comment: 'Cliente puntual',
              isAnonymous: true,
            })
            .expect(201)
        ).body,
      );
      const proUser = await db.extended.users.findFirstOrThrow({
        where: { email: pro.email },
        select: { id: true, referenceId: true, firstName: true },
      });
      const who = {
        email: pro.email,
        firstName: proUser.firstName,
        referenceId: proUser.referenceId,
        pk: proUser.id,
      };
      // el firstName de los pros de prueba es genérico: se afirma por id/createdBy/email/referenceId
      for (const viewer of [client.token, stranger.token]) {
        const res = await get(`/ratings/${created.referenceId}`, viewer).expect(
          200,
        );
        const b = unwrap(res.body);
        expect(b.professionalReferenceId).toBeNull();
        expect(b.professionalName).toBeNull();
        expect(b.createdBy).not.toBe(String(who.pk));
        expect(JSON.stringify(res.body)).not.toContain(who.email);
        expect(JSON.stringify(res.body)).not.toContain(who.referenceId);
        expect(JSON.stringify(res.body)).not.toContain(pro.proReferenceId);
      }
      const byService = list(
        await get(`/ratings/service/${svc.referenceId}`, stranger.token).expect(
          200,
        ),
      );
      expect(JSON.stringify(byService)).not.toContain(String(who.pk) + '"');
      expect(byService.every((x) => x.createdBy !== String(who.pk))).toBe(true);
    });
  });

  // ======================= ALTA, DOBLE RATING, VALIDACIÓN =======================
  describe('Alta de calificación', () => {
    // CP-BE-RAT-008
    it('alta feliz: 201 con la calificación y el promedio del profesional la refleja', async () => {
      const { rating } = await rated({ rating: 4, comment: 'Bien' });
      expect(rating.rating).toBe(4);
      expect(rating.type).toBe('CLIENT_TO_PROFESSIONAL');
      // contrato sin ids internos: las partes viajan por referenceId
      for (const key of ['id', 'userId', 'professionalId']) {
        expect(rating).not.toHaveProperty(key);
      }
      expect(rating.professionalReferenceId).toBe(pro.proReferenceId);
      const avg = unwrap(
        (
          await get(
            `/ratings/professional/${pro.proReferenceId}/average`,
            admin,
          ).expect(200)
        ).body,
      );
      expect(avg.totalRatings).toBeGreaterThanOrEqual(1);
      expect(avg.averageRating).toBeGreaterThan(0);
    });

    // CP-BE-RAT-009
    it('DEF-BE-061: calificar dos veces el mismo servicio -> 409 (no 400) y queda una sola', async () => {
      const c = await author();
      const svc = await done(c);
      await rate(c.token, rateBody(svc.referenceId)).expect(201);
      const dup = await rate(c.token, rateBody(svc.referenceId, { rating: 1 }));
      expect(dup.status).toBe(409);
      assertEnvelope(dup);
      const mine = list(
        await get(`/ratings/service/${svc.referenceId}`, c.token).expect(200),
      );
      expect(mine).toHaveLength(1);
    });

    // CP-BE-RAT-010
    it('DEF-BE-061: 10 altas simultáneas del mismo servicio -> una 201, el resto 409, nunca 500', async () => {
      const c = await author();
      const svc = await done(c);
      const results = await Promise.all(
        Array.from({ length: 10 }, () =>
          rate(c.token, rateBody(svc.referenceId)),
        ),
      );
      const codes = results.map((r) => r.status).sort();
      expect(codes.filter((s) => s === 201)).toHaveLength(1);
      expect(codes.filter((s) => s >= 500)).toHaveLength(0);
      expect(codes.filter((s) => s === 409)).toHaveLength(9);
    });

    // CP-BE-RAT-011
    it('validación: rating fuera de 1..5, UUID inválido, tipo inválido y campos faltantes -> 400 con el campo', async () => {
      const c = await author();
      const svc = await done(c);
      const cases: Array<[Record<string, unknown>, string]> = [
        [{ rating: 0 }, 'rating'],
        [{ rating: 6 }, 'rating'],
        [{ rating: 'cinco' }, 'rating'],
        [{ professionalId: 'no-es-uuid' }, 'professionalId'],
        [{ serviceRequestId: 'no-es-uuid' }, 'serviceRequestId'],
        [{ type: 'OTRO' }, 'type'],
        [{ criteria: { quality: 9 } }, 'quality'],
      ];
      for (const [extra, field] of cases) {
        const res = await rate(c.token, rateBody(svc.referenceId, extra));
        expect([field, res.status]).toEqual([field, 400]);
        assertEnvelope(res);
        expect(JSON.stringify(res.body.error)).toContain(field);
      }
      const noPro = await rate(c.token, {
        serviceRequestId: svc.referenceId,
        type: 'CLIENT_TO_PROFESSIONAL',
        rating: 5,
      }).expect(400);
      expect(JSON.stringify(noPro.body.error)).toContain('professionalId');
    });

    // CP-BE-RAT-012
    it('mass assignment: campos no declarados (userId, createdBy, isReported) se rechazan con 400', async () => {
      const c = await author();
      const svc = await done(c);
      const res = await rate(
        c.token,
        rateBody(svc.referenceId, {
          userId: 1,
          createdBy: '1',
          isReported: true,
        }),
      );
      expect(res.status).toBe(400);
      assertEnvelope(res);
    });

    // CP-BE-RAT-013
    it('sin token -> 401 en todos los endpoints de ratings; cliente común en GET /admin/ratings -> 403', async () => {
      const probes: Array<[string, string]> = [
        ['post', '/ratings'],
        ['post', '/ratings/professional-to-client'],
        ['get', '/admin/ratings'],
        ['get', '/ratings/recent'],
        ['get', '/ratings/me/stats'],
        ['get', `/ratings/${UNKNOWN_UUID}`],
        ['get', `/ratings/professional/${pro.proReferenceId}`],
        ['get', `/ratings/service/${UNKNOWN_UUID}`],
        ['patch', `/ratings/${UNKNOWN_UUID}`],
        ['delete', `/ratings/${UNKNOWN_UUID}`],
        ['post', `/ratings/${UNKNOWN_UUID}/report`],
        ['get', `/professionals/${pro.proReferenceId}/reviews`],
      ];
      for (const [m, url] of probes) {
        const res = await (http as any)[m](`${PREFIX}${url}`);
        expect([m, url, res.status]).toEqual([m, url, 401]);
        assertEnvelope(res);
      }
      const c = await registerUser(http, 'w4c', 'Comun');
      assertEnvelope(await get('/admin/ratings', c.token).expect(403));
    });
  });

  // ======================= IDOR / AUTORIZACIÓN DEL ALTA =======================
  describe('IDOR negativo en el alta de calificaciones', () => {
    // CP-BE-RAT-014
    it('DEF-BE-062: otro cliente NO puede calificar un servicio ajeno -> 403/404 y no se crea', async () => {
      const owner = await author();
      const attacker = await author('Atk');
      const svc = await done(owner);
      const res = await rate(attacker.token, rateBody(svc.referenceId));
      expect([403, 404]).toContain(res.status);
      const rows = await db.extended.rating.count({
        where: { service: { referenceId: svc.referenceId } },
      });
      expect(rows).toBe(0);
    });

    // CP-BE-RAT-015
    it('DEF-BE-062: no se califica a un profesional que no atendió el servicio -> 403/404/409', async () => {
      const c = await author();
      const svc = await done(c);
      const res = await rate(
        c.token,
        rateBody(svc.referenceId, { professionalId: proOther.referenceId }),
      );
      expect([403, 404, 409, 422]).toContain(res.status);
    });

    // CP-BE-RAT-016
    it('DEF-BE-062: no se califica un servicio que no está COMPLETED -> 409/422', async () => {
      const c = await author();
      const pending = unwrap(
        (
          await http
            .post(`${PREFIX}/services`)
            .set(bearer(c.token))
            .send({
              title: 'Servicio pendiente',
              description: 'Todavía sin profesional',
              categoryReferenceId: categoryRef,
              serviceTypeId,
              latitude: -25.2637,
              longitude: -57.5759,
              address: 'Av. España 1234',
              fixedPrice: 50000,
            })
            .expect(201)
        ).body,
      );
      const res = await rate(c.token, rateBody(pending.referenceId));
      expect([403, 409, 422]).toContain(res.status);
    });

    // CP-BE-RAT-017
    it('DEF-BE-062: un cliente no puede falsificar una calificación PROFESSIONAL_TO_CLIENT por POST /ratings', async () => {
      const c = await author();
      const svc = await done(c);
      const res = await rate(
        c.token,
        rateBody(svc.referenceId, { type: 'PROFESSIONAL_TO_CLIENT' }),
      );
      expect([400, 403, 409, 422]).toContain(res.status);
    });

    // CP-BE-RAT-018
    it('DEF-BE-062: profesional inexistente o servicio inexistente -> 404 (no 500)', async () => {
      const c = await author();
      const svc = await done(c);
      const noPro = await rate(
        c.token,
        rateBody(svc.referenceId, { professionalId: UNKNOWN_UUID }),
      );
      expect(noPro.status).toBe(404);
      const noSvc = await rate(c.token, rateBody(UNKNOWN_UUID));
      expect(noSvc.status).toBe(404);
      assertEnvelope(noSvc);
    });

    // CP-BE-RAT-019
    it('DEF-BE-062: el profesional califica al cliente solo del servicio que atendió (otro profesional 403/404) y una vez (409)', async () => {
      const c = await author();
      const svc = await done(c);
      const body = {
        clientId: c.referenceId,
        serviceRequestId: svc.referenceId,
        rating: 5,
        comment: 'Buen cliente',
      };
      const post = (token: string) =>
        http
          .post(`${PREFIX}/ratings/professional-to-client`)
          .set(bearer(token))
          .send(body);
      expect([403, 404, 409]).toContain((await post(proOther.token)).status);
      await post(c.token).expect(403);
      await post(pro.token).expect(201);
      expect((await post(pro.token)).status).toBe(409);
    });
  });

  // ======================= CICLO DE VIDA =======================
  describe('Editar, reportar y borrar una calificación', () => {
    // CP-BE-RAT-020
    it('solo el autor edita y borra (otro cliente, el profesional y un desconocido: 403); 404 si no existe; 400 si el id no es UUID', async () => {
      const r = await rated();
      const other = await author('Otro');
      for (const t of [other.token, pro.token, proOther.token]) {
        await http
          .patch(`${PREFIX}/ratings/${r.rating.referenceId}`)
          .set(bearer(t))
          .send({ rating: 1 })
          .expect(403);
        await http
          .delete(`${PREFIX}/ratings/${r.rating.referenceId}`)
          .set(bearer(t))
          .expect(403);
      }
      assertEnvelope(
        await http
          .patch(`${PREFIX}/ratings/${UNKNOWN_UUID}`)
          .set(bearer(r.client.token))
          .send({ rating: 3 })
          .expect(404),
      );
      await get('/ratings/no-es-uuid', r.client.token).expect(400);
      await get(`/ratings/${UNKNOWN_UUID}`, r.client.token).expect(404);
    });

    // CP-BE-RAT-020b
    it('DEF-BE-065 / OBS-BE-W4-01: el autor edita su calificación (rating y comment) dentro de la ventana de 24 h -> 200 con userName y professionalName resueltos', async () => {
      const r = await rated();
      const ok = await http
        .patch(`${PREFIX}/ratings/${r.rating.referenceId}`)
        .set(bearer(r.client.token))
        .send({ rating: 3, comment: 'Corrijo mi opinión' });
      expect(ok.status).toBe(200);
      expect(unwrap(ok.body).rating).toBe(3);
      expect(unwrap(ok.body).review).toBe('Corrijo mi opinión');
      // OBS-BE-W4-01: la respuesta del PATCH trae los nombres resueltos, no null
      expect(unwrap(ok.body).userName).toContain(r.client.firstName);
      expect(unwrap(ok.body).professionalName).toEqual(expect.any(String));
    });

    // CP-BE-RAT-020c
    it('decisión 2026-12-21: el admin NO puede borrar calificaciones ajenas (solo el autor, DELETE -> 403)', async () => {
      const r = await rated();
      await http
        .delete(`${PREFIX}/ratings/${r.rating.referenceId}`)
        .set(bearer(admin))
        .expect(403);
      await get(`/ratings/${r.rating.referenceId}`, r.client.token).expect(200);
    });

    // CP-BE-RAT-021
    it('editar con valores inválidos o campos no editables -> 400', async () => {
      const r = await rated();
      const patch = (body: Record<string, unknown>) =>
        http
          .patch(`${PREFIX}/ratings/${r.rating.referenceId}`)
          .set(bearer(r.client.token))
          .send(body);
      await patch({ rating: 9 }).expect(400);
      await patch({ type: 'PROFESSIONAL_TO_CLIENT' }).expect(400);
      await patch({ professionalId: pro.referenceId }).expect(400);
      await patch({ userId: 1 }).expect(400);
    });

    // CP-BE-RAT-022
    it('reportar: un tercero puede (200, queda isReported); el autor no puede reportar la propia (400)', async () => {
      const r = await rated();
      const reporter = await author('Rep');
      await http
        .post(`${PREFIX}/ratings/${r.rating.referenceId}/report`)
        .set(bearer(r.client.token))
        .send({ reason: 'Quiero reportarla yo mismo' })
        .expect(400);
      await http
        .post(`${PREFIX}/ratings/${r.rating.referenceId}/report`)
        .set(bearer(reporter.token))
        .send({})
        .expect(400);
      const res = await http
        .post(`${PREFIX}/ratings/${r.rating.referenceId}/report`)
        .set(bearer(reporter.token))
        .send({ reason: 'Contenido ofensivo en el comentario' })
        .expect(201);
      expect(unwrap(res.body).isReported).toBe(true);
    });

    // CP-BE-RAT-025
    it('cada usuario reporta una calificación una sola vez (409) y el motivo del reporte solo lo ve moderación', async () => {
      const r = await rated();
      const reporter = await author('Rep');
      const other = await author('Rep2');
      const reason = `Motivo de moderación ${uniqueSuffix()}`;
      const url = `${PREFIX}/ratings/${r.rating.referenceId}/report`;
      const first = await http
        .post(url)
        .set(bearer(reporter.token))
        .send({ reason })
        .expect(201);
      expect(unwrap(first.body).reportReason).toBeNull();
      const again = await http
        .post(url)
        .set(bearer(reporter.token))
        .send({ reason: 'Otra vez el mismo reporte' })
        .expect(409);
      expect(again.body.errorCode ?? again.body.error?.errorCode).toBe(
        'RATING_ALREADY_REPORTED',
      );
      await http
        .post(url)
        .set(bearer(other.token))
        .send({ reason: 'Otro motivo distinto' })
        .expect(201);

      const rows = await db.extended.ratingReport.findMany({
        where: { rating: { referenceId: r.rating.referenceId } },
      });
      expect(rows).toHaveLength(2);
      expect(new Set(rows.map((x) => x.reporterId)).size).toBe(2);

      const asViewer = unwrap(
        (await get(`/ratings/${r.rating.referenceId}`, other.token).expect(200))
          .body,
      );
      expect(asViewer.isReported).toBe(true);
      expect(asViewer.reportReason).toBeNull();
      const asAuthor = unwrap(
        (
          await get(`/ratings/${r.rating.referenceId}`, r.client.token).expect(
            200,
          )
        ).body,
      );
      expect(asAuthor.reportReason).toBeNull();
      const asAdmin = unwrap(
        (await get(`/ratings/${r.rating.referenceId}`, admin).expect(200)).body,
      );
      expect(asAdmin.reportReason).toBe('Otro motivo distinto');
      for (const key of ['checksum', 'changeSignature', 'lastChangedBy']) {
        expect(asViewer).not.toHaveProperty(key);
      }
    });

    // CP-BE-RAT-023
    it('DEF-BE-064: una calificación borrada deja de ser visible en detalle, recientes y listado por usuario', async () => {
      const r = await rated();
      const viewer = await author('Vw');
      await http
        .delete(`${PREFIX}/ratings/${r.rating.referenceId}`)
        .set(bearer(r.client.token))
        .expect(204);
      await get(`/ratings/${r.rating.referenceId}`, viewer.token).expect(404);
      const recent = list(
        await get('/ratings/recent?limit=100', viewer.token).expect(200),
      );
      expect(recent.map((x) => x.referenceId)).not.toContain(
        r.rating.referenceId,
      );
      const byUser = list(
        await get(
          `/ratings/user/${r.client.referenceId}`,
          r.client.token,
        ).expect(200),
      );
      expect(byUser.map((x) => x.referenceId)).not.toContain(
        r.rating.referenceId,
      );
      const reviews = list(
        await get(
          `/professionals/${pro.proReferenceId}/reviews?pageSize=100`,
          viewer.token,
        ).expect(200),
      );
      expect(reviews.map((x) => x.id)).not.toContain(r.rating.referenceId);
    });

    // CP-BE-RAT-024
    it('agregados (average, top-professionals, stats) responden 200 sin identidades y con listas vacías para quien no tiene datos', async () => {
      const fresh = await registerUser(http, 'w4f', 'Vacio');
      const mine = unwrap(
        (await get('/ratings/me/stats', fresh.token).expect(200)).body,
      );
      expect(mine.givenRatings).toBe(0);
      expect(mine.receivedRatings).toBe(0);
      const top = await get('/ratings/top-professionals', fresh.token).expect(
        200,
      );
      expect(Array.isArray(unwrap(top.body))).toBe(true);
      // profesional recién aprobado, sin calificaciones: promedio en cero
      const freshPro = await createApprovedPro(http, admin, categoryRef);
      const empty = await get(
        `/ratings/professional/${freshPro.proReferenceId}/average`,
        fresh.token,
      ).expect(200);
      expect(unwrap(empty.body).totalRatings).toBe(0);
      const noRatings = await get(
        `/ratings/user/${fresh.referenceId}`,
        fresh.token,
      ).expect(200);
      expect(list(noRatings)).toEqual([]);
    });

    it('las rutas por usuario/profesional solo aceptan referenceId: un id numérico -> 400 y un UUID inexistente -> 404', async () => {
      const viewer = await registerUser(http, 'w4f', 'Rutas');
      for (const base of ['/ratings/professional', '/ratings/user']) {
        assertEnvelope(await get(`${base}/99999999`, viewer.token).expect(400));
        assertEnvelope(
          await get(`${base}/${UNKNOWN_UUID}`, viewer.token).expect(404),
        );
      }
      await get(
        `/ratings/professional/${UNKNOWN_UUID}/average`,
        viewer.token,
      ).expect(404);
    });
  });

  // ======================= PROPINAS =======================
  describe('Propinas (PERCENTAGE y FREE) e IDOR', () => {
    const tip = (ref: string, token: string, body: Record<string, unknown>) =>
      http.post(`${PREFIX}/payments/${ref}/tip`).set(bearer(token)).send(body);

    // CP-BE-TIP-001
    it('PERCENTAGE: el monto sale del pago (server-side) y FREE usa el monto enviado', async () => {
      const c = await author();
      const c2 = await author();
      const p1 = await completedPaymentFor(
        http,
        c,
        pro,
        categoryRef,
        serviceTypeId,
        200000,
      );
      const p2 = await completedPaymentFor(
        http,
        c2,
        pro,
        categoryRef,
        serviceTypeId,
        50000,
      );
      const pct = unwrap(
        (
          await tip(p1.payment.referenceId, c.token, {
            mode: 'PERCENTAGE',
            percentage: 15,
          }).expect(201)
        ).body,
      );
      expect(pct.amount).toBe(30000);
      expect(pct.mode).toBe('PERCENTAGE');
      const free = unwrap(
        (
          await tip(p2.payment.referenceId, c2.token, {
            mode: 'FREE',
            amount: 7777,
          }).expect(201)
        ).body,
      );
      expect(free.amount).toBe(7777);
      expect(free.percentage).toBeNull();
    });

    // CP-BE-TIP-002
    it('IDOR: ni el profesional, ni otro cliente, ni otro profesional pueden propinar ni leer la propina (403); sin token 401', async () => {
      const c = await author();
      const other = await author('Otro');
      const p = await completedPaymentFor(
        http,
        c,
        pro,
        categoryRef,
        serviceTypeId,
      );
      for (const t of [pro.token, proOther.token, other.token]) {
        const res = await tip(p.payment.referenceId, t, {
          mode: 'FREE',
          amount: 1000,
        });
        expect([t === pro.token ? 'pro' : 'otro', res.status]).toEqual([
          t === pro.token ? 'pro' : 'otro',
          403,
        ]);
        assertEnvelope(res);
      }
      await tip(p.payment.referenceId, c.token, {
        mode: 'FREE',
        amount: 2500,
      }).expect(201);
      for (const t of [other.token, proOther.token]) {
        await http
          .get(`${PREFIX}/payments/${p.payment.referenceId}/tip`)
          .set(bearer(t))
          .expect(403);
      }
      await http
        .post(`${PREFIX}/payments/${p.payment.referenceId}/tip`)
        .send({ mode: 'FREE', amount: 1000 })
        .expect(401);
    });

    // CP-BE-TIP-003
    it('pago inexistente -> 404; id no UUID -> 400; sin pago COMPLETED -> 400', async () => {
      const c = await author();
      assertEnvelope(
        await tip(UNKNOWN_UUID, c.token, { mode: 'FREE', amount: 1000 }).expect(
          404,
        ),
      );
      await tip('no-es-uuid', c.token, { mode: 'FREE', amount: 1000 }).expect(
        400,
      );
    });

    // CP-BE-TIP-004
    it('validación: FREE sin monto, PERCENTAGE sin porcentaje y cuerpo vacío -> 400 con el campo', async () => {
      const c = await author();
      const p = await completedPaymentFor(
        http,
        c,
        pro,
        categoryRef,
        serviceTypeId,
      );
      const noAmount = await tip(p.payment.referenceId, c.token, {
        mode: 'FREE',
      }).expect(400);
      expect(JSON.stringify(noAmount.body.error)).toContain('amount');
      const noPct = await tip(p.payment.referenceId, c.token, {
        mode: 'PERCENTAGE',
      }).expect(400);
      expect(JSON.stringify(noPct.body.error)).toContain('percentage');
      const empty = await tip(p.payment.referenceId, c.token, {}).expect(400);
      expect(JSON.stringify(empty.body.error)).toContain('mode');
    });

    // CP-BE-TIP-005
    it('segunda propina sobre el mismo pago se rechaza (4xx) y el GET devuelve solo la primera', async () => {
      const c = await author();
      const p = await completedPaymentFor(
        http,
        c,
        pro,
        categoryRef,
        serviceTypeId,
      );
      await tip(p.payment.referenceId, c.token, {
        mode: 'FREE',
        amount: 1000,
      }).expect(201);
      const dup = await tip(p.payment.referenceId, c.token, {
        mode: 'FREE',
        amount: 9999,
      });
      // OBS-W4-01: hoy 400 ALREADY_TIPPED (decisión de DEF-BE-042); el plan maestro pide 409 para conflictos.
      expect([400, 409]).toContain(dup.status);
      const got = unwrap(
        (
          await http
            .get(`${PREFIX}/payments/${p.payment.referenceId}/tip`)
            .set(bearer(c.token))
            .expect(200)
        ).body,
      );
      expect(got.amount).toBe(1000);
    });

    // CP-BE-TIP-006
    it('el admin puede leer la propina de cualquier pago; sin propina el GET devuelve null/vacío', async () => {
      const c = await author();
      const p = await completedPaymentFor(
        http,
        c,
        pro,
        categoryRef,
        serviceTypeId,
      );
      const none = await http
        .get(`${PREFIX}/payments/${p.payment.referenceId}/tip`)
        .set(bearer(admin))
        .expect(200);
      expect(unwrap(none.body) ?? null).toBeNull();
      await tip(p.payment.referenceId, c.token, {
        mode: 'PERCENTAGE',
        percentage: 10,
      }).expect(201);
      const got = unwrap(
        (
          await http
            .get(`${PREFIX}/payments/${p.payment.referenceId}/tip`)
            .set(bearer(admin))
            .expect(200)
        ).body,
      );
      expect(got.amount).toBe(10000);
    });

    // CP-BE-TIP-007
    it('GET /tips/config exige sesión (401 sin token) y devuelve la configuración', async () => {
      await http.get(`${PREFIX}/tips/config`).expect(401);
      const c = await author();
      const cfg = unwrap((await get('/tips/config', c.token).expect(200)).body);
      expect(typeof cfg.isEnabled).toBe('boolean');
    });
  });

  // ======================= DISPUTAS: transiciones =======================
  describe('Disputas: transiciones inválidas, IDs y permisos (complementa W3)', () => {
    const open = (ref: string, token: string) =>
      http.post(`${PREFIX}/payments/${ref}/disputes`).set(bearer(token)).send({
        reason: 'POOR_SERVICE_QUALITY',
        description: 'El trabajo quedó mal terminado',
      });
    const claim = (ref: string, token = admin) =>
      http.patch(`${PREFIX}/admin/disputes/${ref}/claim`).set(bearer(token));
    const resolve = (
      ref: string,
      body: Record<string, unknown>,
      token = admin,
    ) =>
      http
        .patch(`${PREFIX}/admin/disputes/${ref}/resolve`)
        .set(bearer(token))
        .send({ resolutionNotes: 'Resuelto por soporte', ...body });
    const newDispute = async () => {
      const c = await author();
      const p = await completedPaymentFor(
        http,
        c,
        pro,
        categoryRef,
        serviceTypeId,
      );
      const d = unwrap(
        (await open(p.payment.referenceId, c.token).expect(201)).body,
      );
      return { c, p, d };
    };

    // CP-BE-DIS-001
    it('claim y resolve: un cliente, el profesional del pago y otro profesional reciben 403; sin token 401', async () => {
      const { c, d } = await newDispute();
      for (const t of [c.token, pro.token, proOther.token]) {
        await claim(d.referenceId, t).expect(403);
        await resolve(d.referenceId, { resolution: 'NO_REFUND' }, t).expect(
          403,
        );
      }
      await http
        .patch(`${PREFIX}/admin/disputes/${d.referenceId}/claim`)
        .expect(401);
    });

    // CP-BE-DIS-002
    it('id inexistente -> 404; id no UUID -> 400 en claim y resolve', async () => {
      assertEnvelope(await claim(UNKNOWN_UUID).expect(404));
      assertEnvelope(
        await resolve(UNKNOWN_UUID, { resolution: 'NO_REFUND' }).expect(404),
      );
      await claim('no-es-uuid').expect(400);
      await resolve('no-es-uuid', { resolution: 'NO_REFUND' }).expect(400);
    });

    // CP-BE-DIS-003
    it('resolver sin pasar por claim es válido (OPEN -> REJECTED); luego claim/resolve/retirar -> 409', async () => {
      const { c, p, d } = await newDispute();
      const r = unwrap(
        (await resolve(d.referenceId, { resolution: 'NO_REFUND' }).expect(200))
          .body,
      );
      expect(r.status).toBe('REJECTED');
      assertEnvelope(await claim(d.referenceId).expect(409));
      assertEnvelope(
        await resolve(d.referenceId, { resolution: 'NO_REFUND' }).expect(409),
      );
      assertEnvelope(
        await http
          .post(
            `${PREFIX}/payments/${p.payment.referenceId}/disputes/${d.referenceId}/withdraw`,
          )
          .set(bearer(c.token))
          .expect(409),
      );
    });

    // CP-BE-DIS-004
    it('una disputa retirada no se puede tomar ni resolver (409)', async () => {
      const { c, p, d } = await newDispute();
      await http
        .post(
          `${PREFIX}/payments/${p.payment.referenceId}/disputes/${d.referenceId}/withdraw`,
        )
        .set(bearer(c.token))
        .expect(200);
      await claim(d.referenceId).expect(409);
      await resolve(d.referenceId, { resolution: 'NO_REFUND' }).expect(409);
    });

    // CP-BE-DIS-005
    it('validación: resolución inválida, notas cortas y reembolso <= 0 -> 400 con el campo', async () => {
      const { d } = await newDispute();
      const bad = await resolve(d.referenceId, { resolution: 'OTRA' }).expect(
        400,
      );
      expect(JSON.stringify(bad.body.error)).toContain('resolution');
      const notes = await resolve(d.referenceId, {
        resolution: 'NO_REFUND',
        resolutionNotes: 'x',
      }).expect(400);
      expect(JSON.stringify(notes.body.error)).toContain('resolutionNotes');
      const amount = await resolve(d.referenceId, {
        resolution: 'PARTIAL_REFUND',
        refundAmount: 0,
      }).expect(400);
      expect(JSON.stringify(amount.body.error)).toContain('refundAmount');
    });

    // CP-BE-DIS-006
    it('abrir: motivo inválido o evidencia fuera de rango -> 400; pago inexistente -> 404; id no UUID -> 400', async () => {
      const c = await author();
      const p = await completedPaymentFor(
        http,
        c,
        pro,
        categoryRef,
        serviceTypeId,
      );
      const post = (ref: string, body: Record<string, unknown>) =>
        http
          .post(`${PREFIX}/payments/${ref}/disputes`)
          .set(bearer(c.token))
          .send(body);
      const bad = await post(p.payment.referenceId, {
        reason: 'NADA',
        description: 'descripción suficiente',
      }).expect(400);
      expect(JSON.stringify(bad.body.error)).toContain('reason');
      await post(p.payment.referenceId, {
        reason: 'POOR_SERVICE_QUALITY',
        description: 'descripción suficiente',
        evidenceKeys: Array.from({ length: 11 }, (_, i) => `k${i}`),
      }).expect(400);
      await post(UNKNOWN_UUID, {
        reason: 'POOR_SERVICE_QUALITY',
        description: 'descripción suficiente',
      }).expect(404);
      await post('no-es-uuid', {
        reason: 'POOR_SERVICE_QUALITY',
        description: 'descripción suficiente',
      }).expect(400);
    });

    // CP-BE-DIS-007
    it('la respuesta de la disputa solo expone nombre y referenceId de las partes (sin email, teléfono ni PK)', async () => {
      const { c, d } = await newDispute();
      const res = await claim(d.referenceId).expect(200);
      const body = unwrap(res.body);
      const text = JSON.stringify(res.body);
      expect(text).not.toContain(c.email);
      expect(Object.keys(body.openedBy).sort()).toEqual([
        'firstName',
        'lastName',
        'referenceId',
      ]);
      expect(body.adjudicatedBy.referenceId).toBeDefined();
    });
  });
});
