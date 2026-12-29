import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
} from '@nestjs/common';
import { STATUS_CODES } from 'http';
import { Request, Response } from 'express';

import { t } from '@common/i18n/i18n.helper';

const SESSION_ERROR_CODES = new Set<unknown>([
  'TOKEN_EXPIRED',
  'INVALID_TOKEN',
]);

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    let message = t('common.INTERNAL_SERVER_ERROR');
    // DEF-BE-004: el nombre por defecto sale del status real (ej. el 401 de `AuthGuard` viene sin
    // `error` y salía como 'Internal Server Error').
    let error = STATUS_CODES[status] ?? 'Internal Server Error';
    // `errorCode` es un identificador MÁQUINA-legible opcional (ej. `CONSENT_REQUIRED`,
    // `LEGAL_HOLD_ACTIVE`) — a diferencia de `message` (texto humano, cambia con el idioma) y
    // `error` (nombre genérico de la excepción HTTP, ej. "Forbidden"), este campo es estable y
    // pensado para que un cliente (Mobile/Web) rame en un `switch` sin parsear el mensaje.
    // Opcional: la mayoría de las excepciones no lo setean y el campo se omite del JSON.
    let errorCode: string | undefined;
    // `details` es el complemento estructurado de `errorCode`: para casos donde el cliente
    // necesita algo más que un código (ej. I-01, `DELETION_BLOCKED` con la lista de bloqueantes
    // y cuántos casos de cada uno) — un objeto arbitrario, se pasa tal cual, nunca parseado.
    let details: unknown;

    if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const resp = exceptionResponse as Record<string, unknown>;
      if ('message' in resp) {
        const raw = resp['message'];
        message = Array.isArray(raw)
          ? typeof raw[0] === 'string'
            ? raw[0]
            : message
          : typeof raw === 'string'
            ? raw
            : message;
      }
      if ('error' in resp) {
        const raw = resp['error'];
        error = typeof raw === 'string' ? raw : error;
      }
      if ('errorCode' in resp) {
        const raw = resp['errorCode'];
        errorCode = typeof raw === 'string' ? raw : undefined;
      } else if (SESSION_ERROR_CODES.has(resp['code'])) {
        // Los guards de sesión informan el motivo en `code`: el cliente lo necesita para decidir
        // entre refrescar o cerrar la sesión.
        errorCode = resp['code'] as string;
      }
      if ('details' in resp) {
        details = resp['details'];
      }
    }

    // DEF-BE-070: `details.retryAfter` (segundos) => header estándar Retry-After y, además,
    // `error.retryAfter` (misma convención del 429 del rate limit, que Web ya consume).
    let retryAfter: number | undefined;
    if (
      typeof details === 'object' &&
      details !== null &&
      'retryAfter' in details &&
      typeof details.retryAfter === 'number'
    ) {
      retryAfter = details.retryAfter;
      response.setHeader('Retry-After', String(retryAfter));
    }

    const errorResponse = {
      success: false,
      error: {
        code: status,
        message,
        error,
        ...(errorCode ? { errorCode } : {}),
        ...(details !== undefined ? { details } : {}),
        ...(retryAfter !== undefined ? { retryAfter } : {}),
        timestamp: new Date().toISOString(),
        path: request.url,
      },
    };

    response.status(status).json(errorResponse);
  }
}
