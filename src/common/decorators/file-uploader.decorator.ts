import {
  applyDecorators,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { FileUploaderOptions } from '../interfaces/file-uploader-options.interface';
import { ParseFilesPipe } from '../pipes/parse-files.pipe';
import { LimitedFieldsInterceptor } from '../uploads/limited-upload.interceptor';

export function FileUploader(options: FileUploaderOptions) {
  const {
    fields,
    allowedTypes = ['image/jpeg', 'image/png', 'application/pdf', 'image/webp'],
    context = 'identityDocument',
    required = true,
  } = options;

  // 1. Configuración de Multer (tope según el contexto, leído en la primera request)
  const interceptor = LimitedFieldsInterceptor(fields, context, allowedTypes);

  const decorators: Array<
    ClassDecorator | MethodDecorator | PropertyDecorator
  > = [UseInterceptors(interceptor), ApiConsumes('multipart/form-data')];

  // 2. Documentación Dinámica en Swagger
  if (required) {
    const properties: Record<string, SchemaObject> = {};
    const requiredFields: string[] = [];

    fields.forEach((field) => {
      properties[field.name] = {
        type: 'string',
        format: 'binary',
        description: `Archivo: ${field.name} (Max: ${field.maxCount ?? 1})`,
      };
      requiredFields.push(field.name);
    });

    decorators.push(
      ApiBody({
        required: true,
        schema: {
          type: 'object',
          properties,
          required: requiredFields,
        },
      }),
    );
  }

  return applyDecorators(...decorators);
}

/**
 * Decorador de parámetro que integra el Pipe de validación
 */
export function UploadedFilesValidated(
  required = true,
  requiredFields?: string[],
) {
  return required
    ? UploadedFiles(new ParseFilesPipe({ requiredFields }))
    : UploadedFiles();
}
