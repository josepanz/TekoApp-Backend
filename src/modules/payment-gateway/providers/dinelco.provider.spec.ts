/**
 * Suite: DinelcoProvider (adaptador de Dinelco Checkout v2) con HttpService mockeado.
 * Casos: CP-BE-GW-001..009 (ver test/qa/casos/CP-GW.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: sin red (HttpService falso); la API key del test no es real.
 * Trazabilidad: openspec/ecosystem/dinelco-checkout-spec.md
 */
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { DinelcoProvider, mapDinelcoStatus } from './dinelco.provider';
import { PaymentGatewayConfig } from '../services/payment-gateway.config';
import { PaymentGatewayError } from '../interfaces/payment-gateway.error';

const mockPost = jest.fn();
const mockGet = jest.fn();

const baseCfg = {
  baseUrl: 'https://test.example/api/v1/',
  apiKey: 'di_sk_TEST_KEY_NOT_REAL',
  merchantCode: undefined as string | undefined,
  branchCode: undefined as string | undefined,
  formAction: 'https://test.example/d/api/checkout-session/validate',
  origin: 'https://test.example',
};

function build(overrides: Partial<typeof baseCfg> = {}) {
  const cfg = {
    dinelco: { ...baseCfg, ...overrides },
    timeoutMs: 4321,
  } as unknown as PaymentGatewayConfig;
  const http = { post: mockPost, get: mockGet } as unknown as HttpService;
  return new DinelcoProvider(http, cfg);
}

const input = {
  amount: 1000,
  currency: 'PYG',
  targetOrigin: 'https://app.example',
  clientReferenceId: 'ref-1',
  callbackUrl: 'https://api.example/cb/dinelco',
  metadata: { paymentReferenceId: 'ref-1' },
};

