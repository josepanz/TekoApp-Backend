/* eslint-disable */
/**
 * Suite: control de acceso por dueño en los dominios que no cubrían las suites anteriores
 * (servicios, profesionales, promociones, fotos adjuntas y notificaciones). Cada caso usa dos
 * usuarios del mismo rol, uno de otro rol y una llamada sin token.
 * Casos: CP-BE-IDOR-001..010 (ver test/qa/casos/CP-IDOR.md)
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed; fixture admin; clientes y profesionales se crean por API.
 * Trazabilidad: roadmap Fase S, S2 "A01 / API1 / API5" (matriz endpoint × rol × dueño).
 */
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
  acceptConsent,
  ApprovedPro,
  createApprovedPro,
  createService,
  firstServiceTypeId,
  NewUser,
  plomeriaCategoryId,
  registerUser,
  tinyPng,
} from './helpers/w2';
import { completedService, makeOffer, newBudgetService } from './helpers/w3';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';

describe('Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let admin: string;
  let categoryId: number;
  let serviceTypeId: number;
  let clienteA: NewUser;
  let clienteB: NewUser;
  let proA: ApprovedPro;
  let proB: ApprovedPro;

  const uploadImage = async (token: string) =>
    unwrap(
      (
        await http
          .post(`${PREFIX}/uploads/image`)
          .set(bearer(token))
          .attach('file', tinyPng(), {
            filename: `i-${uniqueSuffix()}.png`,
            contentType: 'image/png',
          })
          .expect(201)
      ).body,
    ).key as string;
  const presigned = (token: string, key: string) =>
    http
      .get(`${PREFIX}/uploads/presigned-url`)
      .query({ key })
      .set(bearer(token));

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    admin = (await login(http, FIXTURE.admin.email, FIXTURE.admin.password))
      .accessToken;
    categoryId = await plomeriaCategoryId(http);
    serviceTypeId = await firstServiceTypeId(http);
    clienteA = await registerUser(http, 'idor_cli_a');
    clienteB = await registerUser(http, 'idor_cli_b');
    proA = await createApprovedPro(http, admin, categoryId);
    proB = await createApprovedPro(http, admin, categoryId);
  });

  afterAll(async () => {
    await ctx?.close();
  });

  describe('Servicios', () => {
    // CP-BE-IDOR-001
    it('my-services con rol profesional no devuelve servicios a quien no tiene perfil profesional', async () => {
      await createService(
        http,
        clienteA.token,
        categoryId,
        serviceTypeId,
      ).expect(201);
      for (const status of [undefined, 'PENDING']) {
        const res = await http
          .get(`${PREFIX}/services/my-services`)
          .query({ role: 'professional', ...(status ? { status } : {}) })
          .set(bearer(clienteB.token))
          .expect(200);
        expect(unwrap(res.body)).toEqual([]);
      }
      await http
        .get(`${PREFIX}/services/my-services`)
        .query({ role: 'professional' })
        .expect(401);
    });

    // CP-BE-IDOR-002
    it('el detalle de un servicio PENDING muestra a cada profesional solo su oferta; el cliente dueño ve todas', async () => {
      const svc = await newBudgetService(
        http,
        clienteA.token,
        categoryId,
        serviceTypeId,
      );
      const offerA = await makeOffer(http, svc.referenceId, proA.token, 80000);
      const offerB = await makeOffer(http, svc.referenceId, proB.token, 90000);
      const requestsFor = async (token: string) =>
        (
          unwrap(
            (
              await http
                .get(`${PREFIX}/services/${svc.referenceId}`)
                .set(bearer(token))
                .expect(200)
            ).body,
          ).requests as any[]
        ).map((r) => r.referenceId);

      expect(await requestsFor(proB.token)).toEqual([offerB.referenceId]);
      expect(await requestsFor(proA.token)).toEqual([offerA.referenceId]);
      expect((await requestsFor(clienteA.token)).sort()).toEqual(
        [offerA.referenceId, offerB.referenceId].sort(),
      );
      await http
        .get(`${PREFIX}/services/${svc.referenceId}`)
        .set(bearer(clienteB.token))
        .expect(403);
      await http.get(`${PREFIX}/services/${svc.referenceId}`).expect(401);
    });

    // CP-BE-IDOR-003
    it('una solicitud no acepta como foto un archivo de otro usuario ni una key con carpetas; la subida propia sí', async () => {
      const own = await uploadImage(clienteA.token);
      await createService(http, clienteA.token, categoryId, serviceTypeId, {
        images: [own],
      }).expect(201);

      // La misma key ya adjunta a la solicitud de cliente A
      await createService(http, clienteB.token, categoryId, serviceTypeId, {
        images: [own],
      }).expect(400);
      // Una key con la forma de otro tipo de archivo (documentos de identidad, contratos)
      for (const key of [
        `onboarding/merchants/${clienteA.referenceId}/1/doc.jpg`,
        `contracts/${clienteA.referenceId}.pdf`,
      ]) {
        await createService(http, clienteB.token, categoryId, serviceTypeId, {
          images: [key],
        }).expect(400);
      }
      expect((await presigned(clienteB.token, own)).status).toBe(403);

      const mine = await uploadImage(clienteB.token);
      await createService(http, clienteB.token, categoryId, serviceTypeId, {
        images: [mine],
      }).expect(201);
    });

    // CP-BE-IDOR-004
    it('la bitácora no acepta fotos de la solicitud de otro cliente ni keys con carpetas; la subida propia sí', async () => {
      await acceptConsent(http, proB.token, 'IMAGE_USAGE_CONSENT');
      const foreignImage = await uploadImage(clienteA.token);
      await createService(http, clienteA.token, categoryId, serviceTypeId, {
        images: [foreignImage],
      }).expect(201);
      const svc = await newBudgetService(
        http,
        clienteB.token,
        categoryId,
        serviceTypeId,
        { fixedPrice: 50000 },
      );
      await http
        .post(`${PREFIX}/services/${svc.referenceId}/accept`)
        .set(bearer(proB.token))
        .expect(201);
      await http
        .post(`${PREFIX}/services/${svc.referenceId}/start`)
        .set(bearer(proB.token))
        .expect(201);

      await http
        .post(`${PREFIX}/services/${svc.referenceId}/progress`)
        .set(bearer(proB.token))
        .send({ note: 'avance', images: [foreignImage] })
        .expect(400);
      await http
        .post(`${PREFIX}/services/${svc.referenceId}/progress`)
        .set(bearer(proB.token))
        .send({ note: 'avance', images: ['0123456789abcdef/../x.png'] })
        .expect(400);
      const own = await uploadImage(proB.token);
      await http
        .post(`${PREFIX}/services/${svc.referenceId}/progress`)
        .set(bearer(proB.token))
        .send({ note: 'avance', images: [own] })
        .expect(201);
    });

    it.todo(
      'el marketplace de servicios devuelve del cliente solo nombre y avatar (pendiente: DTO de respuesta, S2-API3)',
    );
    it.todo(
      'el profesional asignado no modifica los montos acordados del servicio (pendiente: reglas de edición por rol)',
    );
  });

  describe('Profesionales', () => {
    // CP-BE-IDOR-005
    it('los servicios y estadísticas de un profesional solo los ven él y gestión; otro cliente u otro profesional 404; sin token 401', async () => {
      await completedService(
        http,
        clienteA.token,
        proA,
        categoryId,
        serviceTypeId,
        120000,
      );
      for (const path of ['services', 'stats']) {
        const url = `${PREFIX}/professionals/${proA.proId}/${path}`;
        for (const token of [proA.token, admin]) {
          await http.get(url).set(bearer(token)).expect(200);
        }
        for (const token of [clienteB.token, proB.token]) {
          const res = await http.get(url).set(bearer(token)).expect(404);
          expect(JSON.stringify(res.body)).not.toContain(clienteA.email);
          expect(JSON.stringify(res.body)).not.toContain('totalEarnings');
        }
        await http.get(url).expect(401);
      }
      // El perfil del profesional aprobado sigue visible para los clientes.
      await http
        .get(`${PREFIX}/professionals/${proA.proId}/reviews`)
        .set(bearer(clienteB.token))
        .expect(200);
    });

    it.todo(
      'el perfil y los listados de profesionales no exponen contacto, documento ni ubicación exacta (pendiente: DTO de respuesta, S2-API3)',
    );
  });

  describe('Promociones', () => {
    // CP-BE-IDOR-006
    it('validar o aplicar una promoción sobre la solicitud de otro cliente no la aplica ni registra uso', async () => {
      const day = 24 * 60 * 60 * 1000;
      const promo = await db.extended.promotion.create({
        data: {
          code: `IDOR${uniqueSuffix()}`.toUpperCase(),
          name: 'Promo IDOR',
          type: 'PERCENTAGE',
          discountPercentage: 10,
          validFrom: new Date(Date.now() - day),
          validUntil: new Date(Date.now() + 30 * day),
          maxUsage: -1,
          maxUsagePerUser: 5,
        } as any,
      });
      const svcA = unwrap(
        (
          await createService(
            http,
            clienteA.token,
            categoryId,
            serviceTypeId,
          ).expect(201)
        ).body,
      );
      const validate = await http
        .post(`${PREFIX}/promotions/validate`)
        .set(bearer(clienteB.token))
        .send({
          code: promo.code,
          serviceAmount: 100000,
          serviceId: svcA.referenceId,
        });
      expect(validate.status).toBeLessThan(300);
      expect(unwrap(validate.body).isValid).toBe(false);

      const apply = await http
        .post(`${PREFIX}/promotions/apply`)
        .set(bearer(clienteB.token))
        .send({
          promotionCode: promo.code,
          serviceAmount: 100000,
          serviceId: svcA.referenceId,
        });
      expect(apply.status).toBeLessThan(300);
      expect(unwrap(apply.body).success).toBe(false);
      expect(
        await db.extended.promotionUsage.count({
          where: { promotionId: promo.id },
        }),
      ).toBe(0);

      // El dueño de la solicitud sí la aplica
      const own = await http
        .post(`${PREFIX}/promotions/apply`)
        .set(bearer(clienteA.token))
        .send({
          promotionCode: promo.code,
          serviceAmount: 100000,
          serviceId: svcA.referenceId,
        });
      expect(unwrap(own.body).success).toBe(true);
      await http
        .post(`${PREFIX}/promotions/apply`)
        .send({ promotionCode: promo.code, serviceAmount: 100000 })
        .expect(401);
    });
  });

  describe('Notificaciones', () => {
    const inbox = async (token: string) =>
      unwrap(
        (
          await http
            .get(`${PREFIX}/notifications?limit=50`)
            .set(bearer(token))
            .expect(200)
        ).body,
      ) as any[];

    // CP-BE-IDOR-007
    it('no marca como leída ni borra la notificación de otro usuario; sin token 401', async () => {
      const title = `Aviso ${uniqueSuffix()}`;
      await http
        .post(`${PREFIX}/notifications`)
        .set(bearer(clienteA.token))
        .send({ title, message: 'prueba', type: 'service_request' })
        .expect(201);
      const mine = (await inbox(clienteA.token)).find((n) => n.title === title);
      expect(mine).toBeDefined();
      const id = (mine.id ?? mine._id) as string;

      for (const token of [clienteB.token, proB.token]) {
        const read = await http
          .put(`${PREFIX}/notifications/${id}/read`)
          .set(bearer(token));
        expect(read.status).toBeLessThan(300);
        expect(JSON.stringify(read.body)).not.toContain(title);
        await http
          .delete(`${PREFIX}/notifications/${id}`)
          .set(bearer(token))
          .expect(204);
        expect((await inbox(token)).some((n) => n.title === title)).toBe(false);
      }
      const after = (await inbox(clienteA.token)).find(
        (n) => n.title === title,
      );
      expect(after).toBeDefined();
      expect(after.readAt ?? null).toBeNull();

      await http.put(`${PREFIX}/notifications/${id}/read`).expect(401);
      await http.delete(`${PREFIX}/notifications/${id}`).expect(401);
    });

    // CP-BE-IDOR-008
    it('no borra el token de dispositivo de otro usuario; el dueño sí', async () => {
      const token = `fcm-idor-${uniqueSuffix()}`;
      const created = unwrap(
        (
          await http
            .post(`${PREFIX}/notifications/fcm-tokens`)
            .set(bearer(clienteA.token))
            .send({ token, deviceType: 'ANDROID' })
            .expect(201)
        ).body,
      );
      const ref = created.referenceId as string;
      for (const other of [clienteB.token, proB.token]) {
        await http
          .delete(`${PREFIX}/notifications/fcm-tokens/${ref}`)
          .set(bearer(other))
          .expect(204);
      }
      expect(
        await db.extended.fcmTokens.count({ where: { referenceId: ref } }),
      ).toBe(1);
      await http
        .delete(`${PREFIX}/notifications/fcm-tokens/${ref}`)
        .expect(401);
      await http
        .delete(`${PREFIX}/notifications/fcm-tokens/${ref}`)
        .set(bearer(clienteA.token))
        .expect(204);
      expect(
        await db.extended.fcmTokens.count({ where: { referenceId: ref } }),
      ).toBe(0);
    });
  });
});
