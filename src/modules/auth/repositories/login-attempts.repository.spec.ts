/**
 * Suite: bloqueo de login para correos sin credencial (contador en Redis)
 * Casos: CP-BE-ENUM-002 (ver test/qa/casos/CP-ENUM.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: Redis mockeado
 * Trazabilidad: AUTH-1 (anti enumeración)
 */
import { createHash } from 'crypto';
import { LoginAttemptsRepository } from './login-attempts.repository';

const mockEval = jest.fn();
const mockHget = jest.fn();

const key = (email: string) =>
  `login-attempts:${createHash('sha256').update(email).digest('hex')}`;

describe('LoginAttemptsRepository', () => {
  const repository = new LoginAttemptsRepository({
    eval: mockEval,
    hget: mockHget,
  } as never);

  afterEach(() => jest.clearAllMocks());

  it('debe devolver null cuando el correo no tiene bloqueo', async () => {
    mockHget.mockResolvedValue(null);

    await expect(repository.findLockedUntil('a@test.com')).resolves.toBeNull();
    expect(mockHget).toHaveBeenCalledWith(key('a@test.com'), 'lockedUntil');
  });

  it('debe devolver el vencimiento del bloqueo guardado', async () => {
    mockHget.mockResolvedValue('1000');

    await expect(repository.findLockedUntil('a@test.com')).resolves.toEqual(
      new Date(1000),
    );
  });

  it('debe registrar el fallo con los mismos umbral y duraciones que las cuentas reales', async () => {
    mockEval.mockResolvedValue([0, 0]);
    const now = new Date(5000);

    const result = await repository.registerFailedAttempt('a@test.com', now);

    expect(result).toEqual({ lockedUntil: null, newlyLocked: false });
    expect(mockEval).toHaveBeenCalledWith(
      expect.any(String),
      1,
      key('a@test.com'),
      5000,
      4,
      300000,
      86400000,
      expect.any(Number),
    );
  });

  it('debe informar el bloqueo disparado por el intento', async () => {
    mockEval.mockResolvedValue([9000, 1]);

    await expect(
      repository.registerFailedAttempt('a@test.com', new Date(1)),
    ).resolves.toEqual({ lockedUntil: new Date(9000), newlyLocked: true });
  });
});
