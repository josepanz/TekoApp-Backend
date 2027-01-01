/**
 * Suite: WsJwtGuard (sesión vigente en los mensajes de WebSocket)
 * Casos: CP-BE-LOC-019, CP-BE-LOC-033 (ver test/qa/casos/CP-LOC.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: socket mockeado con el estado que deja el handshake
 * Trazabilidad: openspec/decisions.md (contrato del socket de ubicación)
 */
import { ExecutionContext } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { WsJwtGuard } from './ws-jwt.guard';

const nowSec = () => Math.floor(Date.now() / 1000);

function contextFor(data: Record<string, unknown>): ExecutionContext {
  return {
    switchToWs: () => ({ getClient: () => ({ data }) }),
  } as unknown as ExecutionContext;
}

describe('WsJwtGuard', () => {
  const guard = new WsJwtGuard();

  it('debe permitir una sesión vigente, venga de token o de ticket', () => {
    // Act
    const result = guard.canActivate(
      contextFor({ user: { sub: 'u1' }, accessExp: nowSec() + 60 }),
    );

    // Assert
    expect(result).toBe(true);
  });

  it.each([
    ['sin usuario', { accessExp: nowSec() + 60 }],
    ['sin vencimiento', { user: { sub: 'u1' } }],
    ['con la sesión vencida', { user: { sub: 'u1' }, accessExp: nowSec() - 1 }],
  ])('debe rechazar un socket %s', (_label, data) => {
    // Act & Assert
    expect(() => guard.canActivate(contextFor(data))).toThrow(WsException);
  });
});
