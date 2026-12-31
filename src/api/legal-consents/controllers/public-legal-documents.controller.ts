import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ApiClientAuth } from '@api/auth/docs/client-auth.docs';
import { AllowPublicClient } from '@modules/auth/client/allow-public-client.decorator';
import { CLIENT_SCOPES } from '@modules/auth/client/client-auth.constants';
import { ClientAuthGuard } from '@modules/auth/client/client-auth.guard';
import { RequireClientScope } from '@modules/auth/client/require-client-scope.decorator';
import { LegalConsentsService } from '../services/legal-consents.service';
import { GetCurrentLegalDocumentQueryDTO } from '../dtos/request';
import { PublicLegalDocumentResponseDTO } from '../dtos/response';
import { ApiGetCurrentLegalDocument } from '../docs/legal-consents.docs';

/** Lectura previa a la sesión: se identifica la aplicación que llama, no un usuario. */
@ApiTags('Consentimiento legal')
@Controller('legal/documents')
export class PublicLegalDocumentsController {
  constructor(private readonly legalConsentsService: LegalConsentsService) {}

  @Get('current')
  @ApiClientAuth()
  @RequireClientScope(CLIENT_SCOPES.AUTH_PUBLIC)
  @AllowPublicClient()
  @UseGuards(ClientAuthGuard)
  @ApiGetCurrentLegalDocument()
  async getCurrent(
    @Query() query: GetCurrentLegalDocumentQueryDTO,
  ): Promise<PublicLegalDocumentResponseDTO> {
    return this.legalConsentsService.findCurrentDocument(
      query.type,
      query.country,
    );
  }
}
