/**
 * Suite: JwtStrategy.validate (solo tokens de acceso autentican)
 * Casos: CP-BE-AUTH-040 (ver test/qa/casos/CP-AUTH.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: UsersDBService mockeado
 * Trazabilidad: DEF-BE-068 (refresh token usado como Bearer suplantaba a otro usuario)
 */
import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

const mockFindActiveUser = jest.fn();

describe('JwtStrategy.validate', () => {
  const strategy = new JwtStrategy(
    { findActiveUserByEmailWithPermissions: mockFindActiveUser } as never,
    { authentication: { publicKey: 'pk' } } as never,
  );

  afterEach(() => jest.clearAllMocks());

  it.each([
    'refreshToken',
    'emailVerification',
    'passwordCreate',
    'passwordReset',
    undefined,
    'otro',
  ])(
    'debe rechazar con 401 un token de tipo %s sin consultar usuarios',
    async (tokenType) => {
      // Arrange
      const payload = { sub: 'ref-1', tokenType };

      // Act & Assert
      await expect(strategy.validate(payload as never)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockFindActiveUser).not.toHaveBeenCalled();
    },
  );

  it('debe aceptar un token de acceso y resolver el usuario por email', async () => {
    // Arrange
    mockFindActiveUser.mockResolvedValue({
      id: 1,
      referenceId: 'ref-1',
      email: 'a@b.c',
      firstName: 'A',
      lastName: 'B',
      accessLevelId: null,
      status: 'ACTIVE',
      profileStatus: 'COMPLETE',
      permissions: [],
      roles: [],
    });

    // Act
    const result = await strategy.validate({
      sub: 'ref-1',
      email: 'a@b.c',
      tokenType: 'accessToken',
    } as never);

    // Assert
    expect(result.id).toBe(1);
    expect(mockFindActiveUser).toHaveBeenCalledWith('a@b.c');
    // Un access token anterior a las sesiones no trae `sid` y sigue autenticando.
    expect(result.sid).toBeUndefined();
  });

  // CP-BE-SES-037
  it('expone el sid del access token', async () => {
    mockFindActiveUser.mockResolvedValue({
      id: 1,
      permissions: [],
      roles: [],
    });

    const result = await strategy.validate({
      email: 'a@b.c',
      sid: 'fam-1',
      tokenType: 'accessToken',
    } as never);

    expect(result.sid).toBe('fam-1');
  });

  it('debe rechazar con 401 si el usuario no existe', async () => {
    // Arrange
    mockFindActiveUser.mockResolvedValue(null);

    // Act & Assert
    await expect(
      strategy.validate({ email: 'x@y.z', tokenType: 'accessToken' } as never),
    ).rejects.toThrow(UnauthorizedException);
  });
});
