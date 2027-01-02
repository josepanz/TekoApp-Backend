/* eslint-disable */
/**
 * Suite: el actor de `audit_logs` es el de la petición actual, no el que quedó en la fila.
 * Casos: CP-BE-AUD-001..004 (ver test/qa/casos/CP-AUD.md)
 * Tipo: e2e   Prioridad: P1
 * Precondiciones: pnpm e2e:up + e2e:seed.
 * Trazabilidad: openspec/decisions.md "Actor de auditoría".
 */
import { PrismaDatasource } from '../../src/core/database/services/prisma.service';
import {
  bearer,
  bootApp,
  E2E_PASSWORD,
  E2eApp,
  FIXTURE,
  login,
  PREFIX,
  uniqueSuffix,
  unwrap,
} from './helpers/e2e-app';
import { registerUser } from './helpers/w2';

interface Actor {
  token: string;
  referenceId: string;
}

describe('Actor de auditoría (e2e real)', () => {
  let ctx: E2eApp;
  let http: E2eApp['http'];
  let db: PrismaDatasource;
  let a: Actor;
  let b: Actor;
  let c: Actor;

  const staffUser = async (prefix: string): Promise<Actor> => {
    const user = await registerUser(http, prefix, 'Auditoria');
    const role = await db.roles.findFirstOrThrow({ where: { name: 'ADMIN' } });
    const row = await db.users.findUniqueOrThrow({
      where: { email: user.email },
    });
    await db.userRoles.create({
      data: { userId: row.id, roleId: role.id, createdBy: 'e2e' },
    });
    const session = await login(http, user.email, E2E_PASSWORD);
    return { token: session.accessToken, referenceId: user.referenceId };
  };

  /** Crea por API (ruteo por referenceId) y lee la PK de la base para cruzar con audit_logs. */
  const createCategory = async (
    actor: Actor,
  ): Promise<{ id: number; ref: string }> => {
    const suffix = uniqueSuffix();
    const res = await http
      .post(`${PREFIX}/admin/categories`)
      .set(bearer(actor.token))
      .send({ name: `Auditoría ${suffix}`, slug: `auditoria-${suffix}` })
      .expect(201);
    const body = unwrap(res.body);
    expect(body).not.toHaveProperty('id');
    const ref = body.referenceId as string;
    const { id } = await db.category.findUniqueOrThrow({
      where: { referenceId: ref },
      select: { id: true },
    });
    return { id, ref };
  };

  const logsOf = (tableName: string, recordId: number) =>
    db.auditLogs.findMany({
      where: { tableName, recordId: String(recordId) },
      orderBy: { id: 'asc' },
    });

  beforeAll(async () => {
    ctx = await bootApp();
    http = ctx.http;
    db = ctx.app.get(PrismaDatasource);
    a = await staffUser('aud_a');
    b = await staffUser('aud_b');
    c = await staffUser('aud_c');
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('CP-BE-AUD-001: alta, cambio y baja registran a quien hizo cada petición, con IP', async () => {
    const { id, ref } = await createCategory(a);

    // Un cambio previo de A deja su referenceId en la fila: el de B no debe heredarlo.
    await http
      .patch(`${PREFIX}/admin/categories/${ref}`)
      .set(bearer(a.token))
      .send({ description: 'cambiada por A' })
      .expect(200);
    await http
      .patch(`${PREFIX}/admin/categories/${ref}`)
      .set(bearer(b.token))
      .send({ description: 'cambiada por B' })
      .expect(200);
    const afterUpdate = await db.category.findUniqueOrThrow({ where: { id } });
    await http
      .delete(`${PREFIX}/admin/categories/${ref}`)
      .set(bearer(c.token))
      .expect(204);

    const logs = await logsOf('categories', id);
    expect(logs.map((l) => [l.operationType, l.changedBy])).toEqual([
      ['INSERT', a.referenceId],
      ['UPDATE', a.referenceId],
      ['UPDATE', b.referenceId],
      ['DELETE', c.referenceId],
    ]);
    logs.forEach((l) => expect(l.ipAddress).toBeTruthy());
    expect(afterUpdate.lastChangedBy).toBe(b.referenceId);
  });

  it('CP-BE-AUD-002: un proceso de sistema no hereda el actor anterior', async () => {
    const { id, ref } = await createCategory(a);
    await http
      .patch(`${PREFIX}/admin/categories/${ref}`)
      .set(bearer(b.token))
      .send({ description: 'cambiada por B' })
      .expect(200);

    // Sin petición: como un job, sin contexto de auditoría. Varias veces para reutilizar
    // conexiones del pool donde antes se fijaron las variables de sesión.
    for (let i = 0; i < 5; i++) {
      await db.extended.category.update({
        where: { id },
        data: { sortOrder: i + 1 },
      });
    }
    const afterUpdate = await db.category.findUniqueOrThrow({ where: { id } });
    await db.extended.category.delete({ where: { id } });

    const system = (await logsOf('categories', id)).slice(2);
    expect(system).toHaveLength(6);
    const people = [a.referenceId, b.referenceId];
    system.forEach((l) => {
      expect(people).not.toContain(l.changedBy);
      expect(l.changedBy).toBeTruthy();
    });
    expect(afterUpdate.lastChangedBy).toBeNull();
  });

  it('CP-BE-AUD-003: el actor que la sentencia declara se respeta', async () => {
    const { id } = await createCategory(a);

    await db.extended.category.update({
      where: { id },
      data: { sortOrder: 7, lastChangedBy: 'job-declarado' },
    });

    const logs = await logsOf('categories', id);
    expect(logs.at(-1)?.changedBy).toBe('job-declarado');
    await db.extended.category.delete({ where: { id } });
  });

  it('CP-BE-AUD-004: un usuario sin rol de staff queda como actor de sus propios cambios', async () => {
    const user = await registerUser(http, 'aud_user', 'Comun');
    const other = await login(http, user.email, E2E_PASSWORD);
    const mine = await db.userSession.findMany({
      where: { user: { email: user.email }, revokedAt: null },
    });
    expect(mine.length).toBeGreaterThan(1);

    await http
      .post(`${PREFIX}/auth/sessions/revoke-others`)
      .set(bearer(other.accessToken))
      .expect((r) => expect([200, 201, 204]).toContain(r.status));

    const revoked = await db.userSession.findFirstOrThrow({
      where: { user: { email: user.email }, revokedAt: { not: null } },
    });
    const logs = await logsOf('user_sessions', revoked.id);
    expect(logs.at(-1)?.operationType).toBe('UPDATE');
    expect(logs.at(-1)?.changedBy).toBe(user.referenceId);
  });
});
