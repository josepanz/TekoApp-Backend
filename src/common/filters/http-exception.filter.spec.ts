import {
  ArgumentsHost,
  ForbiddenException,
  HttpException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter';

const mockJson = jest.fn();
const mockStatus = jest.fn(() => ({ json: mockJson }));
const mockSetHeader = jest.fn();

function extractJsonBody(): { error: Record<string, unknown> } {
  const call = mockJson.mock.calls[0] as unknown[];
  return call[0] as { error: Record<string, unknown> };
}

function buildHost(): ArgumentsHost {
  const response = { status: mockStatus, setHeader: mockSetHeader };
  const request = { url: '/test' };
  return {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;
}

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;

  beforeEach(() => {
    jest.clearAllMocks();
    filter = new HttpExceptionFilter();
  });

  it('debe responder sin errorCode cuando la excepción no lo define', () => {
    // Arrange
    const exception = new NotFoundException('No encontrado');

    // Act
    filter.catch(exception, buildHost());

    // Assert
    expect(mockStatus).toHaveBeenCalledWith(404);
    const body = extractJsonBody();
    expect(body.error.message).toBe('No encontrado');
    expect(body.error).not.toHaveProperty('errorCode');
  });

  it('debe incluir errorCode cuando la excepción lo define, sin perder el message humano', () => {
    // Arrange
    const exception = new ForbiddenException({
      message: 'Necesitás aceptar el documento legal vigente',
      errorCode: 'CONSENT_REQUIRED',
    });

    // Act
    filter.catch(exception, buildHost());

    // Assert
    expect(mockStatus).toHaveBeenCalledWith(403);
    const body = extractJsonBody();
    expect(body.error.message).toBe(
      'Necesitás aceptar el documento legal vigente',
    );
    expect(body.error.errorCode).toBe('CONSENT_REQUIRED');
  });

  it('debe incluir details cuando la excepción lo define (ej. lista de bloqueantes)', () => {
    // Arrange
    const exception = new ForbiddenException({
      message: 'No se puede eliminar la cuenta',
      errorCode: 'DELETION_BLOCKED',
      details: { blockers: [{ type: 'ACTIVE_SERVICE', count: 1 }] },
    });

    // Act
    filter.catch(exception, buildHost());

    // Assert
    const body = extractJsonBody();
    expect(body.error.details).toEqual({
      blockers: [{ type: 'ACTIVE_SERVICE', count: 1 }],
    });
  });

  it('debe setear el header Retry-After cuando details trae retryAfter numérico (DEF-BE-070)', () => {
    // Arrange
    const exception = new HttpException(
      {
        message: 'Bloqueado',
        errorCode: 'ACCOUNT_TEMPORARILY_LOCKED',
        details: { retryAfter: 300 },
      },
      429,
    );

    // Act
    filter.catch(exception, buildHost());

    // Assert
    expect(mockSetHeader).toHaveBeenCalledWith('Retry-After', '300');
    expect(extractJsonBody().error.retryAfter).toBe(300);
    expect(mockStatus).toHaveBeenCalledWith(429);
  });

  it('no debe setear Retry-After cuando la excepción no lo define', () => {
    // Arrange
    const exception = new NotFoundException('No encontrado');

    // Act
    filter.catch(exception, buildHost());

    // Assert
    expect(mockSetHeader).not.toHaveBeenCalled();
  });

  it('no debe incluir details cuando la excepción no lo define', () => {
    // Arrange
    const exception = new NotFoundException('No encontrado');

    // Act
    filter.catch(exception, buildHost());

    // Assert
    const body = extractJsonBody();
    expect(body.error).not.toHaveProperty('details');
  });

  // DEF-BE-004: `AuthGuard` lanza `new UnauthorizedException()` sin `error` en el body.
  it('debe derivar error del status cuando la excepción no trae `error` (401 sin Internal Server Error)', () => {
    // Arrange
    const exception = new UnauthorizedException();

    // Act
    filter.catch(exception, buildHost());

    // Assert
    expect(mockStatus).toHaveBeenCalledWith(401);
    expect(extractJsonBody().error.error).toBe('Unauthorized');
  });

  it.each(['TOKEN_EXPIRED', 'INVALID_TOKEN'])(
    'expone como errorCode el code %s de los guards de sesión',
    (code) => {
      // Arrange
      const exception = new UnauthorizedException({ message: 'x', code });

      // Act
      filter.catch(exception, buildHost());

      // Assert
      expect(extractJsonBody().error.errorCode).toBe(code);
    },
  );

  it('no expone como errorCode otros code', () => {
    // Arrange
    const exception = new UnauthorizedException({ message: 'x', code: 'OTRO' });

    // Act
    filter.catch(exception, buildHost());

    // Assert
    expect(extractJsonBody().error).not.toHaveProperty('errorCode');
  });
});
