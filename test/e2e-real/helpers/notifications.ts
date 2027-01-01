/* eslint-disable */
import { bearer, Http, PREFIX, unwrap } from './e2e-app';
import { sleep } from './w3';

/** Primera notificación `type` del usuario. Hace poll: algunos avisos se disparan sin esperar. */
export async function waitForNotification(
  http: Http,
  token: string,
  type: string,
  timeoutMs = 10000,
): Promise<{ type: string; data?: Record<string, unknown> }> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const res = await http
      .get(`${PREFIX}/notifications?limit=50`)
      .set(bearer(token))
      .expect(200);
    const found = (unwrap(res.body) as any[]).find((n) => n.type === type);
    if (found) return found;
    if (Date.now() > deadline) {
      throw new Error(`No llegó la notificación ${type}`);
    }
    await sleep(200);
  }
}
