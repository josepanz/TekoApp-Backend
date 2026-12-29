/**
 * Suite: booleanos en query string (CP-BE-CFG-011, ver test/qa/casos/CP-CFG.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: mismas opciones de `ValidationPipe` que la aplicación.
 */
import { ArgumentMetadata, Type, ValidationPipe } from '@nestjs/common';
import { GetContentConsentGrantsAuditQueryDTO } from '@api/legal-consents/dtos/request/get-content-consent-grants-audit.query.dto';
import { GetLegalDocumentVersionsQueryDTO } from '@api/legal-consents/dtos/request/get-legal-document-versions.query.dto';
import { GetMaterialCatalogListQueryDTO } from '@api/material-catalog/dtos/request/get-material-catalog-list.query.dto';
import { GetProfessionalsListQueryDTO } from '@api/professionals/dtos/request/get-professionals-list.query.dto';
import { GetUserRoleListQueryDTO } from '@api/roles-permission/dtos/request/assign-roles-to-user.request.dto';
import { GetPermissionListQueryDTO } from '@api/roles-permission/dtos/request/get-permission.request';
import { GetRoleListQueryDTO } from '@api/roles-permission/dtos/request/get-role.request';
import { ValidationConfig } from '@core/config/validation.config';

const pipe = new ValidationPipe(ValidationConfig.getValidationOptions());

const parse = async (
  metatype: Type<object>,
  query: Record<string, string>,
): Promise<Record<string, unknown>> => {
  const metadata: ArgumentMetadata = { type: 'query', metatype };
  return (await pipe.transform(query, metadata)) as Record<string, unknown>;
};

describe.each<[Type<object>, string]>([
  [GetContentConsentGrantsAuditQueryDTO, 'revoked'],
  [GetLegalDocumentVersionsQueryDTO, 'isActive'],
  [GetMaterialCatalogListQueryDTO, 'isActive'],
  [GetProfessionalsListQueryDTO, 'isAvailable'],
  [GetUserRoleListQueryDTO, 'isActive'],
  [GetPermissionListQueryDTO, 'isActive'],
  [GetRoleListQueryDTO, 'isActive'],
])('%p.%s', (dto, field) => {
  it.each<[string, boolean]>([
    ['true', true],
    ['1', true],
    ['false', false],
    ['0', false],
  ])('interpreta %j como %s', async (raw, expected) => {
    const result = await parse(dto, { [field]: raw });

    expect(result[field]).toBe(expected);
  });

  it.each(['si', '', 'TRUE '])('rechaza %j', async (raw) => {
    await expect(parse(dto, { [field]: raw })).rejects.toMatchObject({
      status: 400,
    });
  });

  it('lo deja sin definir si no se envía', async () => {
    const result = await parse(dto, {});

    expect(result[field]).toBeUndefined();
  });
});
