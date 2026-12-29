/**
 * Suite: perfil del staff desde `userinfo` del emisor (CP-BE-ADM-017..018, ver test/qa/casos/CP-ADM.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: servidor HTTP local en un puerto libre; sin red externa.
 */
import { createServer, IncomingMessage, Server, ServerResponse } from 'http';
import { AddressInfo } from 'net';
import {
  GuardianUserInfoClient,
  USERINFO_TIMEOUT_MS,
} from './guardian-userinfo.client';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

const json =
  (body: unknown, status = 200): Handler =>
  (_req, res) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };

describe('GuardianUserInfoClient', () => {
  let server: Server;
  let handler: Handler;
  let client: GuardianUserInfoClient;
  const seen: Array<{ url?: string; authorization?: string }> = [];

  beforeAll(async () => {
    server = createServer((req, res) => {
      seen.push({ url: req.url, authorization: req.headers.authorization });
      handler(req, res);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    client = new GuardianUserInfoClient({
      adminAuth: { guardian: { issuer: `http://127.0.0.1:${port}/` } },
    } as never);
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  });

  beforeEach(() => seen.splice(0));

  it('pide <issuer>/userinfo con el mismo token y devuelve email y nombre', async () => {
    handler = json({ sub: 'sub-1', email: 'a@b.test', name: 'Ana' });

    const profile = await client.fetchProfile('tok', 'sub-1');

    expect(profile).toEqual({ email: 'a@b.test', displayName: 'Ana' });
    expect(seen).toEqual([{ url: '/userinfo', authorization: 'Bearer tok' }]);
  });

  it.each<[string, Handler]>([
    ['responde 401', json({}, 401)],
    ['no devuelve JSON', (_req, res) => res.end('<html>')],
    ['devuelve otro sub', json({ sub: 'otro', email: 'x@y.test' })],
    ['devuelve null', json(null)],
    [
      'redirige',
      (_req, res) => {
        res.writeHead(302, { location: '/otro' });
        res.end();
      },
    ],
  ])('devuelve un perfil vacío si el emisor %s', async (_caso, next) => {
    handler = next;

    await expect(client.fetchProfile('tok', 'sub-1')).resolves.toEqual({});
    expect(seen).toHaveLength(1);
  });

  it('corta al pasar el tiempo máximo', async () => {
    handler = () => undefined;
    const started = Date.now();

    await expect(client.fetchProfile('tok', 'sub-1')).resolves.toEqual({});
    expect(Date.now() - started).toBeLessThan(USERINFO_TIMEOUT_MS + 1000);
  }, 10_000);
});
