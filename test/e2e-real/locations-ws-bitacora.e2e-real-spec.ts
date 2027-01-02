/* eslint-disable */
/**
 * Suite: M8 Tracking en vivo (locations REST + WebSocket /locations) y bitácora del servicio contra el stack
 * real: acceso anónimo y con otro usuario, autenticación del WS (sin token, inválido, expirado, firma ajena,
 * token que no es de acceso), subscribe/unsubscribe y pertenencia a la sala, ubicación aproximada vs exacta,
 * latencia emisión->recepción, y bitácora con foto que exige consentimiento.
 * Casos: CP-BE-LOC-008..030, CP-BE-LOG-001..006 (ver test/qa/casos/CP-LOC.md)
 * Tipo: e2e   Prioridad: P2
 * Precondiciones: pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0))
 *        y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API.
 * Trazabilidad: M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets);
 *        DEF-BE-073..075 (esta ola).
 */
import { sign } from 'jsonwebtoken';
import { io, Socket } from 'socket.io-client';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import { CryptoHelper } from '../../src/common/helpers/crypto-helpers';
import { TokenType } from '../../src/common/enum/token-type.enum';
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
import { newBudgetService, sleep } from './helpers/w3';

const EXACT = { latitude: -25.26371, longitude: -57.57593 };
const UNKNOWN_UUID = '11111111-1111-4111-8111-111111111111';
const LATENCY_BUDGET_MS = 2000;

type Log = Array<{ name: string; data: any; at: number }>;

