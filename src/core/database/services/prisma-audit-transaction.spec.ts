/**
 * Suite: transacciones explícitas con contexto de auditoría (actor de staff).
 * Casos: CP-BE-ADM-015 (ver test/qa/casos/CP-ADM.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: cliente Prisma simulado.
 * Trazabilidad: openspec/decisions.md "Dos emisores".
 */
import { auditStorage, bindAuditToTransactions } from './prisma.service';

const context = {
  userId: 'staff-ref',
  ip: '127.0.0.1',
  userAgent: 'jest',
  applicationName: 'tekoapp-backend',
};

function fakeClient() {
  const tx = { $executeRaw: jest.fn().mockResolvedValue(1) };
  const original = jest.fn((arg: unknown) =>
    typeof arg === 'function'
      ? (arg as (t: unknown) => unknown)(tx)
      : (Promise.all(arg as unknown[]) as Promise<unknown>),
  );
  const client = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: original as (arg: unknown) => Promise<unknown>,
  };
  bindAuditToTransactions(client as never, () => 'pepper');
  return { client, tx, original };
}

describe('bindAuditToTransactions', () => {
  it('sin contexto de auditoría no agrega sentencias', async () => {
    const { client, tx } = fakeClient();

    const result = await client.$transaction(() => Promise.resolve('ok'));

    expect(result).toBe('ok');
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('fija el actor dentro de la misma transacción interactiva', async () => {
    const { client, tx } = fakeClient();

    await auditStorage.run(context, () =>
      client.$transaction(() => Promise.resolve('ok')),
    );

    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(tx.$executeRaw.mock.calls[0]).toContain('staff-ref');
  });

  it('en la forma de array antepone las variables y devuelve solo lo pedido', async () => {
    const { client } = fakeClient();

    const result = await auditStorage.run(context, () =>
      client.$transaction([Promise.resolve('a'), Promise.resolve('b')]),
    );

    expect(result).toEqual(['a', 'b']);
    expect(client.$executeRaw).toHaveBeenCalledTimes(1);
  });
});
