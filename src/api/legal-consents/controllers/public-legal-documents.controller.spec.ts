/**
 * Suite: lectura pública de documentos legales
 * Casos: CP-BE-CMP-034, CP-BE-CMP-035
 * Tipo: unitaria · Prioridad: P2
 * Precondiciones: ninguna (mocks)
 * Trazabilidad: openspec/specs/data-and-media-consent.md, página /privacidad de la Web
 */
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Reflector } from '@nestjs/core';
import { LegalDocumentType } from '@prisma/client';
import { ALLOW_PUBLIC_CLIENT_KEY } from '@modules/auth/client/allow-public-client.decorator';
import { CLIENT_SCOPES } from '@modules/auth/client/client-auth.constants';
import { ClientAuthGuard } from '@modules/auth/client/client-auth.guard';
import { CLIENT_SCOPE_KEY } from '@modules/auth/client/require-client-scope.decorator';
import { GetCurrentLegalDocumentQueryDTO } from '../dtos/request';
import { LegalConsentsService } from '../services/legal-consents.service';
import { PublicLegalDocumentsController } from './public-legal-documents.controller';

describe('PublicLegalDocumentsController', () => {
  const findCurrentDocument = jest.fn();
  const controller = new PublicLegalDocumentsController({
    findCurrentDocument,
  } as unknown as LegalConsentsService);
  const handler = Object.getOwnPropertyDescriptor(
    PublicLegalDocumentsController.prototype,
    'getCurrent',
  )?.value as () => void;

  afterEach(() => jest.clearAllMocks());

  it('delega tipo y país en el servicio', async () => {
    await controller.getCurrent({
      type: LegalDocumentType.PRIVACY_POLICY,
      country: 'PY',
    });

    expect(findCurrentDocument).toHaveBeenCalledWith(
      LegalDocumentType.PRIVACY_POLICY,
      'PY',
    );
  });

  it('se protege como las demás rutas previas a la sesión', () => {
    const reflector = new Reflector();

    expect(reflector.get(CLIENT_SCOPE_KEY, handler)).toBe(
      CLIENT_SCOPES.AUTH_PUBLIC,
    );
    expect(reflector.get(ALLOW_PUBLIC_CLIENT_KEY, handler)).toBe(true);
    expect(reflector.get('__guards__', handler)).toEqual([ClientAuthGuard]);
  });

  it.each([
    [{ type: 'PRIVACY_POLICY' }, []],
    [{ type: 'TERMS_OF_SERVICE', country: 'py' }, []],
    [{ type: 'DATA_PROCESSING_CONSENT' }, ['type']],
    [{}, ['type']],
    [{ type: 'PRIVACY_POLICY', country: 'PRY' }, ['country']],
  ])('valida el query %j', async (query, invalid) => {
    const errors = await validate(
      plainToInstance(GetCurrentLegalDocumentQueryDTO, query),
    );

    expect(errors.map((error) => error.property)).toEqual(invalid);
  });
});
