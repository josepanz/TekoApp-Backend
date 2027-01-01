/**
 * Suite: flujo de cobro con pasarela (checkout-session, callback verificado, estado, conciliación).
 * Casos: CP-BE-GW-020..032 (ver test/qa/casos/CP-GW.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: db, registry y provider mockeados; sin red.
 * Trazabilidad: openspec/ecosystem/dinelco-checkout-spec.md (callback sin firma: verificar contra la API, idempotente).
 */
import { Test } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PaymentStatus } from '@prisma/client';
import { PaymentGatewayFlowService } from './payment-gateway-flow.service';
import { PaymentDbService } from '@modules/payments-db/services/payment-db.service';
import { PaymentGatewayRegistry } from '@modules/payment-gateway/services/payment-gateway.registry';
import { PaymentGatewayConfig } from '@modules/payment-gateway/services/payment-gateway.config';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { EmailService } from '@modules/email/services/email.service';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';

const REF = '11111111-1111-4111-8111-111111111111';
const user = {
  id: 7,
  referenceId: 'u-ref',
  permissions: [] as string[],
} as never;

const mockFind = jest.fn();
const mockUpdateConditional = jest.fn();
const mockFinalize = jest.fn();
const mockVoided = jest.fn();
const mockFindPending = jest.fn();
const mockProvider = {
  name: 'fake',
  clientConfig: jest.fn(() => ({
    checkoutFormAction: 'https://pg/form',
    checkoutOrigin: 'https://pg',
  })),
  createEmbeddedSession: jest.fn(),
  getSession: jest.fn(),
};
const mockCurrent = jest.fn(() => mockProvider);
const mockByName = jest.fn(() => mockProvider);
const mockNotify = jest.fn().mockResolvedValue(null);
const mockFindUser = jest.fn().mockResolvedValue(null);
const mockFindProUser = jest.fn().mockResolvedValue(21);
const flush = () => new Promise((done) => setImmediate(done));

const payment = (o: Record<string, unknown> = {}) => ({
  id: 5,
  referenceId: REF,
  userId: 7,
  status: PaymentStatus.PENDING,
  currencyCode: 'PYG',
  totalAmount: 105000,
  gatewayProvider: 'fake',
  gatewaySessionId: 'S1',
  metadata: null,
  service: { referenceId: 'svc-1' },
  ...o,
});
const approved = (o: Record<string, unknown> = {}) => ({
  sessionId: 'S1',
  status: 'APPROVED',
  clientReferenceId: REF,
  amount: 105000,
  currency: 'PYG',
  operationNumber: 'OP1',
  authorizationCode: 'A1',
  ...o,
});

