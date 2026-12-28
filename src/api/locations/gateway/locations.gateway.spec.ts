/**
 * Suite: gateway WS de ubicación: handshake (ticket o token), vida de la sesión, límites de envío,
 * revalidación de suscriptores y eventos identificados por referenceId
 * Casos: CP-BE-LOC-006, CP-BE-LOC-007, CP-BE-LOC-031..037 (ver test/qa/casos/CP-LOC.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: LocationsService, JwtService, tickets y socket mockeados
 * Trazabilidad: openspec/decisions.md (contrato del socket de ubicación)
 */
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { APP_CONFIG } from '@core/config/config-loader';
import { WsJwtGuard } from '@auth/guards/ws-jwt.guard';
import { RealtimeTicketService } from '@modules/realtime-ticket/services/realtime-ticket.service';
import { LocationsGateway } from './locations.gateway';
import { LocationsService } from '../services/locations.service';

const mockVerifyAsync = jest.fn();
const mockConsume = jest.fn();
const mockFindProfessionalByUserRef = jest.fn();
const mockUpdateLocation = jest.fn();
const mockCanViewExactLocation = jest.fn();
const mockApproximate = jest.fn();
const mockIsUserActive = jest.fn();
const mockResolveProfessionalIdByReferenceId = jest.fn();
const mockFetchSockets = jest.fn();
const mockToEmit = jest.fn();
const mockServerEmit = jest.fn();

const PRO_REF = '3f2b8a54-6c1d-4e0a-9d7b-1a2b3c4d5e6f';
const POINT = { latitude: -25.3, longitude: -57.6 };
const nowSec = () => Math.floor(Date.now() / 1000);

const dataOf = (client: { data: unknown }) =>
  client.data as Record<string, unknown>;

function buildClient(overrides: Record<string, unknown> = {}) {
  return {
    handshake: { auth: { token: 'a-real-token' }, headers: {} },
    data: {} as Record<string, unknown>,
    join: jest.fn().mockResolvedValue(undefined),
    leave: jest.fn().mockResolvedValue(undefined),
    emit: jest.fn(),
    disconnect: jest.fn(),
    ...overrides,
  } as never;
}

const proClient = (extra: Record<string, unknown> = {}) =>
  buildClient({
    data: {
      user: { sub: 'pro-user' },
      accessExp: nowSec() + 900,
      professionalId: 42,
      professionalReferenceId: PRO_REF,
      ...extra,
    },
  });

const update = (location: unknown = POINT) => ({ location }) as never;

