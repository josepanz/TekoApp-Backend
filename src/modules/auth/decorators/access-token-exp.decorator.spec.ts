import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { sign } from 'jsonwebtoken';
import { accessTokenExp } from './access-token-exp.decorator';

function contextFor(authorization?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers: { authorization } }),
    }),
  } as unknown as ExecutionContext;
}

describe('AccessTokenExp', () => {
  it('debe devolver el vencimiento del Bearer', () => {
    // Arrange
    const token = sign({ exp: 2_000_000_000 }, 'secreto-de-prueba');

    // Act
    const exp = accessTokenExp(undefined, contextFor(`Bearer ${token}`));

    // Assert
    expect(exp).toBe(2_000_000_000);
  });

  it.each([undefined, 'Bearer basura'])(
    'debe rechazar la cabecera %j',
    (header) => {
      // Act & Assert
      expect(() => accessTokenExp(undefined, contextFor(header))).toThrow(
        UnauthorizedException,
      );
    },
  );
});
