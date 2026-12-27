/**
 * Suite: gateway WS de ubicación: subscribe/unsubscribe con regla de coordenada exacta, WsJwtGuard y canales locationUpdated (aproximada) vs exactLocationUpdated (sala)
 * Casos: CP-BE-LOC-006, CP-BE-LOC-007 (ver test/qa/casos/CP-LOC.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: LocationsService y socket mockeados
 * Trazabilidad: blindaje de /locations (commit f9b53da)
 */
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { WsJwtGuard } from '@auth/guards/ws-jwt.guard';
import { LocationsGateway } from './locations.gateway';
import { LocationsService } from '../services/locations.service';

const mockVerifyAsync = jest.fn();
const mockResolveProfessionalIdByUserRef = jest.fn();
const mockUpdateLocation = jest.fn();
const mockCanViewExactLocation = jest.fn();
const mockApproximate = jest.fn();
const mockIsUserActive = jest.fn();
const mockResolveProfessionalIdByReferenceId = jest.fn();
const PRO_REF = '3f2b8a54-6c1d-4e0a-9d7b-1a2b3c4d5e6f';
const mockFetchSockets = jest.fn();

function buildClient(overrides: Record<string, unknown> = {}) {
  return {
    handshake: { auth: { token: 'a-real-token' }, headers: {} },
    data: {},
    join: jest.fn().mockResolvedValue(undefined),
    leave: jest.fn().mockResolvedValue(undefined),
    emit: jest.fn(),
    disconnect: jest.fn(),
    ...overrides,
  } as never;
}