describe('LocationsGateway', () => {
  let gateway: LocationsGateway;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LocationsGateway,
        {
          provide: LocationsService,
          useValue: {
            findProfessionalByUserRef: mockFindProfessionalByUserRef,
            updateLocation: mockUpdateLocation,
            canViewExactLocation: mockCanViewExactLocation,
            approximate: mockApproximate,
            isUserActive: mockIsUserActive,
            resolveProfessionalIdByReferenceId:
              mockResolveProfessionalIdByReferenceId,
          },
        },
        { provide: JwtService, useValue: { verifyAsync: mockVerifyAsync } },
        { provide: RealtimeTicketService, useValue: { consume: mockConsume } },
        {
          provide: APP_CONFIG.KEY,
          useValue: {
            realtime: {
              locationMinIntervalMs: 3000,
              approxBroadcastIntervalMs: 15000,
              subscriberRecheckMs: 30000,
            },
          },
        },
      ],
    }).compile();

    gateway = module.get(LocationsGateway);
    mockIsUserActive.mockResolvedValue(true);
    mockUpdateLocation.mockResolvedValue({ id: 42, isOnline: true });
    mockApproximate.mockReturnValue({ latitude: -25.31, longitude: -57.61 });
    mockResolveProfessionalIdByReferenceId.mockResolvedValue(5);
    mockFetchSockets.mockResolvedValue([]);
    gateway.server = {
      emit: mockServerEmit,
      to: jest.fn().mockReturnValue({ emit: mockToEmit }),
      in: jest.fn().mockReturnValue({ fetchSockets: mockFetchSockets }),
    } as never;
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('handshake', () => {
    it('debe dejar usuario, fin de sesión y profesional (id y referenceId) al autenticar por token', async () => {
      // Arrange
      mockVerifyAsync.mockResolvedValue({
        sub: 'user-1',
        exp: 2_000_000_000,
        tokenType: 'accessToken',
      });
      mockFindProfessionalByUserRef.mockResolvedValue({
        id: 42,
        referenceId: PRO_REF,
      });
      const client = buildClient();

      // Act
      const authenticated = await gateway.authenticateHandshake(client);

      // Assert
      expect(authenticated).toBe(true);
      expect(client.data).toEqual({
        user: { sub: 'user-1' },
        accessExp: 2_000_000_000,
        professionalId: 42,
        professionalReferenceId: PRO_REF,
      });
    });

    it('debe aceptar un usuario sin perfil profesional', async () => {
      // Arrange
      mockVerifyAsync.mockResolvedValue({
        sub: 'user-1',
        exp: 2_000_000_000,
        tokenType: 'accessToken',
      });
      mockFindProfessionalByUserRef.mockResolvedValue(null);
      const client = buildClient();

      // Act
      const authenticated = await gateway.authenticateHandshake(client);

      // Assert
      expect(authenticated).toBe(true);
      expect(dataOf(client).professionalId).toBeUndefined();
    });

    it('debe autenticar por ticket, con prioridad sobre el token', async () => {
      // Arrange
      mockConsume.mockResolvedValue({ sub: 'user-1', accessExp: 2e9 });
      mockFindProfessionalByUserRef.mockResolvedValue(null);
      const client = buildClient({
        handshake: { auth: { ticket: 'tk', token: 'otro' }, headers: {} },
      });

      // Act
      const authenticated = await gateway.authenticateHandshake(client);

      // Assert
      expect(authenticated).toBe(true);
      expect(mockConsume).toHaveBeenCalledWith('tk');
      expect(mockVerifyAsync).not.toHaveBeenCalled();
      expect(dataOf(client).accessExp).toBe(2e9);
    });

    it.each([['usado-o-vencido'], [123]])(
      'debe rechazar el ticket %j sin recurrir al token',
      async (ticket) => {
        // Arrange
        mockConsume.mockResolvedValue(null);
        const client = buildClient({
          handshake: { auth: { ticket, token: 'valido' }, headers: {} },
        });

        // Act
        const authenticated = await gateway.authenticateHandshake(client);

        // Assert
        expect(authenticated).toBe(false);
        expect(mockVerifyAsync).not.toHaveBeenCalled();
      },
    );

    it('debe rechazar el segundo uso de un mismo ticket', async () => {
      // Arrange
      mockConsume
        .mockResolvedValueOnce({ sub: 'user-1', accessExp: 2e9 })
        .mockResolvedValueOnce(null);
      mockFindProfessionalByUserRef.mockResolvedValue(null);
      const handshake = { auth: { ticket: 'tk' }, headers: {} };

      // Act
      const first = await gateway.authenticateHandshake(
        buildClient({ handshake }),
      );
      const second = await gateway.authenticateHandshake(
        buildClient({ handshake }),
      );

      // Assert
      expect([first, second]).toEqual([true, false]);
    });

    it.each([
      'refreshToken',
      'emailVerification',
      'passwordCreate',
      'passwordReset',
      undefined,
    ])('debe rechazar un token de tipo %s', async (tokenType) => {
      // Arrange
      mockVerifyAsync.mockResolvedValue({ sub: 'user-1', tokenType });
      const client = buildClient();

      // Act
      const authenticated = await gateway.authenticateHandshake(client);

      // Assert
      expect(authenticated).toBe(false);
      expect(dataOf(client).user).toBeUndefined();
    });

    it('debe rechazar una cuenta que ya no está activa', async () => {
      // Arrange
      mockConsume.mockResolvedValue({ sub: 'user-1', accessExp: 2e9 });
      mockIsUserActive.mockResolvedValue(false);
      const client = buildClient({
        handshake: { auth: { ticket: 'tk' }, headers: {} },
      });

      // Act
      const authenticated = await gateway.authenticateHandshake(client);

      // Assert
      expect(authenticated).toBe(false);
      expect(mockFindProfessionalByUserRef).not.toHaveBeenCalled();
    });

    it('debe aceptar el token de la cabecera Authorization con el prefijo Bearer', async () => {
      // Arrange
      mockVerifyAsync.mockResolvedValue({
        sub: 'user-1',
        exp: 2e9,
        tokenType: 'accessToken',
      });
      const client = buildClient({
        handshake: { auth: {}, headers: { authorization: 'Bearer abc.def' } },
      });

      // Act
      const authenticated = await gateway.authenticateHandshake(client);

      // Assert
      expect(authenticated).toBe(true);
      expect(mockVerifyAsync).toHaveBeenCalledWith('abc.def');
    });

    it('debe rechazar mediante el middleware con el error unauthorized', async () => {
      // Arrange
      mockVerifyAsync.mockRejectedValue(new Error('token inválido'));
      const mockUse = jest.fn<
        void,
        [(c: unknown, n: (e?: Error) => void) => void]
      >();
      gateway.afterInit({ use: mockUse } as never);
      const next = jest.fn();

      // Act
      mockUse.mock.calls[0][0](buildClient(), next);
      await new Promise((resolve) => setImmediate(resolve));

      // Assert
      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'unauthorized' }),
      );
    });
  });

  describe('vida del socket', () => {
    it('debe unir al profesional a su sala', async () => {
      // Arrange
      jest.useFakeTimers();
      const client = proClient();

      // Act
      await gateway.handleConnection(client);

      // Assert
      expect(client.join).toHaveBeenCalledWith('professional:42');
      expect(client.disconnect).not.toHaveBeenCalled();
    });

    it('debe emitir sessionExpired y desconectar al vencer la sesión', async () => {
      // Arrange
      jest.useFakeTimers();
      const client = proClient({ accessExp: nowSec() + 60 });
      await gateway.handleConnection(client);

      // Act
      jest.advanceTimersByTime(58_000);
      expect(client.emit).not.toHaveBeenCalled();
      jest.advanceTimersByTime(2_000);

      // Assert
      expect(client.emit).toHaveBeenCalledWith('sessionExpired', {});
      expect(client.disconnect).toHaveBeenCalledWith(true);
    });

    it('debe cancelar el temporizador al desconectarse', async () => {
      // Arrange
      jest.useFakeTimers();
      const client = proClient({ accessExp: nowSec() + 60 });
      await gateway.handleConnection(client);

      // Act
      gateway.handleDisconnect(client);
      jest.advanceTimersByTime(120_000);

      // Assert
      expect(client.emit).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
    });

    it('debe desconectar un socket que llegó sin autenticar', async () => {
      // Arrange
      const client = buildClient();

      // Act
      await gateway.handleConnection(client);

      // Assert
      expect(client.disconnect).toHaveBeenCalled();
      expect(client.join).not.toHaveBeenCalled();
    });
  });

  describe('updateLocation', () => {
    it('debe emitir todo por referenceId, sin id numérico ni la entidad del profesional', async () => {
      // Arrange
      const client = proClient();

      // Act
      const result = await gateway.handleUpdateLocation(update(), client);

      // Assert
      expect(result).toEqual({ success: true });
      expect(mockUpdateLocation).toHaveBeenCalledWith(42, POINT);
      const timestamp = expect.any(Date) as unknown;
      expect(mockServerEmit).toHaveBeenCalledWith('locationUpdated', {
        professionalReferenceId: PRO_REF,
        location: { latitude: -25.31, longitude: -57.61, timestamp },
      });
      expect(mockToEmit).toHaveBeenCalledWith('exactLocationUpdated', {
        professionalReferenceId: PRO_REF,
        location: { ...POINT, timestamp },
      });
      expect(client.emit).toHaveBeenCalledWith('locationUpdateConfirmed', {
        success: true,
        location: { ...POINT, timestamp },
      });
    });

    it('debe rechazar con NOT_PROFESSIONAL si el socket no tiene perfil profesional', async () => {
      // Arrange
      const client = buildClient({ data: { user: { sub: 'u' } } });

      // Act
      await gateway.handleUpdateLocation(update(), client);

      // Assert
      expect(mockUpdateLocation).not.toHaveBeenCalled();
      expect(client.emit).toHaveBeenCalledWith(
        'locationUpdateError',
        expect.objectContaining({ code: 'NOT_PROFESSIONAL' }),
      );
    });

    it.each([
      [{ latitude: 999, longitude: 0 }],
      [{ latitude: 'abc', longitude: 0 }],
      [{ latitude: null, longitude: null }],
      [{}],
    ])('debe rechazar con INVALID el payload %j', async (location) => {
      // Arrange
      const client = proClient();

      // Act
      await gateway.handleUpdateLocation(update(location), client);

      // Assert
      expect(mockUpdateLocation).not.toHaveBeenCalled();
      expect(mockServerEmit).not.toHaveBeenCalled();
      expect(client.emit).toHaveBeenCalledWith(
        'locationUpdateError',
        expect.objectContaining({ success: false, code: 'INVALID' }),
      );
    });

    it('no debe exponer el detalle interno si falla el guardado', async () => {
      // Arrange
      mockUpdateLocation.mockRejectedValue(new Error('detalle de la base'));
      const client = proClient();

      // Act
      const result = await gateway.handleUpdateLocation(update(), client);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).not.toContain('detalle de la base');
    });

    it('debe responder THROTTLED con retryAfterMs a envíos seguidos y aceptar pasado el intervalo', async () => {
      // Arrange
      jest.useFakeTimers();
      const client = proClient();
      await gateway.handleUpdateLocation(update(), client);
      jest.advanceTimersByTime(1000);

      // Act
      await gateway.handleUpdateLocation(update(), client);
      jest.advanceTimersByTime(2000);
      const later = await gateway.handleUpdateLocation(update(), client);

      // Assert
      expect(client.emit).toHaveBeenCalledWith(
        'locationUpdateError',
        expect.objectContaining({ code: 'THROTTLED', retryAfterMs: 2000 }),
      );
      expect(later).toEqual({ success: true });
      expect(mockUpdateLocation).toHaveBeenCalledTimes(2);
    });

    it('debe difundir la aproximada como mucho una vez por intervalo y por profesional', async () => {
      // Arrange
      jest.useFakeTimers();

      // Act
      await gateway.handleUpdateLocation(update(), proClient());
      jest.advanceTimersByTime(5000);
      await gateway.handleUpdateLocation(update(), proClient());
      const afterSecond = mockServerEmit.mock.calls.length;
      jest.advanceTimersByTime(10_000);
      await gateway.handleUpdateLocation(update(), proClient());

      // Assert
      expect(afterSecond).toBe(1);
      expect(mockServerEmit).toHaveBeenCalledTimes(2);
      expect(mockToEmit).toHaveBeenCalledTimes(3);
    });

    it('no debe difundir la aproximada si el profesional no está en línea', async () => {
      // Arrange
      mockUpdateLocation.mockResolvedValue({ id: 42, isOnline: false });

      // Act
      await gateway.handleUpdateLocation(update(), proClient());

      // Assert
      expect(mockServerEmit).not.toHaveBeenCalled();
      expect(mockToEmit).toHaveBeenCalled();
    });

    it('debe desconectar sin guardar al profesional cuya cuenta dejó de estar activa', async () => {
      // Arrange
      mockIsUserActive.mockResolvedValue(false);
      const client = proClient();

      // Act
      await gateway.handleUpdateLocation(update(), client);

      // Assert
      expect(client.disconnect).toHaveBeenCalledWith(true);
      expect(mockUpdateLocation).not.toHaveBeenCalled();
    });
  });

  describe('revalidación de la sala exacta', () => {
    const member = (data: Record<string, unknown>) => ({
      data,
      leave: jest.fn(),
      emit: jest.fn(),
      disconnect: jest.fn(),
    });

    it('debe expulsar al que perdió permiso y desconectar la cuenta inactiva', async () => {
      // Arrange
      const revoked = member({ user: { sub: 'sin-servicio' } });
      const inactive = member({ user: { sub: 'bloqueado' } });
      const allowed = member({ user: { sub: 'activo' } });
      const anonymous = member({});
      mockFetchSockets.mockResolvedValue([
        revoked,
        inactive,
        allowed,
        anonymous,
      ]);
      mockIsUserActive.mockImplementation((sub: string) =>
        Promise.resolve(sub !== 'bloqueado'),
      );
      mockCanViewExactLocation.mockImplementation((sub: string) =>
        Promise.resolve(sub === 'activo'),
      );

      // Act
      await gateway.handleUpdateLocation(update(), proClient());

      // Assert
      expect(revoked.leave).toHaveBeenCalledWith('professional:42');
      expect(revoked.emit).toHaveBeenCalledWith(
        'subscriptionRevoked',
        expect.objectContaining({ professionalReferenceId: PRO_REF }),
      );
      expect(inactive.disconnect).toHaveBeenCalledWith(true);
      expect(anonymous.leave).toHaveBeenCalledWith('professional:42');
      expect(allowed.leave).not.toHaveBeenCalled();
      expect(allowed.disconnect).not.toHaveBeenCalled();
    });

    it('debe consultar el permiso de cada suscriptor como mucho una vez por intervalo', async () => {
      // Arrange
      jest.useFakeTimers();
      const subscriber = member({ user: { sub: 'activo' } });
      mockFetchSockets.mockResolvedValue([subscriber]);
      mockCanViewExactLocation.mockResolvedValue(true);

      // Act
      for (let i = 0; i < 3; i++) {
        await gateway.handleUpdateLocation(update(), proClient());
        jest.advanceTimersByTime(5000);
      }
      const withinWindow = mockCanViewExactLocation.mock.calls.length;
      jest.advanceTimersByTime(30_000);
      await gateway.handleUpdateLocation(update(), proClient());

      // Assert
      expect(withinWindow).toBe(1);
      expect(mockCanViewExactLocation).toHaveBeenCalledTimes(2);
    });
  });

  describe('suscripción', () => {
    const viewer = () =>
      buildClient({
        data: { user: { sub: 'user-1' }, accessExp: nowSec() + 900 },
      });

    it('debe unir y confirmar con el referenceId', async () => {
      // Arrange
      mockCanViewExactLocation.mockResolvedValue(true);
      const client = viewer();

      // Act
      await gateway.handleSubscribeToProfessional(
        { professionalReferenceId: PRO_REF },
        client,
      );

      // Assert
      expect(mockCanViewExactLocation).toHaveBeenCalledWith('user-1', 5);
      expect(client.join).toHaveBeenCalledWith('professional:5');
      expect(client.emit).toHaveBeenCalledWith(
        'subscriptionConfirmed',
        expect.objectContaining({ professionalReferenceId: PRO_REF }),
      );
    });

    it('debe responder subscriptionError sin permiso', async () => {
      // Arrange
      mockCanViewExactLocation.mockResolvedValue(false);
      const client = viewer();

      // Act
      await gateway.handleSubscribeToProfessional(
        { professionalReferenceId: PRO_REF },
        client,
      );

      // Assert
      expect(client.join).not.toHaveBeenCalled();
      expect(client.emit).toHaveBeenCalledWith(
        'subscriptionError',
        expect.objectContaining({ professionalReferenceId: PRO_REF }),
      );
    });

    it.each(['5', undefined])(
      'debe rechazar el identificador %j sin consultar permisos',
      async (professionalReferenceId) => {
        // Arrange
        const client = viewer();

        // Act
        await gateway.handleSubscribeToProfessional(
          { professionalReferenceId: professionalReferenceId },
          client,
        );

        // Assert
        expect(mockCanViewExactLocation).not.toHaveBeenCalled();
        expect(client.join).not.toHaveBeenCalled();
      },
    );

    it('debe salir de la sala y confirmar al desuscribirse', async () => {
      // Arrange
      const client = viewer();

      // Act
      await gateway.handleUnsubscribeFromProfessional(
        { professionalReferenceId: PRO_REF },
        client,
      );

      // Assert
      expect(client.leave).toHaveBeenCalledWith('professional:5');
      expect(client.emit).toHaveBeenCalledWith(
        'unsubscriptionConfirmed',
        expect.objectContaining({ professionalReferenceId: PRO_REF }),
      );
    });

    it('debe exigir WsJwtGuard en todos los eventos', () => {
      // Act
      const guards = [
        'handleUpdateLocation',
        'handleSubscribeToProfessional',
        'handleUnsubscribeFromProfessional',
      ].map(
        (name) =>
          Reflect.getMetadata(
            '__guards__',
            Object.getOwnPropertyDescriptor(LocationsGateway.prototype, name)
              ?.value as object,
          ) as unknown[],
      );

      // Assert
      for (const list of guards) expect(list).toContain(WsJwtGuard);
    });
  });
});
