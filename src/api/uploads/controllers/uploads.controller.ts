import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { LimitedFileInterceptor } from '@common/uploads/limited-upload.interceptor';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { User } from '@common/decorators/user.decorator';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import {
  FileUploader,
  UploadedFilesValidated,
} from '@common/decorators/file-uploader.decorator';
import { UploadsService } from '../services/uploads.service';
import { UploadsAccessService } from '../services/uploads-access.service';
import { FileInfoResponseDTO } from '../dtos/response';
import {
  UploadFileParamDTO,
  UploadMerchantDocsRequestDTO,
} from '../dtos/request';
import {
  MERCHANT_DOC_ALLOWED_MIME_TYPES,
  MERCHANT_DOC_FIELDS,
} from '../const/uploads.const';
import {
  DeleteFileDocs,
  GetPresignedUrlDocs,
  UploadAvatarDocs,
  UploadDocumentDocs,
  UploadImageDocs,
  UploadMerchantDocsDocs,
} from '../docs/uploads.docs';

import { t } from '@common/i18n/i18n.helper';

/** Largo máximo de una clave de objeto en la query. */
const MAX_KEY_LENGTH = 512;
@ApiTags('Uploads')
@ApiBearerAuth()
@Controller('uploads')
@UseGuards(JwtAuthGuard)
export class UploadsController {
  constructor(
    private readonly uploadsService: UploadsService,
    private readonly uploadsAccessService: UploadsAccessService,
  ) {}

  @Post('image')
  @UseInterceptors(LimitedFileInterceptor('image'))
  @UploadImageDocs()
  async uploadImage(
    @UploadedFile() file: Express.Multer.File,
  ): Promise<FileInfoResponseDTO> {
    if (!file) throw new BadRequestException(t('uploads.NO_FILE_UPLOADED'));
    return this.uploadsService.uploadImage(file);
  }

  @Post('document')
  @UseInterceptors(LimitedFileInterceptor('document'))
  @UploadDocumentDocs()
  async uploadDocument(
    @UploadedFile() file: Express.Multer.File,
  ): Promise<FileInfoResponseDTO> {
    if (!file) throw new BadRequestException(t('uploads.NO_FILE_UPLOADED'));
    return this.uploadsService.uploadDocument(file);
  }

  @Post('avatar')
  @UseInterceptors(LimitedFileInterceptor('avatar'))
  @UploadAvatarDocs()
  async uploadAvatar(
    @UploadedFile() file: Express.Multer.File,
    @User() user: IUserDataOnJwt,
  ): Promise<FileInfoResponseDTO> {
    if (!file) throw new BadRequestException(t('uploads.NO_FILE_UPLOADED'));
    return this.uploadsService.uploadAvatar(file, user.referenceId);
  }

  @Post('merchant-docs')
  @FileUploader({
    fields: MERCHANT_DOC_FIELDS,
    allowedTypes: MERCHANT_DOC_ALLOWED_MIME_TYPES,
    context: 'identityDocument',
  })
  @UploadMerchantDocsDocs()
  async uploadMerchantDocs(
    @Body() body: UploadMerchantDocsRequestDTO,
    @UploadedFilesValidated() files: Record<string, Express.Multer.File[]>,
    @User() user: IUserDataOnJwt,
  ): Promise<void> {
    return this.uploadsService.uploadMerchantDocs({
      files,
      userId: user.id,
      referenceId: user.referenceId,
      documentType: body.documentType ? Number(body.documentType) : null,
      documentNumber: body.documentNumber,
    });
  }

  @Get('presigned-url')
  @GetPresignedUrlDocs()
  @ApiQuery({
    name: 'key',
    required: true,
    description: 'Clave S3 del archivo',
  })
  async getPresignedUrl(
    @Query('key') key: string,
    @User() user: IUserDataOnJwt,
  ): Promise<{ url: string }> {
    // `?key=a&key=b` llega como arreglo: solo se acepta una clave de texto acotada.
    if (typeof key !== 'string' || !key || key.length > MAX_KEY_LENGTH) {
      throw new BadRequestException(t('uploads.KEY_PARAM_REQUIRED'));
    }
    await this.uploadsAccessService.assertCanRead(key, user);
    const url = await this.uploadsService.getPresignedUrl(key);
    return { url };
  }

  @Get('info/:filename')
  async getFileInfo(
    @Param() param: UploadFileParamDTO,
    @User() user: IUserDataOnJwt,
  ): Promise<{ url: string; key: string }> {
    await this.uploadsAccessService.assertCanRead(param.filename, user);
    const url = await this.uploadsService.getPresignedUrl(param.filename);
    return { key: param.filename, url };
  }

  @Delete(':filename')
  @DeleteFileDocs()
  async deleteFile(
    @Param() param: UploadFileParamDTO,
    @User() user: IUserDataOnJwt,
  ): Promise<{ message: string }> {
    await this.uploadsAccessService.assertCanDelete(param.filename, user);
    await this.uploadsService.deleteFile(param.filename);
    return { message: t('uploads.FILE_DELETED') };
  }
}
