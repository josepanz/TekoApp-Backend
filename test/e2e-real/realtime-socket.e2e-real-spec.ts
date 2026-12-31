/* eslint-disable */
/**
 * Suite: ticket de realtime y contrato del socket /locations contra el stack real, con los límites
 * por defecto.
 * Casos: CP-BE-LOC-031, 032, 034, 035 (ver test/qa/casos/CP-LOC.md)
 * Tipo: e2e   Prioridad: P1
 * Precondiciones: pnpm e2e:up + e2e:seed; fixture admin
 * Trazabilidad: openspec/decisions.md (contrato del socket de ubicación)
 */
import { io, Socket } from 'socket.io-client';
import {
  bearer,
  bootApp,
  E2eApp,
  FIXTURE,
  login,
  PREFIX,
  unwrap,
  staffToken,
} from './helpers/e2e-app';
import {
  ApprovedPro,
  createApprovedPro,
  plomeriaCategoryId,
} from './helpers/w2';
import { sleep } from './helpers/w3';

const POINT = { latitude: -25.26371, longitude: -57.57593 };

describe('Realtime: ticket y contrato del socket (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let wsUrl: string;
  let pro: ApprovedPro;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    await ctx.app.listen(0, '127.0.0.1');
    const addr = ctx.app.getHttpServer().address();
    wsUrl = `http://127.0.0.1:${addr.port}/locations`;
    const admin = (
      await login(http, FIXTURE.admin.email, FIXTURE.admin.password)
    ).accessToken;
    const staff = await staffToken();
    pro = await createApprovedPro(http, staff, await plomeriaCategoryId(http));
  });

  afterAll(async () => {
    sockets.forEach((s) => s.close());
    await ctx?.close();
  });

  const ticketFor = async (token: string): Promise<string> =>
    unwrap(
      (
        await http
          .post(`${PREFIX}/realtime/ticket`)
          .set(bearer(token))
          .expect(201)
      ).body,
    ).ticket;

  /** Devuelve el socket y el resultado del handshake. */
  const open = async (auth: Record<string, unknown>) => {
    const socket = io(wsUrl, {
      auth,
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
    });
    sockets.push(socket);
    const outcome = await new Promise<string>((resolve) => {
      socket.once('connect', () => resolve('connected'));
      socket.once('connect_error', (e) => resolve(e.message));
      setTimeout(() => resolve('timeout'), 3000);
    });
    return { socket, outcome };
  };

  const next = (socket: Socket, event: string) =>
    new Promise<any>((resolve) => {
      socket.once(event, resolve);
      setTimeout(() => resolve(undefined), 2500);
    });

  it('sin access token no emite ticket (401)', async () => {
    await http.post(`${PREFIX}/realtime/ticket`).expect(401);
  });

  it('con un ticket recién emitido el socket conecta', async () => {
    const { outcome } = await open({ ticket: await ticketFor(pro.token) });
    expect(outcome).toBe('connected');
  });

  it('un ticket reutilizado o inventado se rechaza', async () => {
    const ticket = await ticketFor(pro.token);
    expect((await open({ ticket })).outcome).toBe('connected');
    expect((await open({ ticket })).outcome).toBe('unauthorized');
    expect(
      (await open({ ticket: 'x'.repeat(43), token: pro.token })).outcome,
    ).toBe('unauthorized');
  });

  it('los eventos llevan professionalReferenceId y nunca el id numérico ni la entidad', async () => {
    const { socket } = await open({ ticket: await ticketFor(pro.token) });
    const exact = next(socket, 'exactLocationUpdated');
    const global = next(socket, 'locationUpdated');
    const confirmed = next(socket, 'locationUpdateConfirmed');
    socket.emit('updateLocation', { location: POINT });

    const payloads = await Promise.all([exact, confirmed, global]);
    expect(payloads[0].professionalReferenceId).toBe(pro.proReferenceId);
    expect(Object.keys(payloads[0]).sort()).toEqual([
      'location',
      'professionalReferenceId',
    ]);
    expect(Object.keys(payloads[1]).sort()).toEqual(['location', 'success']);
    if (payloads[2]) {
      expect(payloads[2].professionalReferenceId).toBe(pro.proReferenceId);
      expect(payloads[2].professionalId).toBeUndefined();
    }
  });

  it('un segundo envío inmediato recibe THROTTLED con retryAfterMs', async () => {
    const { socket } = await open({ ticket: await ticketFor(pro.token) });
    const first = next(socket, 'locationUpdateConfirmed');
    socket.emit('updateLocation', { location: POINT });
    expect(await first).toBeDefined();
    await sleep(200);

    const rejected = next(socket, 'locationUpdateError');
    socket.emit('updateLocation', { location: POINT });
    const error = await rejected;
    expect(error.code).toBe('THROTTLED');
    expect(error.retryAfterMs).toBeGreaterThan(0);
    expect(error.retryAfterMs).toBeLessThanOrEqual(3000);
  });
});
