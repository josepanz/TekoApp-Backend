/**
 * Suite: redacción centralizada de datos sensibles en logs (OBS-W4-04)
 * Casos: CP-BE-SEC-LOG-001 (ver test/qa/casos/CP-SEC.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: ninguna (funciones puras)
 * Trazabilidad: OBS-W4-04 (logs que incluían tokens)
 */
import {
  maskEmail,
  redactMfaBody,
  REDACTED,
  isSensitiveKey,
  redactHeaders,
  redactSensitive,
  redactString,
  redactUrl,
} from './log-redaction.helper';

const FAKE_JWT =
  'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ0ZXN0In0.c2lnbmF0dXJlLWZhbHNhLWRlLXRlc3Q';

describe('log-redaction.helper', () => {
  describe('redactSensitive', () => {
    it('debe tapar contraseñas, access/refresh tokens y tokens de reset en cualquier nivel', () => {
      // Arrange
      const payload = {
        email: 'a@b.com',
        password: 'Secreta123',
        data: {
          accessToken: 'abc',
          refresh_token: 'def',
          resetToken: 'ghi',
          nested: [{ newPassword: 'x' }],
        },
      };

      // Act
      const result = redactSensitive(payload) as typeof payload;

      // Assert
      expect(result.email).toBe(REDACTED); // S0-B03: el email también es dato personal
      expect(result.password).toBe(REDACTED);
      expect(result.data.accessToken).toBe(REDACTED);
      expect(result.data.refresh_token).toBe(REDACTED);
      expect(result.data.resetToken).toBe(REDACTED);
      expect(result.data.nested[0].newPassword).toBe(REDACTED);
    });

    it('no debe mutar el objeto original', () => {
      // Arrange
      const payload = { token: 'abc' };

      // Act
      redactSensitive(payload);

      // Assert
      expect(payload.token).toBe('abc');
    });

    it('debe tapar un JWT o un Bearer aunque viaje en un campo con otro nombre', () => {
      // Arrange
      const payload = {
        note: `usa ${FAKE_JWT}`,
        header: 'Bearer abcdef123456',
      };

      // Act
      const result = redactSensitive(payload) as typeof payload;

      // Assert
      expect(result.note).not.toContain('eyJ');
      expect(result.header).toBe(`Bearer ${REDACTED}`);
    });

    it('no debe tapar campos inofensivos que contienen la palabra code como errorCode', () => {
      // Arrange
      const payload = {
        errorCode: 'CONSENT_REQUIRED',
        countryCode: 'PY',
        code: 'VERANO10',
      };

      // Act
      const result = redactSensitive(payload);

      // Assert
      expect(result).toEqual(payload);
    });
  });

  describe('isSensitiveKey', () => {
    it.each(['Authorization', 'set-cookie', 'x_api_key', 'otp', 'cvv'])(
      'debe considerar sensible la clave %s',
      (key) => {
        expect(isSensitiveKey(key)).toBe(true);
      },
    );
  });

  describe('redactUrl', () => {
    it('debe tapar los parámetros sensibles de la query string y conservar el resto', () => {
      // Arrange
      const url = '/api/v1/auth/verify?token=abc123&lang=es&otp=999999#fin';

      // Act
      const result = redactUrl(url);

      // Assert
      expect(result).toBe(
        `/api/v1/auth/verify?token=${REDACTED}&lang=es&otp=${REDACTED}#fin`,
      );
    });

    it('debe devolver la URL intacta si no hay nada sensible', () => {
      // Arrange
      const url = '/api/v1/services?page=1&pageSize=10';

      // Act & Assert
      expect(redactUrl(url)).toBe(url);
      expect(redactUrl(undefined)).toBeUndefined();
    });

    it('debe tapar un JWT embebido en la ruta', () => {
      // Act
      const result = redactUrl(`/api/v1/x/${FAKE_JWT}`);

      // Assert
      expect(result).toBe(`/api/v1/x/${REDACTED}`);
    });
  });

  describe('datos personales', () => {
    it.each([
      'documentNumber',
      'document_number',
      'cedula',
      'ruc',
      'phoneNumber',
      'recipientPhone',
      'address',
      'birthDate',
    ])('debe tapar %s', (key) => {
      expect(redactSensitive({ [key]: '1234567' })).toEqual({
        [key]: REDACTED,
      });
    });

    it.each(['documentType', 'documentTypeId', 'city', 'code'])(
      'debe dejar %s',
      (key) => {
        expect(redactSensitive({ [key]: 'x' })).toEqual({ [key]: 'x' });
      },
    );

    // S0-B03: login, alta, PUT /auth/me y locations/update
    it.each([
      'email',
      'walletEmail',
      'firstName',
      'lastName',
      'fullName',
      'userName',
      'cardholderName',
      'latitude',
      'longitude',
      'lat',
      'lng',
      'ip',
      'ipAddress',
    ])('debe tapar %s', (key) => {
      expect(redactSensitive({ [key]: 'dato' })).toEqual({ [key]: REDACTED });
    });

    it.each(['name', 'categoryId', 'status', 'description', 'zip'])(
      'no confunde %s con un dato personal',
      (key) => {
        expect(isSensitiveKey(key)).toBe(false);
      },
    );

    it('tapa el email y la ubicación en la query string', () => {
      expect(redactUrl('/api/v1/x?email=a@b.com&lat=-25.3&page=2')).toBe(
        `/api/v1/x?email=${REDACTED}&lat=${REDACTED}&page=2`,
      );
    });
  });

  describe('correos en texto libre (S0-B04)', () => {
    it('maskEmail deja la inicial y el dominio', () => {
      expect(maskEmail('juan.perez@example.com')).toBe('j***@example.com');
      expect(maskEmail(undefined)).toBe('-');
      expect(maskEmail('sin-arroba')).toBe(REDACTED);
    });

    it('redactString enmascara cualquier correo embebido', () => {
      expect(redactString('falló el envío a maria@correo.com.py hoy')).toBe(
        'falló el envío a m***@correo.com.py hoy',
      );
    });
  });

  describe('redactHeaders y redactString', () => {
    it('debe tapar Authorization y Cookie y dejar el user-agent', () => {
      // Act
      const result = redactHeaders({
        authorization: 'Bearer abcdefgh12345',
        cookie: 'refreshToken=zzz',
        'user-agent': 'jest',
      });

      // Assert
      expect(result).toEqual({
        authorization: REDACTED,
        cookie: REDACTED,
        'user-agent': 'jest',
      });
    });

    it('debe tapar un Basic con credenciales en un mensaje de error', () => {
      // Act
      const result = redactString('fallo con Basic dXNlcjpwYXNzd29yZA==');

      // Assert
      expect(result).toBe(`fallo con Basic ${REDACTED}`);
    });
  });
});

