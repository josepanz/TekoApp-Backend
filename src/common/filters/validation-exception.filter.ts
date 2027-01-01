import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  BadRequestException,
} from '@nestjs/common';
import { STATUS_CODES } from 'http';
import { Request, Response } from 'express';

import { t } from '@common/i18n/i18n.helper';

@Catch(BadRequestException)
export class ValidationExceptionFilter implements ExceptionFilter {
  catch(exception: BadRequestException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    let message = t('validation.VALIDATION_ERROR');
    let errors = [];
    // DEF-BE-048: este filtro (el último registrado, el primero que corre para un 400) construía
    // el envelope sin `errorCode`/`details`, así que los 400 de negocio con código máquina
    // (PAYMENT_METHOD_EXPIRED, DELETION_BLOCKED, ...) llegaban sin él y el cliente (Mobile) no
    // podía distinguirlos de un 400 genérico. Se propagan igual que en `HttpExceptionFilter`.
    let errorCode: string | undefined;
    let details: unknown;

    if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      if ('message' in exceptionResponse) {
        if (Array.isArray(exceptionResponse.message)) {
          errors = exceptionResponse.message;
          message = t('validation.MULTIPLE_VALIDATION_ERRORS');
        } else {
          message = exceptionResponse.message as string;
        }
      }
      if (
        'errorCode' in exceptionResponse &&
        typeof exceptionResponse.errorCode === 'string'
      ) {
        errorCode = exceptionResponse.errorCode;
      }
      if ('details' in exceptionResponse) {
        details = exceptionResponse.details;
      }
    }

    const errorResponse = {
      success: false,
      error: {
        code: status,
        message,
        error: STATUS_CODES[status] ?? 'Bad Request',
        errors,
        ...(errorCode ? { errorCode } : {}),
        ...(details !== undefined ? { details } : {}),
        timestamp: new Date().toISOString(),
        path: request.url,
      },
    };

    response.status(status).json(errorResponse);
  }
}