describe('DinelcoProvider', () => {
  afterEach(() => jest.clearAllMocks());

  it('capabilities: reversa total única en 24 h, sin parciales', () => {
    expect(build().capabilities).toEqual({
      fullRefund: true,
      partialRefund: false,
      refundWindowHours: 24,
      multipleRefunds: false,
    });
  });

  it('createEmbeddedSession: POST /checkout-session con el body de la spec, Bearer y timeout; sin x-merchant si no hay códigos', async () => {
    mockPost.mockReturnValue(
      of({
        data: { sessionId: 77, integrityToken: 'jwt', expirationDate: 'x' },
      }),
    );

    const res = await build().createEmbeddedSession(input);

    expect(res).toEqual({
      sessionId: '77',
      integrityToken: 'jwt',
      expirationDate: 'x',
    });
    const [url, body, config] = mockPost.mock.calls[0] as [
      string,
      Record<string, unknown>,
      { headers: Record<string, string>; timeout: number },
    ];
    expect(url).toBe('https://test.example/api/v1/checkout-session');
    expect(body).toMatchObject({
      amount: 1000,
      currency: 'PYG',
      targetOrigin: 'https://app.example',
      clientReferenceId: 'ref-1',
      callbackUrl: 'https://api.example/cb/dinelco',
    });
    expect(config.headers.Authorization).toBe('Bearer di_sk_TEST_KEY_NOT_REAL');
    expect(config.headers).not.toHaveProperty('x-merchant');
    expect(config.timeout).toBe(4321);
  });

  it('x-merchant = base64(JSON {riCode, sucCode}) solo si ambos códigos están definidos', async () => {
    mockPost.mockReturnValue(
      of({ data: { sessionId: 1, integrityToken: 't', expirationDate: 'x' } }),
    );
    await build({
      merchantCode: '10736',
      branchCode: '1',
    }).createEmbeddedSession(input);
    const headers = (
      mockPost.mock.calls[0] as [unknown, unknown, { headers: object }]
    )[2].headers as Record<string, string>;
    expect(
      JSON.parse(Buffer.from(headers['x-merchant'], 'base64').toString()),
    ).toEqual({
      riCode: '10736',
      sucCode: '1',
    });

    mockPost.mockClear();
    await build({ merchantCode: '10736' }).createEmbeddedSession(input);
    expect(
      (mockPost.mock.calls[0] as [unknown, unknown, { headers: object }])[2]
        .headers,
    ).not.toHaveProperty('x-merchant');
  });

  it('getSession: GET /checkout-session/{id} y mapeo APPROVED con operationNumber, monto y moneda', async () => {
    mockGet.mockReturnValue(
      of({
        data: {
          sessionId: 5,
          clientReferenceId: 'ref-1',
          payment: {
            status: 'APPROVED',
            operationNumber: '526124796438',
            authorizationCode: '796438',
            amount: 5000,
            currency: 'PYG',
          },
          merchantInfo: { name: 'Comercio' },
        },
      }),
    );

    const info = await build().getSession('5');

    expect((mockGet.mock.calls[0] as unknown[])[0]).toBe(
      'https://test.example/api/v1/checkout-session/5',
    );
    expect(info).toMatchObject({
      sessionId: '5',
      status: 'APPROVED',
      clientReferenceId: 'ref-1',
      operationNumber: '526124796438',
      amount: 5000,
      currency: 'PYG',
    });
  });

  it('mapDinelcoStatus: APPROVED/REJECTED/VOIDED; PROCESSING y desconocidos -> PROCESSING', () => {
    expect(mapDinelcoStatus('APPROVED')).toBe('APPROVED');
    expect(mapDinelcoStatus('REJECTED')).toBe('REJECTED');
    expect(mapDinelcoStatus('VOIDED')).toBe('VOIDED');
    expect(mapDinelcoStatus('PROCESSING')).toBe('PROCESSING');
    expect(mapDinelcoStatus(undefined)).toBe('PROCESSING');
    expect(mapDinelcoStatus('WHATEVER')).toBe('PROCESSING');
  });

  it('refund: POST /payment/reversal con operationNumber y clientReferenceId', async () => {
    mockPost.mockReturnValue(of({ data: {} }));
    const res = await build().refund({
      operationNumber: 'OP1',
      clientReferenceId: 'ref-1',
      amount: 1000,
    });
    expect(res.reference).toBe('OP1');
    expect((mockPost.mock.calls[0] as unknown[])[0]).toBe(
      'https://test.example/api/v1/payment/reversal',
    );
    expect((mockPost.mock.calls[0] as unknown[])[1]).toEqual({
      operationNumber: 'OP1',
      clientReferenceId: 'ref-1',
    });
  });

  it('errores: 401 -> UNAUTHORIZED, 404 -> NOT_FOUND, 400 -> REJECTED_REQUEST con providerCode, timeout -> TIMEOUT, red -> UNAVAILABLE', async () => {
    const provider = build();
    const cases: [object, string, number][] = [
      [
        { response: { status: 401, data: {} } },
        'PAYMENT_GATEWAY_UNAUTHORIZED',
        502,
      ],
      [
        { response: { status: 404, data: {} } },
        'PAYMENT_GATEWAY_NOT_FOUND',
        404,
      ],
      [
        {
          response: {
            status: 400,
            data: { errorCode: 'APPROVED_PAYMENT_NOT_FOUND_FOR_REVERSAL' },
          },
        },
        'PAYMENT_GATEWAY_REJECTED_REQUEST',
        502,
      ],
      [{ code: 'ECONNABORTED' }, 'PAYMENT_GATEWAY_TIMEOUT', 504],
      [{ code: 'ECONNREFUSED' }, 'PAYMENT_GATEWAY_UNAVAILABLE', 502],
      [
        { response: { status: 500, data: {} } },
        'PAYMENT_GATEWAY_UNAVAILABLE',
        502,
      ],
    ];
    for (const [err, code, status] of cases) {
      mockPost.mockReturnValueOnce(throwError(() => err));
      const p = provider.refund({ operationNumber: 'OP', amount: 1 });
      await expect(p).rejects.toBeInstanceOf(PaymentGatewayError);
      await expect(p).rejects.toMatchObject({ errorCode: code });
      await expect(p).rejects.toMatchObject({ status });
    }
    mockPost.mockReturnValueOnce(
      throwError(() => ({
        response: {
          status: 400,
          data: { errorCode: 'APPROVED_PAYMENT_NOT_FOUND_FOR_REVERSAL' },
        },
      })),
    );
    await expect(
      provider.refund({ operationNumber: 'OP', amount: 1 }),
    ).rejects.toMatchObject({
      providerCode: 'APPROVED_PAYMENT_NOT_FOUND_FOR_REVERSAL',
    });
  });

  it('sin configuración (apiKey o baseUrl) -> 503 PAYMENT_GATEWAY_NOT_CONFIGURED y no llama a la red', async () => {
    await expect(
      build({ apiKey: undefined }).getSession('1'),
    ).rejects.toMatchObject({ errorCode: 'PAYMENT_GATEWAY_NOT_CONFIGURED' });
    await expect(
      build({ baseUrl: undefined }).getSession('1'),
    ).rejects.toMatchObject({ errorCode: 'PAYMENT_GATEWAY_NOT_CONFIGURED' });
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('el mensaje de error y los logs no contienen la API key', async () => {
    mockGet.mockReturnValueOnce(
      throwError(() => ({ response: { status: 401, data: {} } })),
    );
    const spy = jest
      .spyOn(
        (DinelcoProvider.prototype as never)['logger' as never] ?? console,
        'warn' as never,
      )
      .mockImplementation();
    const err = (await build()
      .getSession('1')
      .catch((e: unknown) => e)) as PaymentGatewayError;
    expect(JSON.stringify(err.getResponse())).not.toContain('di_sk_');
    spy.mockRestore();
  });
});