describe('PaymentGatewayFlowService', () => {
  let service: PaymentGatewayFlowService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        PaymentGatewayFlowService,
        {
          provide: PaymentDbService,
          useValue: {
            findPaymentByReferenceId: mockFind,
            updatePaymentConditional: mockUpdateConditional,
            finalizeGatewayPayment: mockFinalize,
            markPaymentVoided: mockVoided,
            findPendingGatewayPayments: mockFindPending,
            findProfessionalUserId: mockFindProUser,
          },
        },
        {
          provide: PaymentGatewayRegistry,
          useValue: {
            current: mockCurrent,
            byName: mockByName,
            isName: (n: string) => n === 'fake' || n === 'dinelco',
          },
        },
        {
          provide: PaymentGatewayConfig,
          useValue: {
            targetOrigin: 'https://app',
            callbackBaseUrl: 'https://api/cb',
          },
        },
        { provide: NotificationsService, useValue: { create: mockNotify } },
        { provide: UsersDBService, useValue: { findById: mockFindUser } },
        { provide: EmailService, useValue: { sendEmailByType: jest.fn() } },
      ],
    }).compile();
    service = module.get(PaymentGatewayFlowService);
    mockFinalize.mockResolvedValue(true);
  });
  afterEach(() => jest.clearAllMocks());

  describe('createCheckoutSession', () => {
    it('crea la sesión con monto entero, referencia y callback del provider; guarda sessionId y provider; devuelve token y config', async () => {
      mockFind.mockResolvedValue(
        payment({ gatewaySessionId: null, totalAmount: 105000.4 }),
      );
      mockProvider.createEmbeddedSession.mockResolvedValue({
        sessionId: 'S9',
        integrityToken: 'tok',
        expirationDate: '2026-11-20T21:00:00.000Z',
      });

      const res = await service.createCheckoutSession(REF, user);

      expect(mockProvider.createEmbeddedSession).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 105000,
          currency: 'PYG',
          clientReferenceId: REF,
          targetOrigin: 'https://app',
          callbackUrl: 'https://api/cb/fake',
        }),
      );
      expect(mockUpdateConditional).toHaveBeenCalledWith(
        5,
        [PaymentStatus.PENDING],
        expect.objectContaining({
          gatewayProvider: 'fake',
          gatewaySessionId: 'S9',
        }),
      );
      expect(res).toEqual({
        integrityToken: 'tok',
        sessionId: 'S9',
        expirationDate: '2026-11-20T21:00:00.000Z',
        checkoutFormAction: 'https://pg/form',
        checkoutOrigin: 'https://pg',
      });
    });

    it('pago ajeno -> 403; no PENDING -> 409 PAYMENT_NOT_PENDING; inexistente -> 404; moneda != PYG -> 400', async () => {
      mockFind.mockResolvedValueOnce(payment({ userId: 99 }));
      await expect(service.createCheckoutSession(REF, user)).rejects.toThrow(
        ForbiddenException,
      );
      mockFind.mockResolvedValueOnce(
        payment({ status: PaymentStatus.COMPLETED }),
      );
      await expect(
        service.createCheckoutSession(REF, user),
      ).rejects.toBeInstanceOf(ConflictException);
      mockFind.mockResolvedValueOnce(null);
      await expect(service.createCheckoutSession(REF, user)).rejects.toThrow(
        NotFoundException,
      );
      mockFind.mockResolvedValueOnce(payment({ currencyCode: 'USD' }));
      await expect(
        service.createCheckoutSession(REF, user),
      ).rejects.toMatchObject({
        response: { errorCode: 'PAYMENT_GATEWAY_UNSUPPORTED_CURRENCY' },
      });
      expect(mockProvider.createEmbeddedSession).not.toHaveBeenCalled();
    });
  });

  describe('handleCallback', () => {
    it('APPROVED verificado contra getSession -> finaliza el pago como COMPLETED con el operationNumber', async () => {
      mockFind.mockResolvedValue(payment());
      mockProvider.getSession.mockResolvedValue(approved());

      await service.handleCallback('fake', { clientReferenceId: REF });

      expect(mockProvider.getSession).toHaveBeenCalledWith('S1');
      expect(mockFinalize).toHaveBeenCalledWith(5, {
        kind: 'APPROVED',
        operationNumber: 'OP1',
        authorizationCode: 'A1',
        transactionDate: undefined,
      });
    });

    it('avisa al pagador y al profesional con el referenceId del pago', async () => {
      mockFind.mockResolvedValue(payment({ professionalId: 3 }));
      mockProvider.getSession.mockResolvedValue(approved());

      await service.handleCallback('fake', { clientReferenceId: REF });
      await flush();

      expect(mockFindProUser).toHaveBeenCalledWith(3);
      expect(mockNotify).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.PAYMENT_RECEIVED,
          data: { referenceId: REF },
        }),
        7,
      );
      expect(mockNotify).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.PAYMENT_COLLECTED,
          data: { referenceId: REF },
        }),
        21,
      );
    });

    it('si falla el aviso al pagador, igual avisa al profesional', async () => {
      mockFind.mockResolvedValue(payment({ professionalId: 3 }));
      mockProvider.getSession.mockResolvedValue(approved());
      mockNotify.mockRejectedValueOnce(new Error('sin cola'));

      await service.handleCallback('fake', { clientReferenceId: REF });
      await flush();

      expect(mockNotify).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.PAYMENT_COLLECTED,
        }),
        21,
      );
    });

    it('no confía en el body: aunque diga APPROVED, si la pasarela dice PROCESSING no cambia nada', async () => {
      mockFind.mockResolvedValue(payment());
      mockProvider.getSession.mockResolvedValue(
        approved({ status: 'PROCESSING' }),
      );
      await service.handleCallback('fake', {
        clientReferenceId: REF,
        payment: { status: 'APPROVED' },
      });
      expect(mockFinalize).not.toHaveBeenCalled();
    });

    it('monto o moneda distintos al pago -> NO confirma', async () => {
      mockFind.mockResolvedValue(payment());
      mockProvider.getSession.mockResolvedValueOnce(approved({ amount: 1 }));
      await service.handleCallback('fake', { clientReferenceId: REF });
      mockProvider.getSession.mockResolvedValueOnce(
        approved({ currency: 'USD' }),
      );
      await service.handleCallback('fake', { clientReferenceId: REF });
      mockProvider.getSession.mockResolvedValueOnce(
        approved({ clientReferenceId: 'otra' }),
      );
      await service.handleCallback('fake', { clientReferenceId: REF });
      expect(mockFinalize).not.toHaveBeenCalled();
    });

    it('REJECTED de la última sesión -> FAILED; un REJECTED de una sesión vieja no falla el pago si la nueva sigue en proceso', async () => {
      mockFind.mockResolvedValue(payment());
      mockProvider.getSession.mockResolvedValue(
        approved({ status: 'REJECTED' }),
      );
      await service.handleCallback('fake', { clientReferenceId: REF });
      expect(mockFinalize).toHaveBeenCalledWith(5, {
        kind: 'REJECTED',
        reason: 'GATEWAY_REJECTED',
      });

      mockFinalize.mockClear();
      mockFind.mockResolvedValue(
        payment({
          gatewaySessionId: 'S2',
          metadata: { gatewaySessionIds: ['S1', 'S2'] },
        }),
      );
      mockProvider.getSession.mockImplementation((id: string) =>
        Promise.resolve(
          approved({
            sessionId: id,
            status: id === 'S1' ? 'REJECTED' : 'PROCESSING',
          }),
        ),
      );
      await service.handleCallback('fake', { clientReferenceId: REF });
      expect(mockFinalize).not.toHaveBeenCalled();
    });

    it('un APPROVED en una sesión anterior también cuenta', async () => {
      mockFind.mockResolvedValue(
        payment({
          gatewaySessionId: 'S2',
          metadata: { gatewaySessionIds: ['S1', 'S2'] },
        }),
      );
      mockProvider.getSession.mockImplementation((id: string) =>
        Promise.resolve(
          approved({
            sessionId: id,
            status: id === 'S1' ? 'APPROVED' : 'PROCESSING',
          }),
        ),
      );
      await service.handleCallback('fake', { clientReferenceId: REF });
      expect(mockFinalize).toHaveBeenCalledWith(
        5,
        expect.objectContaining({ kind: 'APPROVED' }),
      );
    });

    it('idempotente: con el pago ya COMPLETED no consulta ni finaliza; si finalize devuelve false no repite efectos', async () => {
      mockFind.mockResolvedValue(payment({ status: PaymentStatus.COMPLETED }));
      mockProvider.getSession.mockResolvedValue(approved());
      await service.handleCallback('fake', { clientReferenceId: REF });
      expect(mockFinalize).not.toHaveBeenCalled();

      mockFind.mockResolvedValue(payment());
      mockFinalize.mockResolvedValue(false);
      await service.handleCallback('fake', { clientReferenceId: REF });
      await new Promise((r) => setImmediate(r));
      expect(mockNotify).not.toHaveBeenCalled();
    });

    it('pago inexistente, de otro provider, provider desconocido o body vacío -> se ignora sin lanzar', async () => {
      mockFind.mockResolvedValueOnce(null);
      await expect(
        service.handleCallback('fake', { clientReferenceId: REF }),
      ).resolves.toBeUndefined();
      mockFind.mockResolvedValueOnce(payment({ gatewayProvider: 'dinelco' }));
      await service.handleCallback('fake', { clientReferenceId: REF });
      await service.handleCallback('nope', { clientReferenceId: REF });
      await service.handleCallback('fake', null);
      await service.handleCallback('fake', { clientReferenceId: 'x' });
      expect(mockProvider.getSession).not.toHaveBeenCalled();
      expect(mockFinalize).not.toHaveBeenCalled();
    });

    it('si la pasarela falla al verificar, el callback no lanza (queda para la conciliación)', async () => {
      mockFind.mockResolvedValue(payment());
      mockProvider.getSession.mockRejectedValue(new Error('down'));
      await expect(
        service.handleCallback('fake', { clientReferenceId: REF }),
      ).resolves.toBeUndefined();
    });
  });

  describe('getStatus y reconcilePending', () => {
    it('devuelve el estado a dueño o staff y 403 al resto', async () => {
      mockFind.mockResolvedValue(
        payment({ status: PaymentStatus.COMPLETED, userId: 99 }),
      );
      await expect(service.getStatus(REF, user)).rejects.toThrow(
        ForbiddenException,
      );
      const staff = {
        id: 1,
        permissions: ['payments.audit:read'],
        referenceId: 's',
      } as never;
      const r = await service.getStatus(REF, staff);
      expect(r.status).toBe(PaymentStatus.COMPLETED);
    });

    it('un PENDING con sesión se verifica contra la pasarela al consultar el estado (con throttle)', async () => {
      mockFind
        .mockResolvedValueOnce(payment())
        .mockResolvedValueOnce(payment({ status: PaymentStatus.COMPLETED }));
      mockProvider.getSession.mockResolvedValue(approved());
      const r = await service.getStatus(REF, user);
      expect(r.status).toBe(PaymentStatus.COMPLETED);
      expect(mockFinalize).toHaveBeenCalledTimes(1);

      mockFind.mockResolvedValue(payment());
      mockProvider.getSession.mockClear();
      await service.getStatus(REF, user); // dentro de la ventana de throttle
      expect(mockProvider.getSession).not.toHaveBeenCalled();
    });

    it('reconcilePending cuenta completados, fallidos, sin cambio y errores', async () => {
      mockFindPending.mockResolvedValue([
        payment({ id: 1 }),
        payment({ id: 2 }),
        payment({ id: 3 }),
        payment({ id: 4 }),
      ]);
      mockProvider.getSession
        .mockResolvedValueOnce(approved())
        .mockResolvedValueOnce(approved({ status: 'REJECTED' }))
        .mockResolvedValueOnce(approved({ status: 'PROCESSING' }))
        .mockRejectedValueOnce(new Error('x'));
      const out = await service.reconcilePending(15, 50);
      expect(out).toEqual({
        checked: 4,
        completed: 1,
        failed: 1,
        unchanged: 1,
        errors: 1,
      });
    });
  });
});
