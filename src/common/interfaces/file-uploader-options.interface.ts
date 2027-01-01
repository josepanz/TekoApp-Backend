import { UploadContext } from '../uploads/upload-limits';
import { MulterField } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

export interface FileUploaderOptions {
  fields: MulterField[];
  allowedTypes?: string[];
  context?: UploadContext;
  required?: boolean; // Nueva opción
}
