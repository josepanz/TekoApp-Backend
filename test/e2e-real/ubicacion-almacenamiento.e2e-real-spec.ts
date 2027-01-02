/* eslint-disable */
/**
 * Suite: almacenamiento de ubicación contra el stack real: Redis (posición viva), Mongo time-series
 *        (histórico con retención), Postgres (última posición espaciada) y purga al borrar la cuenta.
 * Casos: CP-BE-LOC-044..047 (ver test/qa/casos/CP-LOC.md)
 * Tipo: e2e   Prioridad: P1
 * Precondiciones: pnpm e2e:up + e2e:seed; fixture admin. Los datos se crean por API.
 * Trazabilidad: openspec/decisions.md, "Almacenamiento de ubicación".
 */
import { getConnectionToken } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import { AccountDeletionAnonymizationJob } from '../../src/api/account-deletion/jobs/account-deletion-anonymization.job';
import { LivePositionDbService } from '../../src/modules/live-position-db/services/live-position-db.service';
import { LocationHistoryDbService } from '../../src/modules/location-history-db/services/location-history-db.service';
import {
  bearer,
  bootApp,
  E2eApp,
  FIXTURE,
  login,
  PREFIX,
  unwrap,
} from './helpers/e2e-app';
import {
  ApprovedPro,
  createApprovedPro,
  plomeriaCategoryRef,
} from './helpers/w2';
import { sleep } from './helpers/w3';

// Lejos de las posiciones de las otras suites, para que no se mezclen.
const FIRST = { latitude: -23.40123, longitude: -55.90456 };
const SECOND = { latitude: -23.40187, longitude: -55.90511 };

describe('Almacenamiento de ubicación (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let mongo: Connection;
  let live: LivePositionDbService;
  let history: LocationHistoryDbService;
  let pro: ApprovedPro;

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    mongo = ctx.app.get<Connection>(getConnectionToken());
    live = ctx.app.get(LivePositionDbService, { strict: false });
    history = ctx.app.get(LocationHistoryDbService, { strict: false });
    const admin = (
      await login(http, FIXTURE.admin.email, FIXTURE.admin.password)
    ).accessToken;
    pro = await createApprovedPro(http, admin, await plomeriaCategoryRef(http));
    await http
      .post(`${PREFIX}/professionals/${pro.proReferenceId}/availability`)
      .set(bearer(pro.token))
      .send({ isAvailable: true })
      .expect(201);
    await setOnline(true);
    await ping(FIRST);
    await ping(SECOND);
  });

  afterAll(async () => {
    await ctx?.close();
  });

  const setOnline = (isOnline: boolean) =>
    http
      .patch(`${PREFIX}/locations/online`)
      .set(bearer(pro.token))
      .send({ isOnline })
      .expect(200);
  const ping = (position: typeof FIRST) =>
    http
      .post(`${PREFIX}/locations/update`)
      .set(bearer(pro.token))
      .send(position)
      .expect(200);
  const get = async (url: string) =>
    unwrap(
      (await http.get(`${PREFIX}${url}`).set(bearer(pro.token)).expect(200))
        .body,
    );
  const nearby = () =>
    get(
      `/locations/nearby?latitude=${SECOND.latitude}&longitude=${SECOND.longitude}&radius=2&limit=50`,
    );
  const area = () =>
    get(
      '/locations/area?minLat=-23.45&maxLat=-23.35&minLng=-55.95&maxLng=-55.85',
    );
  const find = (list: any[]) =>
    list.find((p) => p.referenceId === pro.proReferenceId);
  const pings = () =>
    mongo
      .db!.collection('location_pings')
      .find({ 'meta.professionalId': pro.proId })
      .toArray();

  // CP-BE-LOC-044
  it('nearby y area devuelven la posición aproximada del último ping, nunca la exacta', async () => {
    for (const list of [await nearby(), await area()]) {
      const mine = find(list);
      expect(mine).toBeDefined();
      // el contrato público ya no expone PK ni FK numéricas
      expect(mine).not.toHaveProperty('id');
      expect(mine).not.toHaveProperty('categoryId');
      expect([mine.latitude, mine.longitude]).not.toEqual([
        SECOND.latitude,
        SECOND.longitude,
      ]);
      expect(Math.abs(mine.latitude - SECOND.latitude)).toBeLessThan(0.005);
      expect(Math.abs(mine.longitude - SECOND.longitude)).toBeLessThan(0.005);
    }
  });

  // CP-BE-LOC-045
  it('la exacta sale de Redis (último ping) aunque Postgres siga con la primera', async () => {
    const exact = await get(`/locations/professional/${pro.proReferenceId}`);
    const row = await db.extended.professionals.findUniqueOrThrow({
      where: { id: pro.proId },
      select: { currentLatitude: true },
    });

    expect(exact.latitude).toBe(SECOND.latitude);
    expect(exact.longitude).toBe(SECOND.longitude);
    expect(Number(row.currentLatitude)).toBeCloseTo(FIRST.latitude, 5);
  });

  // CP-BE-LOC-046
  it('el histórico es time-series con retención de 90 días y muestrea los pings', async () => {
    await history.flush();
    const [info] = (await mongo
      .db!.listCollections({ name: 'location_pings' }, { nameOnly: false })
      .toArray()) as any[];

    expect(info.type).toBe('timeseries');
    expect(info.options.expireAfterSeconds).toBe(90 * 86_400);
    expect(await pings()).toHaveLength(1);
  });

  // CP-BE-LOC-047
  it('al borrar la cuenta no queda posición en Redis ni puntos en el histórico', async () => {
    await db.extended.users.updateMany({
      where: { email: pro.email },
      data: { status: 'ACTIVE' },
    });
    await http
      .post(`${PREFIX}/auth/me/deletion-request`)
      .set(bearer(pro.token))
      .expect(200);
    await db.extended.users.updateMany({
      where: { email: pro.email },
      data: { deletionScheduledAt: new Date(Date.now() - 60_000) },
    });

    await ctx.app.get(AccountDeletionAnonymizationJob).run();

    // La purga externa corre por cola.
    for (let i = 0; i < 50 && (await live.getPosition(pro.proId)); i++) {
      await sleep(200);
    }
    for (let i = 0; i < 50 && (await pings()).length > 0; i++) {
      await sleep(200);
    }
    expect(await live.getPosition(pro.proId)).toBeNull();
    expect(await pings()).toHaveLength(0);
  });
});
