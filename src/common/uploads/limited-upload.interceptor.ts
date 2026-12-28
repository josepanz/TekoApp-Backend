import {
  CallHandler,
  ExecutionContext,
  Injectable,
  mixin,
  NestInterceptor,
  Type,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import {
  FileFieldsInterceptor,
  FileInterceptor,
} from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Observable } from 'rxjs';
import { getUploadLimitBytes, UploadContext } from './upload-limits';

/** Difiere la creación del interceptor de multer hasta la primera request. */
function lazyInterceptor(
  create: () => Type<NestInterceptor>,
): Type<NestInterceptor> {
  @Injectable()
  class LimitedUploadMixin implements NestInterceptor {
    private delegate?: NestInterceptor;

    intercept(
      ctx: ExecutionContext,
      next: CallHandler,
    ): Observable<unknown> | Promise<Observable<unknown>> {
      this.delegate ??= new (create())();
      return this.delegate.intercept(ctx, next);
    }
  }

  return mixin(LimitedUploadMixin);
}

/** `FileInterceptor` con el tope del contexto; corta la carga con 413 sin leer el resto. */
export function LimitedFileInterceptor(
  context: UploadContext,
  field = 'file',
): Type<NestInterceptor> {
  return lazyInterceptor(() =>
    FileInterceptor(field, {
      storage: memoryStorage(),
      limits: { fileSize: getUploadLimitBytes(context), files: 1 },
    }),
  );
}

/** Variante de varios campos con filtro de tipos. */
export function LimitedFieldsInterceptor(
  fields: { name: string; maxCount?: number }[],
  context: UploadContext,
  allowedTypes: string[],
): Type<NestInterceptor> {
  return lazyInterceptor(() =>
    FileFieldsInterceptor(fields, {
      storage: memoryStorage(),
      limits: { fileSize: getUploadLimitBytes(context) },
      fileFilter: (_req, file, callback) => {
        if (!allowedTypes.includes(file.mimetype)) {
          return callback(
            new UnsupportedMediaTypeException(
              `Tipo ${file.mimetype} no permitido`,
            ),
            false,
          );
        }
        callback(null, true);
      },
    }),
  );
}