describe('M8 Locations, WebSocket y bitácora (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let admin: string;
  let categoryRef: string;
  let serviceTypeId: number;
  let pro: ApprovedPro;
  let proOther: ApprovedPro;
  let wsUrl: string;
  const sockets: Socket[] = [];
  const latencies: number[] = [];

  beforeAll(async () => {
    // Intervalos cortos: esta suite prueba autorización y difusión, no los límites (ver
    // realtime-socket.e2e-real-spec.ts, que corre con los valores por defecto).
    process.env.WS_LOCATION_MIN_INTERVAL_MS = '500';
    process.env.WS_APPROX_BROADCAST_INTERVAL_MS = '500';
    process.env.WS_SUBSCRIBER_RECHECK_MS = '1000';
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    await ctx.app.listen(0, '127.0.0.1');
    const addr = ctx.app.getHttpServer().address();
    wsUrl = `http://127.0.0.1:${addr.port}/locations`;
    const s = await login(http, FIXTURE.admin.email, FIXTURE.admin.password);
    admin = s.accessToken;
    categoryRef = await plomeriaCategoryRef(http);
    serviceTypeId = await firstServiceTypeId(http);
    pro = await createApprovedPro(http, admin, categoryRef);
    proOther = await createApprovedPro(http, admin, categoryRef);
    await goLive(pro);
    await goLive(proOther);
  });

  afterAll(async () => {
    sockets.forEach((s) => s.close());
    process.stdout.write(
      `[M8] latencias emisión->recepción (ms): ${JSON.stringify(latencies)}\n`,
    );
    await ctx?.close();
  });

  // ---- helpers ----
  const setOnline = (token: string, isOnline: unknown) =>
    http
      .patch(`${PREFIX}/locations/online`)
      .set(bearer(token))
      .send({ isOnline });
  /** Disponible y en línea: condición para aparecer en nearby/area y difundir la posición global. */
  const goLive = async (p: ApprovedPro) => {
    await http
      .post(`${PREFIX}/professionals/${p.proReferenceId}/availability`)
      .set(bearer(p.token))
      .send({ isAvailable: true })
      .expect(201);
    await setOnline(p.token, true).expect(200);
  };
  const update = (token: string, body: Record<string, unknown>) =>
    http.post(`${PREFIX}/locations/update`).set(bearer(token)).send(body);
  const get = (url: string, token: string) =>
    http.get(`${PREFIX}${url}`).set(bearer(token));
  const assertEnvelope = (res: { body: any }) => {
    expect(res.body.success).toBe(false);
    expect(typeof res.body.error.message).toBe('string');
  };

  /** Conecta un socket y espera el resultado del handshake de la app (conectado o cerrado). */
  const connect = async (
    auth?: Record<string, unknown>,
    headers?: Record<string, string>,
  ): Promise<Socket> => {
    const s = io(wsUrl, {
      auth,
      extraHeaders: headers,
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
    });
    sockets.push(s);
    await new Promise<void>((resolve) => {
      s.once('connect', () => resolve());
      s.once('connect_error', () => resolve());
      setTimeout(resolve, 3000);
    });
    return s;
  };
  /**
   * Conecta con JWT y espera a que la app termine de resolver al profesional del socket
   * (handleConnection es asíncrono: un updateLocation emitido antes llegaría sin professionalId).
   */
  const connectAs = async (token: string) => {
    const s = await connect({ token });
    await sleep(350);
    return s;
  };
  /** true si el servidor cerró el socket dentro de `ms`. */
  const closedWithin = (s: Socket, ms = 3000) =>
    new Promise<boolean>((resolve) => {
      if (s.disconnected) return resolve(true);
      const t = setTimeout(() => resolve(false), ms);
      s.once('disconnect', () => {
        clearTimeout(t);
        resolve(true);
      });
    });
  /** Acumula los eventos de un socket para inspeccionarlos después. */
  const record = (s: Socket, names: string[]): Log => {
    const log: Log = [];
    for (const name of names) {
      s.on(name, (data) => log.push({ name, data, at: Date.now() }));
    }
    return log;
  };
  const waitFor = async (log: Log, name: string, ms = 2500) => {
    const start = Date.now();
    while (Date.now() - start < ms) {
      const hit = log.find((e) => e.name === name);
      if (hit) return hit;
      await sleep(25);
    }
    return undefined;
  };
  const emitUpdate = (s: Socket, latitude: number, longitude: number) =>
    s.emit('updateLocation', { location: { latitude, longitude } });
  const ask = (s: Socket, event: string, data: unknown) =>
    new Promise<any>((resolve) => {
      const okEvent =
        event === 'subscribeToProfessional'
          ? 'subscriptionConfirmed'
          : 'unsubscriptionConfirmed';
      s.once(okEvent, (d) => resolve({ ok: true, ...d }));
      s.once('subscriptionError', (d) => resolve({ ok: false, ...d }));
      s.emit(event, data);
      setTimeout(() => resolve({ ok: false, timeout: true }), 2500);
    });
  const userRef = async (email: string) =>
    (
      await db.extended.users.findFirstOrThrow({
        where: { email },
        select: { referenceId: true },
      })
    ).referenceId;
  /** Servicio entre `client` y `p` llevado a ACCEPTED. */
  const acceptedService = async (client: NewUser, p: ApprovedPro = pro) => {
    const svc = await newBudgetService(
      http,
      client.token,
      categoryRef,
      serviceTypeId,
      { fixedPrice: 50000 },
    );
    await http
      .post(`${PREFIX}/services/${svc.referenceId}/accept`)
      .set(bearer(p.token))
      .expect(201);
    return svc;
  };
  const accessTokenFor = async (email: string, expires: string) =>
    CryptoHelper.generateToken(
      TokenType.ACCESS,
      { sub: await userRef(email), email },
      'RS256',
      expires,
    );

  // ======================= REST: ACCESO Y AUTORIZACIÓN =======================
  describe('REST /locations: acceso anónimo, con otro usuario y validaciones', () => {
    // CP-BE-LOC-008
    it('sin token -> 401 en TODOS los endpoints de locations', async () => {
      const probes: Array<[string, string]> = [
        ['post', '/locations/update'],
        ['patch', '/locations/online'],
        ['get', '/locations/nearby?latitude=-25.26&longitude=-57.57'],
        ['get', `/locations/professional/${pro.proReferenceId}`],
        ['get', '/locations/online-count'],
        ['get', '/locations/area?minLat=-26&maxLat=-25&minLng=-58&maxLng=-57'],
        ['get', '/locations/distance?lat1=0&lng1=0&lat2=1&lng2=1'],
      ];
      for (const [m, url] of probes) {
        const res = await (http as any)[m](`${PREFIX}${url}`);
        expect([m, url, res.status]).toEqual([m, url, 401]);
        assertEnvelope(res);
      }
    });

    // CP-BE-LOC-009
    it('un cliente sin perfil profesional no puede actualizar su ubicación ni cambiar el estado online (404)', async () => {
      const c = await registerUser(http, 'loc', 'Cliente');
      assertEnvelope(await update(c.token, EXACT).expect(404));
      await setOnline(c.token, true).expect(404);
    });

    // CP-BE-LOC-010
    it('validación de update: latitud/longitud fuera de rango o no numéricas y datos negativos -> 400 con el campo', async () => {
      const cases: Array<[Record<string, unknown>, string]> = [
        [{ latitude: 91, longitude: 0 }, 'latitude'],
        [{ latitude: -91, longitude: 0 }, 'latitude'],
        [{ latitude: 0, longitude: 181 }, 'longitude'],
        [{ latitude: 'abc', longitude: 0 }, 'latitude'],
        [{ longitude: 0 }, 'latitude'],
        [{ latitude: 0, longitude: 0, accuracy: -1 }, 'accuracy'],
        [{ latitude: 0, longitude: 0, heading: 400 }, 'heading'],
      ];
      for (const [body, field] of cases) {
        const res = await update(pro.token, body);
        expect([field, res.status]).toEqual([field, 400]);
        expect(JSON.stringify(res.body.error)).toContain(field);
      }
    });

    // CP-BE-LOC-011
    it('nearby, area y distance validan sus parámetros (400) y online-count responde un entero', async () => {
      await get('/locations/nearby', pro.token).expect(400);
      await get('/locations/nearby?latitude=100&longitude=0', pro.token).expect(
        400,
      );
      await get('/locations/area?minLat=a', pro.token).expect(400);
      await get('/locations/distance?lat1=0', pro.token).expect(400);
      const d = unwrap(
        (
          await get(
            '/locations/distance?lat1=-25.2637&lng1=-57.5759&lat2=-25.3&lng2=-57.6',
            pro.token,
          ).expect(200)
        ).body,
      );
      expect(d.unit).toBe('km');
      expect(d.distance).toBeGreaterThan(0);
      const c = unwrap(
        (await get('/locations/online-count', pro.token).expect(200)).body,
      );
      expect(Number.isInteger(c.count)).toBe(true);
    });

    // CP-BE-LOC-012
    it('el profesional actualiza su ubicación (200) y nearby/area la devuelven APROXIMADA, nunca la exacta', async () => {
      await update(pro.token, EXACT).expect(200);
      const c = await registerUser(http, 'loc', 'Cliente');
      const near = unwrap(
        (
          await get(
            `/locations/nearby?latitude=${EXACT.latitude}&longitude=${EXACT.longitude}&radius=5&limit=100`,
            c.token,
          ).expect(200)
        ).body,
      ) as any[];
      const mine = near.find((p) => p.referenceId === pro.proReferenceId);
      expect(mine).toBeDefined();
      expect([mine.latitude, mine.longitude]).not.toEqual([
        EXACT.latitude,
        EXACT.longitude,
      ]);
      expect(Math.abs(mine.latitude - EXACT.latitude)).toBeLessThan(0.005);
      const area = unwrap(
        (
          await get(
            `/locations/area?minLat=-25.3&maxLat=-25.2&minLng=-57.6&maxLng=-57.5`,
            c.token,
          ).expect(200)
        ).body,
      ) as any[];
      const inArea = area.find((p) => p.referenceId === pro.proReferenceId);
      expect(inArea).toBeDefined();
      expect([inArea.latitude, inArea.longitude]).not.toEqual([
        EXACT.latitude,
        EXACT.longitude,
      ]);
    });

    // CP-BE-LOC-013
    it('un profesional que se pone offline desaparece de nearby', async () => {
      const p = await createApprovedPro(http, admin, categoryRef);
      await update(p.token, EXACT).expect(200);
      await goLive(p);
      const c = await registerUser(http, 'loc', 'Cliente');
      const q = `/locations/nearby?latitude=${EXACT.latitude}&longitude=${EXACT.longitude}&radius=5&limit=100`;
      const on = unwrap((await get(q, c.token).expect(200)).body) as any[];
      expect(on.some((x) => x.referenceId === p.proReferenceId)).toBe(true);
      await setOnline(p.token, false).expect(200);
      const off = unwrap((await get(q, c.token).expect(200)).body) as any[];
      expect(off.some((x) => x.referenceId === p.proReferenceId)).toBe(false);
    });

    // CP-BE-LOC-014
    it('coordenada exacta: el propio profesional y el admin 200; un desconocido, otro profesional y un cliente sin servicio 403; id que no es UUID 400; inexistente 404', async () => {
      await update(pro.token, EXACT).expect(200);
      const stranger = await registerUser(http, 'loc', 'Extrano');
      const url = `/locations/professional/${pro.proReferenceId}`;
      const own = unwrap((await get(url, pro.token).expect(200)).body);
      expect(own.latitude).toBeCloseTo(EXACT.latitude, 5);
      await get(url, admin).expect(200);
      assertEnvelope(await get(url, stranger.token).expect(403));
      await get(url, proOther.token).expect(403);
      await get('/locations/professional/abc', pro.token).expect(400);
      await get(`/locations/professional/${pro.proId}`, pro.token).expect(400);
      await get(`/locations/professional/${UNKNOWN_UUID}`, admin).expect(404);
    });

    // CP-BE-LOC-015
    it('la coordenada exacta la ve el cliente con servicio ACCEPTED/IN_PROGRESS y deja de verla al completarse', async () => {
      const c = await registerUser(http, 'loc', 'Cliente');
      const svc = await acceptedService(c);
      const url = `/locations/professional/${pro.proReferenceId}`;
      await update(pro.token, EXACT).expect(200);
      await get(url, c.token).expect(200);
      await http
        .post(`${PREFIX}/services/${svc.referenceId}/start`)
        .set(bearer(pro.token))
        .expect(201);
      await get(url, c.token).expect(200);
      await http
        .post(`${PREFIX}/services/${svc.referenceId}/complete`)
        .set(bearer(pro.token))
        .expect(201);
      await get(url, c.token).expect(403);
      // un cliente con servicio con OTRO profesional tampoco la ve
      const c2 = await registerUser(http, 'loc', 'Cliente');
      await acceptedService(c2, proOther);
      await get(url, c2.token).expect(403);
    });
  });

  // ======================= WEBSOCKET: AUTENTICACIÓN =======================
  describe('WebSocket /locations: autenticación del handshake', () => {
    // CP-BE-LOC-016
    it('sin token el servidor cierra el socket y no recibe difusiones', async () => {
      const s = await connect({});
      const log = record(s, ['locationUpdated', 'exactLocationUpdated']);
      expect(await closedWithin(s)).toBe(true);
      const ws = await connectAs(pro.token);
      emitUpdate(ws, EXACT.latitude, EXACT.longitude);
      await sleep(800);
      expect(log).toHaveLength(0);
    });

    // CP-BE-LOC-017
    it.each([
      ['token basura', async () => 'esto-no-es-un-jwt'],
      ['token expirado', async () => accessTokenFor(pro.email, '-1h')],
      [
        'firmado con otra clave (HS256 con secreto ajeno)',
        async () =>
          sign(
            {
              sub: await userRef(pro.email),
              email: pro.email,
              tokenType: 'accessToken',
            },
            'secreto-ajeno',
            { algorithm: 'HS256', expiresIn: '10m' },
          ),
      ],
      [
        'alg=none',
        async () => {
          const b64 = (o: object) =>
            Buffer.from(JSON.stringify(o)).toString('base64url');
          return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
            sub: await userRef(pro.email),
            tokenType: 'accessToken',
          })}.`;
        },
      ],
    ])('con %s el socket se cierra', async (_label, makeToken) => {
      const s = await connectAs(await makeToken());
      expect(await closedWithin(s)).toBe(true);
    });

    // CP-BE-LOC-018
    it('un token válido de profesional mantiene la conexión (por auth.token y por cabecera Authorization)', async () => {
      const a = await connectAs(pro.token);
      await sleep(600);
      expect(a.connected).toBe(true);
      const b = await connect({}, { Authorization: pro.token });
      await sleep(600);
      expect(b.connected).toBe(true);
    });

    // CP-BE-LOC-019
    it('DEF-BE-073: un refresh token o un token temporal NO sirven para abrir el WebSocket', async () => {
      const refresh = (
        await login(http, pro.email, 'E2e-Passw0rd!')
      ).refreshCookie!.replace('refreshToken=', '');
      const temp = CryptoHelper.generateToken(
        TokenType.EMAIL_VERIFICATION,
        { sub: await userRef(pro.email), email: pro.email },
        'RS256',
        '10m',
      );
      for (const token of [refresh, temp]) {
        const s = await connectAs(token);
        expect(await closedWithin(s)).toBe(true);
      }
    });

    // CP-BE-LOC-020
    it('DEF-BE-073: un token válido de una cuenta bloqueada no abre el WebSocket', async () => {
      const u = await registerUser(http, 'ws', 'Bloq');
      await db.extended.users.updateMany({
        where: { email: u.email },
        data: { status: 'BLOCKED' },
      });
      const s = await connectAs(u.token);
      expect(await closedWithin(s)).toBe(true);
    });
  });

  // ======================= WEBSOCKET: EMISIÓN, SALAS Y LATENCIA =======================
  describe('WebSocket /locations: difusión aproximada, sala exacta y latencia', () => {
    // CP-BE-LOC-021
    it('un cliente sin servicio recibe locationUpdated (aproximada) < 2 s y NUNCA exactLocationUpdated', async () => {
      const c = await registerUser(http, 'ws', 'Cliente');
      const viewer = await connectAs(c.token);
      const vlog = record(viewer, ['locationUpdated', 'exactLocationUpdated']);
      const emitter = await connectAs(pro.token);
      const elog = record(emitter, [
        'locationUpdateConfirmed',
        'exactLocationUpdated',
        'locationUpdateError',
      ]);
      await sleep(400);
      const t0 = Date.now();
      emitUpdate(emitter, EXACT.latitude, EXACT.longitude);
      const hit = await waitFor(vlog, 'locationUpdated');
      expect(hit).toBeDefined();
      const latency = hit!.at - t0;
      latencies.push(latency);
      expect(latency).toBeLessThan(LATENCY_BUDGET_MS);
      expect([
        hit!.data.location.latitude,
        hit!.data.location.longitude,
      ]).not.toEqual([EXACT.latitude, EXACT.longitude]);
      expect(JSON.stringify(hit!.data)).not.toContain(String(EXACT.latitude));
      // el propio profesional sí recibe la exacta en su sala y la confirmación
      expect(await waitFor(elog, 'locationUpdateConfirmed')).toBeDefined();
      expect(await waitFor(elog, 'exactLocationUpdated')).toBeDefined();
      await sleep(700);
      expect(
        vlog.filter((e) => e.name === 'exactLocationUpdated'),
      ).toHaveLength(0);
    });

    // CP-BE-LOC-022
    it('un usuario sin el servicio asignado no puede suscribirse a la sala y no recibe la exacta', async () => {
      const stranger = await registerUser(http, 'ws', 'Extrano');
      const s = await connectAs(stranger.token);
      const log = record(s, ['exactLocationUpdated']);
      const res = await ask(s, 'subscribeToProfessional', {
        professionalReferenceId: pro.proReferenceId,
      });
      expect(res.ok).toBe(false);
      expect(res.error).toBeDefined();
      const emitter = await connectAs(pro.token);
      emitUpdate(emitter, EXACT.latitude + 0.0001, EXACT.longitude);
      await sleep(900);
      expect(log).toHaveLength(0);
      // tampoco un cliente de OTRO profesional
      const c2 = await registerUser(http, 'ws', 'Cliente');
      await acceptedService(c2, proOther);
      const s2 = await connectAs(c2.token);
      const res2 = await ask(s2, 'subscribeToProfessional', {
        professionalReferenceId: pro.proReferenceId,
      });
      expect(res2.ok).toBe(false);
    });

    // CP-BE-LOC-023
    it('el cliente con servicio ACCEPTED se suscribe, recibe la exacta < 2 s y deja de recibirla al desuscribirse', async () => {
      const c = await registerUser(http, 'ws', 'Cliente');
      await acceptedService(c);
      const s = await connectAs(c.token);
      const log = record(s, ['exactLocationUpdated']);
      const sub = await ask(s, 'subscribeToProfessional', {
        professionalReferenceId: pro.proReferenceId,
      });
      expect(sub.ok).toBe(true);
      const emitter = await connectAs(pro.token);
      const t0 = Date.now();
      emitUpdate(emitter, EXACT.latitude, EXACT.longitude);
      const hit = await waitFor(log, 'exactLocationUpdated');
      expect(hit).toBeDefined();
      latencies.push(hit!.at - t0);
      expect(hit!.at - t0).toBeLessThan(LATENCY_BUDGET_MS);
      expect(hit!.data.location.latitude).toBeCloseTo(EXACT.latitude, 5);
      const unsub = await ask(s, 'unsubscribeFromProfessional', {
        professionalReferenceId: pro.proReferenceId,
      });
      expect(unsub.ok).toBe(true);
      log.length = 0;
      emitUpdate(emitter, EXACT.latitude + 0.0002, EXACT.longitude);
      await sleep(900);
      expect(log).toHaveLength(0);
    });

    // CP-BE-LOC-024
    it('el admin puede suscribirse a la sala de cualquier profesional', async () => {
      const s = await connectAs(admin);
      const sub = await ask(s, 'subscribeToProfessional', {
        professionalReferenceId: pro.proReferenceId,
      });
      expect(sub.ok).toBe(true);
    });

    // CP-BE-LOC-025b
    it('OBS-W4-02: un updateLocation emitido en el mismo instante de conectar ya se procesa con el profesional resuelto', async () => {
      const s = io(wsUrl, {
        auth: { token: pro.token },
        transports: ['websocket'],
        reconnection: false,
        forceNew: true,
      });
      sockets.push(s);
      const confirmed = new Promise<any>((resolve) => {
        s.once('locationUpdateConfirmed', (d) => resolve({ ok: true, ...d }));
        s.once('locationUpdateError', (d) => resolve({ ok: false, ...d }));
        setTimeout(() => resolve({ ok: false, timeout: true }), 3000);
      });
      // sin ninguna espera: se emite apenas el socket queda conectado
      s.once('connect', () => emitUpdate(s, EXACT.latitude, EXACT.longitude));
      const res = await confirmed;
      expect(res.ok).toBe(true);
    });

    // CP-BE-LOC-025c
    it('OBS-W4-02: un handshake sin token o con token inválido se rechaza antes de conectar (connect_error)', async () => {
      for (const auth of [undefined, { token: 'no-es-un-jwt' }]) {
        const s = io(wsUrl, {
          auth,
          transports: ['websocket'],
          reconnection: false,
          forceNew: true,
        });
        sockets.push(s);
        const outcome = await new Promise<string>((resolve) => {
          s.once('connect', () => resolve('connected'));
          s.once('connect_error', (e) => resolve(e.message));
          setTimeout(() => resolve('timeout'), 3000);
        });
        expect(outcome).toBe('unauthorized');
      }
    });

    // CP-BE-LOC-025
    it('subscribe con professionalReferenceId inválido o inexistente -> subscriptionError', async () => {
      const c = await registerUser(http, 'ws', 'Cliente');
      const s = await connectAs(c.token);
      for (const professionalReferenceId of [
        'abc',
        '',
        '9999999',
        String(pro.proId), // el id numérico interno ya no se acepta (OBS-BE-W4-04)
        UNKNOWN_UUID,
        undefined as any,
      ]) {
        const res = await ask(s, 'subscribeToProfessional', {
          professionalReferenceId,
        });
        expect([professionalReferenceId, res.ok]).toEqual([
          professionalReferenceId,
          false,
        ]);
      }
    });

    // CP-BE-LOC-026
    it('un cliente (sin perfil profesional) no puede emitir updateLocation: recibe locationUpdateError y nadie recibe difusión', async () => {
      const c = await registerUser(http, 'ws', 'Cliente');
      const s = await connectAs(c.token);
      const elog = record(s, [
        'locationUpdateError',
        'locationUpdateConfirmed',
      ]);
      const observer = await connectAs(proOther.token);
      const olog = record(observer, ['locationUpdated']);
      emitUpdate(s, 10, 10);
      expect(await waitFor(elog, 'locationUpdateError')).toBeDefined();
      await sleep(600);
      expect(olog).toHaveLength(0);
    });

    // CP-BE-LOC-027
    it('un professionalId enviado en el payload se ignora: solo se actualiza el profesional del JWT', async () => {
      const before = await db.extended.professionals.findUniqueOrThrow({
        where: { id: proOther.proId },
        select: { currentLatitude: true, currentLongitude: true },
      });
      const s = await connectAs(pro.token);
      // Postgres guarda como mucho una posición por intervalo: habilitar la próxima escritura.
      await db.extended.professionals.update({
        where: { id: pro.proId },
        data: { lastLocationUpdate: null },
      });
      s.emit('updateLocation', {
        professionalId: proOther.proId,
        location: { latitude: -24.5, longitude: -56.5 },
      });
      await sleep(900);
      const after = await db.extended.professionals.findUniqueOrThrow({
        where: { id: proOther.proId },
        select: { currentLatitude: true, currentLongitude: true },
      });
      expect(after).toEqual(before);
      const mine = await db.extended.professionals.findUniqueOrThrow({
        where: { id: pro.proId },
        select: { currentLatitude: true },
      });
      expect(Number(mine.currentLatitude)).toBeCloseTo(-24.5, 4);
    });

    // CP-BE-LOC-028
    it('DEF-BE-074: updateLocation por WebSocket valida el payload (latitud fuera de rango o no numérica no se guarda ni se difunde)', async () => {
      // Postgres guarda como mucho una posición por intervalo: habilitar la próxima escritura.
      await db.extended.professionals.update({
        where: { id: pro.proId },
        data: { lastLocationUpdate: null },
      });
      await update(pro.token, EXACT).expect(200);
      const s = await connectAs(pro.token);
      const elog = record(s, [
        'locationUpdateError',
        'locationUpdateConfirmed',
      ]);
      const observer = await connectAs(proOther.token);
      const olog = record(observer, ['locationUpdated']);
      for (const location of [
        { latitude: 999, longitude: 0 },
        { latitude: 'abc', longitude: 0 },
        { latitude: null, longitude: null },
        {},
      ]) {
        elog.length = 0;
        s.emit('updateLocation', { location });
        expect(await waitFor(elog, 'locationUpdateError')).toBeDefined();
      }
      await sleep(500);
      expect(olog).toHaveLength(0);
      const row = await db.extended.professionals.findUniqueOrThrow({
        where: { id: pro.proId },
        select: { currentLatitude: true },
      });
      expect(Number(row.currentLatitude)).toBeCloseTo(EXACT.latitude, 4);
    });

    // CP-BE-LOC-029
    it('un profesional offline no difunde la posición global pero sí la exacta a su sala', async () => {
      const p = await createApprovedPro(http, admin, categoryRef);
      await setOnline(p.token, false).expect(200);
      const c = await registerUser(http, 'ws', 'Cliente');
      const viewer = await connectAs(c.token);
      const vlog = record(viewer, ['locationUpdated']);
      const emitter = await connectAs(p.token);
      const elog = record(emitter, ['exactLocationUpdated']);
      emitUpdate(emitter, EXACT.latitude, EXACT.longitude);
      expect(await waitFor(elog, 'exactLocationUpdated')).toBeDefined();
      await sleep(600);
      expect(vlog).toHaveLength(0);
    });

    // CP-BE-LOC-030
    it('DEF-BE-075: al completarse el servicio el cliente deja de recibir la ubicación exacta aunque siga suscripto', async () => {
      const c = await registerUser(http, 'ws', 'Cliente');
      const svc = await acceptedService(c);
      const s = await connectAs(c.token);
      const log = record(s, ['exactLocationUpdated']);
      const sub = await ask(s, 'subscribeToProfessional', {
        professionalReferenceId: pro.proReferenceId,
      });
      expect(sub.ok).toBe(true);
      await http
        .post(`${PREFIX}/services/${svc.referenceId}/start`)
        .set(bearer(pro.token))
        .expect(201);
      await http
        .post(`${PREFIX}/services/${svc.referenceId}/complete`)
        .set(bearer(pro.token))
        .expect(201);
      // vence la cache de autorización del socket (WS_SUBSCRIBER_RECHECK_MS)
      await sleep(1100);
      const emitter = await connectAs(pro.token);
      emitUpdate(emitter, EXACT.latitude + 0.0003, EXACT.longitude);
      await sleep(1200);
      expect(log).toHaveLength(0);
    });
  });

  // ======================= BITÁCORA =======================
  describe('Bitácora del servicio (service-progress): consentimiento de foto e IDOR', () => {
    const progress = (svcRef: string) =>
      `${PREFIX}/services/${svcRef}/progress`;
    const upload = async (token: string) =>
      unwrap(
        (
          await http
            .post(`${PREFIX}/uploads/image`)
            .set(bearer(token))
            .attach('file', tinyPng(), {
              filename: `b-${uniqueSuffix()}.png`,
              contentType: 'image/png',
            })
            .expect(201)
        ).body,
      ).key as string;

    // CP-BE-LOG-001
    it('una entrada de texto no exige consentimiento; con foto y sin IMAGE_USAGE_CONSENT -> 403 CONSENT_REQUIRED; con consentimiento -> 201', async () => {
      const client = await registerUser(http, 'log', 'Cliente');
      const p = await createApprovedPro(http, admin, categoryRef);
      const svc = await acceptedService(client, p);
      const photo = await upload(p.token);
      const text = await http
        .post(progress(svc.referenceId))
        .set(bearer(p.token))
        .send({ note: 'Llegué al sitio' })
        .expect(201);
      expect(unwrap(text.body).images).toEqual([]);
      const blocked = await http
        .post(progress(svc.referenceId))
        .set(bearer(p.token))
        .send({ note: 'Con foto', images: [photo] })
        .expect(403);
      expect(blocked.body.error.errorCode).toBe('CONSENT_REQUIRED');
      await acceptConsent(http, p.token, 'IMAGE_USAGE_CONSENT');
      const ok = await http
        .post(progress(svc.referenceId))
        .set(bearer(p.token))
        .send({ note: 'Con foto', images: [photo] })
        .expect(201);
      expect(unwrap(ok.body).images).toEqual([photo]);
      const entries = unwrap(
        (
          await http
            .get(progress(svc.referenceId))
            .set(bearer(client.token))
            .expect(200)
        ).body,
      ).data;
      expect(entries).toHaveLength(2);
      expect(entries.map((e: any) => e.entryOrder)).toEqual([1, 2]);
    });

    // CP-BE-LOG-002
    it('IDOR: ni otro cliente, ni otro profesional, ni el cliente dueño crean entradas; leen solo las partes y el admin', async () => {
      const owner = await registerUser(http, 'log', 'Cliente');
      const other = await registerUser(http, 'log', 'Otro');
      const svc = await acceptedService(owner);
      const url = progress(svc.referenceId);
      for (const t of [owner.token, other.token, proOther.token]) {
        await http
          .post(url)
          .set(bearer(t))
          .send({ note: 'intruso' })
          .expect(403);
      }
      await http.post(url).send({ note: 'x' }).expect(401);
      for (const t of [other.token, proOther.token]) {
        await http.get(url).set(bearer(t)).expect(403);
      }
      await http.get(url).expect(401);
      for (const t of [owner.token, pro.token, admin]) {
        await http.get(url).set(bearer(t)).expect(200);
      }
    });

    // CP-BE-LOG-003
    it('servicio inexistente 404; id no UUID 400; profesional sin asignar 403; servicio completado 409 al crear', async () => {
      await http
        .post(progress(UNKNOWN_UUID))
        .set(bearer(pro.token))
        .send({ note: 'x' })
        .expect(404);
      await http.get(progress('no-es-uuid')).set(bearer(pro.token)).expect(400);
      const client = await registerUser(http, 'log', 'Cliente');
      const pending = unwrap(
        (
          await createService(http, client.token, categoryRef, serviceTypeId, {
            fixedPrice: 50000,
          }).expect(201)
        ).body,
      );
      // la respuesta del servicio ya no trae PK ni FKs numéricas
      expect(pending).not.toHaveProperty('id');
      expect(pending).not.toHaveProperty('categoryId');
      expect(pending.categoryReferenceId).toBe(categoryRef);
      await http
        .post(progress(pending.referenceId))
        .set(bearer(pro.token))
        .send({ note: 'x' })
        .expect(403);
      const svc = await acceptedService(client);
      await http
        .post(`${PREFIX}/services/${svc.referenceId}/start`)
        .set(bearer(pro.token))
        .expect(201);
      await http
        .post(`${PREFIX}/services/${svc.referenceId}/complete`)
        .set(bearer(pro.token))
        .expect(201);
      assertEnvelope(
        await http
          .post(progress(svc.referenceId))
          .set(bearer(pro.token))
          .send({ note: 'tarde' })
          .expect(409),
      );
    });

    // CP-BE-LOG-004
    it('validación: sin nota ni foto 400; nota > 2000 caracteres 400; demasiadas fotos 400', async () => {
      const client = await registerUser(http, 'log', 'Cliente');
      const p = await createApprovedPro(http, admin, categoryRef);
      await acceptConsent(http, p.token, 'IMAGE_USAGE_CONSENT');
      const svc = await acceptedService(client, p);
      const post = (body: Record<string, unknown>) =>
        http.post(progress(svc.referenceId)).set(bearer(p.token)).send(body);
      await post({}).expect(400);
      const long = await post({ note: 'x'.repeat(2001) }).expect(400);
      expect(JSON.stringify(long.body.error)).toContain('note');
      await post({
        note: 'fotos',
        images: Array.from({ length: 21 }, (_, i) => `k${i}`),
      }).expect(400);
      await post({ note: 'fotos', images: 'no-es-lista' }).expect(400);
    });

    // CP-BE-LOG-005
    it('borrar una entrada: solo su autor (otro 403); desconocida 404; después ya no se lista', async () => {
      const client = await registerUser(http, 'log', 'Cliente');
      const svc = await acceptedService(client);
      const url = progress(svc.referenceId);
      const entry = unwrap(
        (
          await http
            .post(url)
            .set(bearer(pro.token))
            .send({ note: 'borrar' })
            .expect(201)
        ).body,
      );
      for (const t of [client.token, proOther.token]) {
        await http
          .delete(`${url}/${entry.referenceId}`)
          .set(bearer(t))
          .expect(403);
      }
      await http
        .delete(`${url}/${UNKNOWN_UUID}`)
        .set(bearer(pro.token))
        .expect(404);
      await http
        .delete(`${url}/${entry.referenceId}`)
        .set(bearer(pro.token))
        .expect(204);
      const left = unwrap(
        (await http.get(url).set(bearer(client.token)).expect(200)).body,
      ).data;
      expect(left).toHaveLength(0);
    });

    // CP-BE-LOG-006
    it('el consentimiento de fotos de OTRO profesional no habilita al primero', async () => {
      const client = await registerUser(http, 'log', 'Cliente');
      const withConsent = await createApprovedPro(http, admin, categoryRef);
      await acceptConsent(http, withConsent.token, 'IMAGE_USAGE_CONSENT');
      const without = await createApprovedPro(http, admin, categoryRef);
      const svc = await acceptedService(client, without);
      const photo = await upload(without.token);
      await http
        .post(progress(svc.referenceId))
        .set(bearer(without.token))
        .send({ note: 'foto', images: [photo] })
        .expect(403);
    });
  });
});
