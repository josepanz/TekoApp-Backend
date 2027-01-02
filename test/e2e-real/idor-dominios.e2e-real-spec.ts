/* eslint-disable */
/**
 * Suite: control de acceso por dueño en los dominios que no cubrían las suites anteriores
 * (servicios, profesionales, promociones, fotos adjuntas y notificaciones). Cada caso usa dos
 * usuarios del mismo rol, uno de otro rol y una llamada sin token.
 * Casos: CP-BE-IDOR-001..012 (ver test/qa/casos/CP-IDOR.md); 009-010 = campos de respuesta (S2-API3);
 *        011 = montos bloqueados (H-06); 012 = filtro por zona alineado a la grilla (S2-API3)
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
  plomeriaCategoryRef,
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
  let categoryRef: string;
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
    categoryRef = await plomeriaCategoryRef(http);
    serviceTypeId = await firstServiceTypeId(http);
    clienteA = await registerUser(http, 'idor_cli_a');
    clienteB = await registerUser(http, 'idor_cli_b');
    proA = await createApprovedPro(http, admin, categoryRef);
    proB = await createApprovedPro(http, admin, categoryRef);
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
        categoryRef,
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
        categoryRef,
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
      await createService(http, clienteA.token, categoryRef, serviceTypeId, {
        images: [own],
      }).expect(201);

      // La misma key ya adjunta a la solicitud de cliente A
      await createService(http, clienteB.token, categoryRef, serviceTypeId, {
        images: [own],
      }).expect(400);
      // Una key con la forma de otro tipo de archivo (documentos de identidad, contratos)
      for (const key of [
        `onboarding/merchants/${clienteA.referenceId}/1/doc.jpg`,
        `contracts/${clienteA.referenceId}.pdf`,
      ]) {
        await createService(http, clienteB.token, categoryRef, serviceTypeId, {
          images: [key],
        }).expect(400);
      }
      expect((await presigned(clienteB.token, own)).status).toBe(403);

      const mine = await uploadImage(clienteB.token);
      await createService(http, clienteB.token, categoryRef, serviceTypeId, {
        images: [mine],
      }).expect(201);
    });

    // CP-BE-IDOR-004
    it('la bitácora no acepta fotos de la solicitud de otro cliente ni keys con carpetas; la subida propia sí', async () => {
      await acceptConsent(http, proB.token, 'IMAGE_USAGE_CONSENT');
      const foreignImage = await uploadImage(clienteA.token);
      await createService(http, clienteA.token, categoryRef, serviceTypeId, {
        images: [foreignImage],
      }).expect(201);
      const svc = await newBudgetService(
        http,
        clienteB.token,
        categoryRef,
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

    // CP-BE-IDOR-009
    it('el marketplace devuelve del cliente solo el nombre, la dirección reducida y coordenadas aproximadas; el dueño y el asignado ven todo', async () => {
      const exact = { latitude: -25.2841237, longitude: -57.5632481 };
      const address = 'Av. Mcal. López 3456, Villa Morra, Asunción';
      const svc = unwrap(
        (
          await createService(
            http,
            clienteA.token,
            categoryRef,
            serviceTypeId,
            {
              ...exact,
              address,
            },
          ).expect(201)
        ).body,
      );
      const ref = svc.referenceId as string;
      const assertMarketplace = (item: any) => {
        expect(item).toBeDefined();
        expect(item.isLocationApproximate).toBe(true);
        expect(item.address).toBe('Villa Morra, Asunción');
        expect(item.latitude).not.toBe(exact.latitude);
        expect(item.longitude).not.toBe(exact.longitude);
        expect(Math.abs(item.latitude - exact.latitude)).toBeLessThan(0.0031);
        expect(item).not.toHaveProperty('id');
        expect(item).not.toHaveProperty('userId');
        expect(item).not.toHaveProperty('categoryId');
        expect(item.categoryReferenceId).toBe(categoryRef);
        expect(Object.keys(item.users).sort()).toEqual(
          ['firstName', 'lastName', 'referenceId'].sort(),
        );
        const json = JSON.stringify(item);
        expect(json).not.toContain(clienteA.email);
        expect(json).not.toContain('3456');
        expect(json).not.toContain('documentNumber');
        expect(json).not.toContain('lastLogin');
      };

      const nearby = unwrap(
        (
          await http
            .get(`${PREFIX}/services/nearby`)
            .query({ ...exact, radius: 5 })
            .set(bearer(proB.token))
            .expect(200)
        ).body,
      ) as any[];
      assertMarketplace(nearby.find((s) => s.referenceId === ref));

      const list = unwrap(
        (
          await http
            .get(`${PREFIX}/services`)
            .query({ ...exact, radius: 5, pageSize: 100 })
            .set(bearer(proB.token))
            .expect(200)
        ).body,
      );
      assertMarketplace(
        (list.data as any[]).find((s) => s.referenceId === ref),
      );

      const detailFor = async (token: string) =>
        unwrap(
          (
            await http
              .get(`${PREFIX}/services/${ref}`)
              .set(bearer(token))
              .expect(200)
          ).body,
        );
      assertMarketplace(await detailFor(proB.token));

      const asOwner = await detailFor(clienteA.token);
      expect(asOwner.isLocationApproximate).toBe(false);
      expect(asOwner.address).toBe(address);
      expect(asOwner.latitude).toBeCloseTo(exact.latitude, 6);
      expect(asOwner.users.email).toBe(clienteA.email);
      expect(JSON.stringify(asOwner)).not.toContain('documentNumber');

      // El admin ve la vista completa también en el listado.
      const adminNearby = unwrap(
        (
          await http
            .get(`${PREFIX}/services/nearby`)
            .query({ ...exact, radius: 5 })
            .set(bearer(admin))
            .expect(200)
        ).body,
      ) as any[];
      expect(adminNearby.find((s) => s.referenceId === ref).address).toBe(
        address,
      );

      // Tras aceptar, el profesional asignado ve la dirección completa y el contacto del cliente.
      await http
        .post(`${PREFIX}/services/${ref}/accept`)
        .set(bearer(proA.token))
        .expect(201);
      const asAssigned = await detailFor(proA.token);
      expect(asAssigned.isLocationApproximate).toBe(false);
      expect(asAssigned.address).toBe(address);
      expect(asAssigned.users.email).toBe(clienteA.email);
      // Ya asignado a otro, el competidor deja de verlo.
      await http
        .get(`${PREFIX}/services/${ref}`)
        .set(bearer(proB.token))
        .expect(403);
    });

    // CP-BE-IDOR-011 (H-06)
    it('ni el profesional asignado ni el cliente modifican los montos acordados después de aceptar (409 SERVICE_PRICE_LOCKED)', async () => {
      const svc = await newBudgetService(
        http,
        clienteA.token,
        categoryRef,
        serviceTypeId,
        { fixedPrice: 150000 },
      );
      const ref = svc.referenceId;
      await http
        .post(`${PREFIX}/services/${ref}/accept`)
        .set(bearer(proA.token))
        .expect(201);

      for (const [token, body] of [
        [proA.token, { fixedPrice: 9999999 }],
        [proA.token, { hourlyRate: 9999999 }],
        [clienteA.token, { fixedPrice: 1000 }],
      ] as const) {
        const res = await http
          .put(`${PREFIX}/services/${ref}`)
          .set(bearer(token))
          .send(body)
          .expect(409);
        expect(res.body.error.errorCode).toBe('SERVICE_PRICE_LOCKED');
      }
      // Reenviar el mismo monto junto con otro cambio no es un cambio de precio.
      await http
        .put(`${PREFIX}/services/${ref}`)
        .set(bearer(clienteA.token))
        .send({ fixedPrice: 150000, additionalNotes: 'Timbre roto' })
        .expect(200);

      await http
        .post(`${PREFIX}/services/${ref}/start`)
        .set(bearer(proA.token))
        .expect(201);
      await http
        .post(`${PREFIX}/services/${ref}/complete`)
        .set(bearer(proA.token))
        .expect(201);
      const detail = unwrap(
        (
          await http
            .get(`${PREFIX}/services/${ref}`)
            .set(bearer(clienteA.token))
            .expect(200)
        ).body,
      );
      expect(Number(detail.fixedPrice)).toBe(150000);
    });
  });

  describe('Profesionales', () => {
    // CP-BE-IDOR-005
    it('los servicios y estadísticas de un profesional solo los ven él y gestión; otro cliente u otro profesional 404; sin token 401', async () => {
      await completedService(
        http,
        clienteA.token,
        proA,
        categoryRef,
        serviceTypeId,
        120000,
      );
      for (const path of ['services', 'stats']) {
        const url = `${PREFIX}/professionals/${proA.proReferenceId}/${path}`;
        for (const token of [proA.token, admin]) {
          await http.get(url).set(bearer(token)).expect(200);
        }
        for (const token of [clienteB.token, proB.token]) {
          const res = await http.get(url).set(bearer(token)).expect(404);
          expect(JSON.stringify(res.body)).not.toContain(clienteA.email);
          expect(JSON.stringify(res.body)).not.toContain('totalEarnings');
        }
        await http.get(url).expect(401);
        // Un id interno numérico ya no es un identificador válido en la ruta.
        await http
          .get(`${PREFIX}/professionals/${proA.proId}/${path}`)
          .set(bearer(proA.token))
          .expect(400);
      }
      // El perfil del profesional aprobado sigue visible para los clientes.
      await http
        .get(`${PREFIX}/professionals/${proA.proReferenceId}/reviews`)
        .set(bearer(clienteB.token))
        .expect(200);
    });

    // CP-BE-IDOR-010
    it('el perfil y los listados de profesionales no exponen contacto, documento ni ubicación exacta; el propio profesional y admin sí', async () => {
      const exact = { latitude: -25.3012345, longitude: -57.6123456 };
      const skill = `s2api3${uniqueSuffix()}`;
      // Cliente sin ningún servicio con proB (clienteB ya tiene uno en curso con él, por la bitácora).
      const viewer = await registerUser(http, 'idor_cli_c');
      await http
        .put(`${PREFIX}/professionals/reference/${proB.proReferenceId}`)
        .set(bearer(proB.token))
        .send({ skills: [skill] })
        .expect(200);
      await http
        .post(`${PREFIX}/professionals/${proB.proReferenceId}/availability`)
        .set(bearer(proB.token))
        .send({ isAvailable: true })
        .expect(201);
      await http
        .post(`${PREFIX}/professionals/${proB.proReferenceId}/location`)
        .set(bearer(proB.token))
        .send(exact)
        .expect(201);
      const proRow = await db.extended.users.findFirstOrThrow({
        where: { email: proB.email },
        select: { phoneNumber: true, documentNumber: true },
      });
      const forbidden = [
        proB.email,
        proRow.phoneNumber,
        proRow.documentNumber,
      ].filter((v): v is string => !!v);
      const assertPublic = (item: any) => {
        expect(item).toBeDefined();
        expect(item).not.toHaveProperty('userId');
        expect(item).not.toHaveProperty('id');
        expect(item).not.toHaveProperty('categoryId');
        expect(item.referenceId).toBe(proB.proReferenceId);
        expect(item.category.referenceId).toBe(categoryRef);
        expect(item.category).not.toHaveProperty('id');
        expect(Object.keys(item.user).sort()).toEqual(
          ['avatarUrl', 'firstName', 'lastName', 'referenceId'].sort(),
        );
        expect(item.isLocationApproximate).toBe(true);
        expect(item.currentLatitude).not.toBe(exact.latitude);
        expect(Math.abs(item.currentLatitude - exact.latitude)).toBeLessThan(
          0.0031,
        );
        const json = JSON.stringify(item);
        for (const value of forbidden) expect(json).not.toContain(value);
        for (const key of [
          'documentNumber',
          'lastLogin',
          'checksum',
          'shareContactInfo',
        ]) {
          expect(json).not.toContain(key);
        }
      };
      const get = async (path: string, token: string, query = {}) =>
        unwrap(
          (
            await http
              .get(`${PREFIX}/professionals${path}`)
              .query(query)
              .set(bearer(token))
              .expect(200)
          ).body,
        );
      const findB = (items: any[]) =>
        items.find((p) => p.referenceId === proB.proReferenceId);

      assertPublic(
        await get(`/reference/${proB.proReferenceId}`, viewer.token),
      );
      assertPublic(await get(`/reference/${proB.proReferenceId}`, proA.token));
      assertPublic(
        findB(
          (
            await get('', viewer.token, {
              pageSize: 100,
              categoryReferenceId: categoryRef,
              ...exact,
              radius: 1,
            })
          ).data,
        ),
      );
      assertPublic(
        findB(await get('/nearby', viewer.token, { ...exact, radius: 5 })),
      );
      assertPublic(
        findB(
          (
            await get('/search/skills', viewer.token, {
              skills: skill,
              pageSize: 100,
            })
          ).data,
        ),
      );

      // clienteB tiene un servicio en curso con proB: ve su contacto y la ubicación exacta.
      const linked = await get(
        `/reference/${proB.proReferenceId}`,
        clienteB.token,
      );
      expect(linked.user.email).toBe(proB.email);
      expect(linked.isLocationApproximate).toBe(false);

      const own = await get('/me', proB.token);
      expect(own.user.email).toBe(proB.email);
      expect(own.isLocationApproximate).toBe(false);
      expect(own.currentLatitude).toBeCloseTo(exact.latitude, 6);
      const asAdmin = await get(`/reference/${proB.proReferenceId}`, admin);
      expect(asAdmin.user.email).toBe(proB.email);
      expect(asAdmin.isLocationApproximate).toBe(false);
      expect(JSON.stringify(asAdmin)).not.toContain('documentNumber');

      await http
        .get(`${PREFIX}/professionals/reference/${proB.proReferenceId}`)
        .expect(401);
      // La ruta vieja por id interno ya no existe como detalle: el id numérico no es un referenceId.
      await http
        .get(`${PREFIX}/professionals/reference/${proB.proId}`)
        .set(bearer(admin))
        .expect(400);
      // Otro profesional no edita el perfil ajeno por su referenceId.
      await http
        .put(`${PREFIX}/professionals/reference/${proB.proReferenceId}`)
        .set(bearer(proA.token))
        .send({ skills: ['intruso'] })
        .expect((r) => expect([403, 404]).toContain(r.status));
    });

    // CP-BE-IDOR-012
    it('el filtro por zona responde igual para bordes dentro de la misma celda de la grilla', async () => {
      // Celdas de 0.002°: -25.288 <= lat < -25.286. La posición queda a 0.0005° del borde de la celda.
      const exact = { latitude: -25.2875, longitude: -57.6123 };
      const viewer = await registerUser(http, 'idor_cli_geo');
      await http
        .post(`${PREFIX}/professionals/${proB.proReferenceId}/availability`)
        .set(bearer(proB.token))
        .send({ isAvailable: true })
        .expect(201);
      await http
        .post(`${PREFIX}/professionals/${proB.proReferenceId}/location`)
        .set(bearer(proB.token))
        .send(exact)
        .expect(201);
      const radius = 1;
      const latRange = radius / 111;
      // Borde inferior del rectángulo 0.0003° por encima de la posición (misma celda) y 0.0003°
      // por debajo: ambos rectángulos tienen que dar el mismo resultado.
      const found = async (offset: number, path = '') => {
        const res = await http
          .get(`${PREFIX}/professionals${path}`)
          .query({
            ...(path ? {} : { pageSize: 100 }),
            categoryReferenceId: categoryRef,
            latitude: exact.latitude + latRange + offset,
            longitude: exact.longitude,
            radius,
          })
          .set(bearer(viewer.token))
          .expect(200);
        const body = unwrap(res.body);
        const items = (Array.isArray(body) ? body : body.data) as any[];
        return items.some((p) => p.referenceId === proB.proReferenceId);
      };
      expect(await found(0.0003)).toBe(true);
      expect(await found(-0.0003)).toBe(true);
      expect(await found(0.0003, '/nearby')).toBe(true);
      // Un borde que deja afuera toda la celda sí lo excluye.
      expect(await found(0.003)).toBe(false);
    });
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
            categoryRef,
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
