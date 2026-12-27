/**
 * Suite: WsJwtGuard (token de acceso en los mensajes de WebSocket)
 * Casos: CP-BE-LOC-019 (ver test/qa/casos/CP-LOC.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: JwtService y socket mockeados
 * Trazabilidad: DEF-BE-073 (refresh/temp token aceptados en el WebSocket)
 */
import { ExecutionContext } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { WsJwtGuard } from './ws-jwt.guard';

const mockVerifyAsync = jest.fn();

function contextFor(token: string | undefined): ExecutionContext {
  const client = {
    handshake: { auth: { token }, headers: {} },
    data: {},
  };
  return {
    switchToWs: () => ({ getClient: () => client }),
  } as unknown as ExecutionContext;
}

describe('WsJwtGuard', () => {
  const guard = new WsJwtGuard({ verifyAsync: mockVerifyAsync } as never);

  afterEach(() => jest.clearAllMocks());

  it('debe permitir un token de acceso válido', async () => {
    // Arrange
    mockVerifyAsync.mockResolvedValue({ sub: 'u1', tokenType: 'accessToken' });

    // Act
    const result = await guard.canActivate(contextFor('tok'));

    // Assert
    expect(result).toBe(true);
  });

  it.each([
    'refreshToken',
    'emailVerification',
    'passwordCreate',
    'passwordReset',
    undefined,
  ])('DEF-BE-073: debe rechazar un token de tipo %s', async (tokenType) => {
    // Arrange
    mockVerifyAsync.mockResolvedValue({ sub: 'u1', tokenType });

    // Act & Assert
    await expect(guard.canActivate(contextFor('tok'))).rejects.toThrow(
      WsException,
    );
  });

  it('debe rechazar si no hay token', async () => {
    // Act & Assert
    await expect(guard.canActivate(contextFor(undefined))).rejects.toThrow(
      WsException,
    );
  });
});