describe('LocationsGateway', () => {
  let gateway: LocationsGateway;
  let toEmit: jest.Mock;
  let serverEmit: jest.Mock;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LocationsGateway,
        {
          provide: LocationsService,
          useValue: {
            resolveProfessionalIdByUserRef: mockResolveProfessionalIdByUserRef,
            updateLocation: mockUpdateLocation,
            canViewExactLocation: mockCanViewExactLocation,
            approximate: mockApproximate,
            isUserActive: mockIsUserActive,
            resolveProfessionalIdByReferenceId:
              mockResolveProfessionalIdByReferenceId,
          },
        },
        { provide: JwtService, useValue: { verifyAsync: mockVerifyAsync } },
      ],
    }).compile();

    gateway = module.get<LocationsGateway>(LocationsGateway);
    mockIsUserActive.mockResolvedValue(true);
    mockResolveProfessionalIdByReferenceId.mockResolvedValue(5);
    toEmit = jest.fn();
    serverEmit = jest.fn();
    mockFetchSockets.mockResolvedValue([]);
    gateway.server = {
      emit: serverEmit,
      to: jest.fn().mockReturnValue({ emit: toEmit }),
      in: jest.fn().mockReturnValue({ fetchSockets: mockFetchSockets }),
    } as never;
  });

  afterEach(() => jest.clearAllMocks());

  describe('autenticación del handshake (OBS-W4-02)', () => {
    it('debe resolver el professionalId del usuario y dejarlo en client.data antes de aceptar la conexión', async () => {
      // Arrange
      mockVerifyAsync.mockResolvedValue({
        sub: 'user-ref-1',
        tokenType: 'accessToken',
      });
      mockResolveProfessionalIdByUserRef.mockResolvedValue(42);
      const client = buildClient();

      // Act
      const authenticated = await gateway.authenticateHandshake(client);

      // Assert
      expect(authenticated).toBe(true);
      expect((client.data as Record<string, unknown>).professionalId).toBe(42);
      expect((client.data as Record<string, unknown>).user).toEqual(
        expect.objectContaining({ sub: 'user-ref-1' }),
      );
    });

    it('debe permitir a un usuario sin perfil profesional, sin professionalId', async () => {
      // Arrange
      mockVerifyAsync.mockResolvedValue({
        sub: 'user-ref-1',
        tokenType: 'accessToken',
      });
      mockResolveProfessionalIdByUserRef.mockRejectedValue(
        new Error('sin perfil'),
      );
      const client = buildClient();

      // Act
      const authenticated = await gateway.authenticateHandshake(client);

      // Assert
      expect(authenticated).toBe(true);
      expect(
        (client.data as Record<string, unknown>).professionalId,
      ).toBeUndefined();
    });

    it.each([
      'refreshToken',
      'emailVerification',
      'passwordCreate',
      'passwordReset',
      undefined,
    ])(
      'DEF-BE-073: debe rechazar un token de tipo %s aunque la firma sea válida',
      async (tokenType) => {
        // Arrange
        mockVerifyAsync.mockResolvedValue({ sub: 'user-ref-1', tokenType });
        const client = buildClient();

        // Act
        const authenticated = await gateway.authenticateHandshake(client);

        // Assert
        expect(authenticated).toBe(false);
        expect((client.data as Record<string, unknown>).user).toBeUndefined();
      },
    );

    it('DEF-BE-073: debe rechazar un token válido de una cuenta que ya no está activa', async () => {
      // Arrange
      mockVerifyAsync.mockResolvedValue({
        sub: 'user-ref-1',
        tokenType: 'accessToken',
      });
      mockIsUserActive.mockResolvedValue(false);
      const client = buildClient();

      // Act
      const authenticated = await gateway.authenticateHandshake(client);

      // Assert
      expect(authenticated).toBe(false);
      expect(mockResolveProfessionalIdByUserRef).not.toHaveBeenCalled();
    });

    it('debe aceptar el token de la cabecera Authorization con el prefijo Bearer', async () => {
      // Arrange
      mockVerifyAsync.mockResolvedValue({
        sub: 'user-ref-1',
        tokenType: 'accessToken',
      });
      mockResolveProfessionalIdByUserRef.mockResolvedValue(42);
      const client = buildClient({
        handshake: { auth: {}, headers: { authorization: 'Bearer abc.def' } },
      });

      // Act
      const authenticated = await gateway.authenticateHandshake(client);

      // Assert
      expect(mockVerifyAsync).toHaveBeenCalledWith('abc.def');
      expect(authenticated).toBe(true);
    });

    it('debe rechazar si el token es inválido o falta', async () => {
      // Arrange
      mockVerifyAsync.mockRejectedValue(new Error('token inválido'));
      const invalid = buildClient();
      const missing = buildClient({ handshake: { auth: {}, headers: {} } });

      // Act
      const invalidResult = await gateway.authenticateHandshake(invalid);
      const missingResult = await gateway.authenticateHandshake(missing);

      // Assert
      expect(invalidResult).toBe(false);
      expect(missingResult).toBe(false);
    });

    it('afterInit debe registrar un middleware que rechaza el handshake no autenticado con el error unauthorized', async () => {
      // Arrange
      mockVerifyAsync.mockRejectedValue(new Error('token inválido'));
      const mockUse = jest.fn<
        void,
        [(c: unknown, n: (e?: Error) => void) => void]
      >();
      gateway.afterInit({ use: mockUse } as never);
      const middleware = mockUse.mock.calls[0][0];
      const next = jest.fn();

      // Act
      middleware(buildClient(), next);
      await new Promise((resolve) => setImmediate(resolve));

      // Assert
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('handleConnection', () => {
    it('debe unir al profesional a su sala propia usando lo resuelto por el middleware', async () => {
      // Arrange
      const client = buildClient({
        data: { user: { sub: 'user-ref-1' }, professionalId: 42 },
      });

      // Act
      await gateway.handleConnection(client);

      // Assert
      expect(client.join).toHaveBeenCalledWith('professional:42');
      expect(client.disconnect).not.toHaveBeenCalled();
    });

    it('debe desconectar un socket que llegó sin autenticar (defensa en profundidad)', async () => {
      // Arrange
      const client = buildClient();

      // Act
      await gateway.handleConnection(client);

      // Assert
      expect(client.disconnect).toHaveBeenCalled();
      expect(client.join).not.toHaveBeenCalled();
    });
  });

  describe('handleUpdateLocation', () => {
    it('nunca confía en un professionalId mandado por el cliente — usa el resuelto en la conexión', async () => {
      // Arrange
      const client = buildClient({ data: { professionalId: 42 } });
      mockUpdateLocation.mockResolvedValue({ id: 42, isOnline: true });
      mockApproximate.mockReturnValue({ latitude: -25.31, longitude: -57.61 });

      // Act
      const result = await gateway.handleUpdateLocation(
        { location: { latitude: -25.3, longitude: -57.6 } },
        client,
      );

      // Assert
      expect(mockUpdateLocation).toHaveBeenCalledWith(42, {
        latitude: -25.3,
        longitude: -57.6,
      });
      expect(result).toEqual({ success: true });
      // Canal global: solo aproximada. Canal exacto: solo la sala del profesional.
      expect(serverEmit).toHaveBeenCalledWith(
        'locationUpdated',
        expect.objectContaining({
          location: expect.objectContaining({
            latitude: -25.31,
            longitude: -57.61,
          }) as unknown,
        }),
      );
      expect(toEmit).toHaveBeenCalledWith(
        'exactLocationUpdated',
        expect.anything(),
      );
    });

    it('no difunde por el canal global si el profesional no esta en linea', async () => {
      const client = buildClient({ data: { professionalId: 42 } });
      mockUpdateLocation.mockResolvedValue({ id: 42, isOnline: false });
      await gateway.handleUpdateLocation(
        { location: { latitude: -25.3, longitude: -57.6 } },
        client,
      );
      expect(serverEmit).not.toHaveBeenCalled();
    });

    it.each([
      [{ latitude: 999, longitude: 0 }],
      [{ latitude: 'abc', longitude: 0 }],
      [{ latitude: null, longitude: null }],
      [{}],
    ])(
      'DEF-BE-074: debe rechazar el payload inválido %j sin guardar ni difundir',
      async (location) => {
        // Arrange
        const client = buildClient({ data: { professionalId: 42 } });

        // Act
        const result = await gateway.handleUpdateLocation(
          { location } as never,
          client,
        );

        // Assert
        expect(result.success).toBe(false);
        expect(mockUpdateLocation).not.toHaveBeenCalled();
        expect(serverEmit).not.toHaveBeenCalled();
        expect(toEmit).not.toHaveBeenCalled();
        expect(client.emit).toHaveBeenCalledWith(
          'locationUpdateError',
          expect.objectContaining({ success: false }),
        );
      },
    );

    it('DEF-BE-074: debe aceptar coordenadas numéricas válidas con campos opcionales', async () => {
      // Arrange
      const client = buildClient({ data: { professionalId: 42 } });
      mockUpdateLocation.mockResolvedValue({ id: 42, isOnline: false });

      // Act
      const result = await gateway.handleUpdateLocation(
        { location: { latitude: -25.3, longitude: -57.6, accuracy: 5 } },
        client,
      );

      // Assert
      expect(result).toEqual({ success: true });
      expect(mockUpdateLocation).toHaveBeenCalled();
    });

    it('DEF-BE-075: debe expulsar de la sala exacta al suscriptor que ya no está autorizado, sin tocar al propio profesional ni a los autorizados', async () => {
      // Arrange
      const owner = {
        data: { professionalId: 42 },
        leave: jest.fn(),
        emit: jest.fn(),
      };
      const revoked = {
        data: { user: { sub: 'cliente-viejo' } },
        leave: jest.fn(),
        emit: jest.fn(),
      };
      const allowed = {
        data: { user: { sub: 'cliente-activo' } },
        leave: jest.fn(),
        emit: jest.fn(),
      };
      mockFetchSockets.mockResolvedValue([owner, revoked, allowed]);
      mockCanViewExactLocation.mockImplementation((sub: string) =>
        Promise.resolve(sub === 'cliente-activo'),
      );
      mockUpdateLocation.mockResolvedValue({ id: 42, isOnline: false });
      const client = buildClient({ data: { professionalId: 42 } });

      // Act
      await gateway.handleUpdateLocation(
        { location: { latitude: -25.3, longitude: -57.6 } },
        client,
      );

      // Assert
      expect(revoked.leave).toHaveBeenCalledWith('professional:42');
      expect(revoked.emit).toHaveBeenCalledWith(
        'subscriptionRevoked',
        expect.anything(),
      );
      expect(owner.leave).not.toHaveBeenCalled();
      expect(allowed.leave).not.toHaveBeenCalled();
      expect(mockCanViewExactLocation).toHaveBeenCalledTimes(2);
      expect(toEmit).toHaveBeenCalledWith(
        'exactLocationUpdated',
        expect.anything(),
      );
    });

    it('DEF-BE-075: un socket sin usuario en la sala se expulsa', async () => {
      // Arrange
      const anon = { data: {}, leave: jest.fn(), emit: jest.fn() };
      mockFetchSockets.mockResolvedValue([anon]);
      mockUpdateLocation.mockResolvedValue({ id: 42, isOnline: false });

      // Act
      await gateway.handleUpdateLocation(
        { location: { latitude: -25.3, longitude: -57.6 } },
        buildClient({ data: { professionalId: 42 } }),
      );

      // Assert
      expect(anon.leave).toHaveBeenCalledWith('professional:42');
      expect(mockCanViewExactLocation).not.toHaveBeenCalled();
    });

    it('debe rechazar la actualización si el socket no resolvió un professionalId propio', async () => {
      // Arrange
      const client = buildClient({ data: {} });

      // Act
      const result = await gateway.handleUpdateLocation(
        { location: { latitude: -25.3, longitude: -57.6 } },
        client,
      );

      // Assert
      expect(mockUpdateLocation).not.toHaveBeenCalled();
      expect(result.success).toBe(false);
    });
  });

  describe('handleSubscribeToProfessional', () => {
    const clientWithUser = () =>
      buildClient({ data: { user: { sub: 'user-ref-1' } } });

    it('hace join y confirma cuando la regla de ubicacion exacta se cumple (propio/admin/servicio activo)', async () => {
      mockCanViewExactLocation.mockResolvedValue(true);
      const client = clientWithUser();
      await gateway.handleSubscribeToProfessional(
        { professionalId: PRO_REF },
        client,
      );
      expect(mockCanViewExactLocation).toHaveBeenCalledWith('user-ref-1', 5);
      expect(client.join).toHaveBeenCalledWith('professional:5');
      expect(client.emit).toHaveBeenCalledWith(
        'subscriptionConfirmed',
        expect.anything(),
      );
    });

    it('emite error y NO hace join si no cumple la regla', async () => {
      mockCanViewExactLocation.mockResolvedValue(false);
      const client = clientWithUser();
      await gateway.handleSubscribeToProfessional(
        { professionalId: PRO_REF },
        client,
      );
      expect(client.join).not.toHaveBeenCalled();
      expect(client.emit).toHaveBeenCalledWith(
        'subscriptionError',
        expect.anything(),
      );
    });

    it('emite subscriptionError y NO hace join si el referenceId no corresponde a ningún profesional', async () => {
      mockResolveProfessionalIdByReferenceId.mockResolvedValue(null);
      const client = clientWithUser();
      await gateway.handleSubscribeToProfessional(
        { professionalId: PRO_REF },
        client,
      );
      expect(mockCanViewExactLocation).not.toHaveBeenCalled();
      expect(client.join).not.toHaveBeenCalled();
      expect(client.emit).toHaveBeenCalledWith(
        'subscriptionError',
        expect.anything(),
      );
    });

    it('rechaza un professionalId que no es un referenceId (UUID) sin consultar permisos', async () => {
      const client = clientWithUser();
      await gateway.handleSubscribeToProfessional(
        { professionalId: '5' },
        client,
      );
      expect(mockCanViewExactLocation).not.toHaveBeenCalled();
      expect(client.join).not.toHaveBeenCalled();
    });

    it('subscribe y unsubscribe tienen WsJwtGuard', () => {
      for (const name of [
        'handleSubscribeToProfessional',
        'handleUnsubscribeFromProfessional',
      ]) {
        const method = Object.getOwnPropertyDescriptor(
          LocationsGateway.prototype,
          name,
        )?.value as object;
        const guards = Reflect.getMetadata('__guards__', method) as unknown[];
        expect(guards).toContain(WsJwtGuard);
      }
    });
  });
});