describe('redacción de las rutas de MFA', () => {
  afterEach(() => jest.clearAllMocks());

  it.each([
    '/tekoapp-backend/api/v1/auth/login/mfa',
    '/tekoapp-backend/api/v1/auth/mfa/enroll/confirm',
    '/v1/auth/mfa/disable',
  ])('debe tapar el código TOTP en %s', (url) => {
    const body = redactMfaBody(url, { code: '123456', rememberMe: true });

    expect(body).toEqual({ code: REDACTED, rememberMe: true });
  });

  it('no debe tocar el campo code de otras rutas', () => {
    const body = { code: 'PROMO10' };

    expect(redactMfaBody('/v1/promotions', body)).toBe(body);
    expect(redactMfaBody(undefined, body)).toBe(body);
    expect(redactMfaBody('/v1/auth/mfa', undefined)).toBeUndefined();
  });

  it('debe tapar el secreto, la URI otpauth, los códigos de recuperación y el mfaToken', () => {
    const redacted = redactSensitive({
      secret: 'ABC',
      otpauthUri: 'otpauth://totp/x?secret=ABC',
      recoveryCode: 'a-b',
      recoveryCodes: ['a-b'],
      mfaToken: 't',
    }) as Record<string, unknown>;

    expect(new Set(Object.values(redacted))).toEqual(new Set([REDACTED]));
  });
});
