/**
 * Suite: cableado del módulo de autenticación de staff y resolvedor de claves.
 * Casos: CP-BE-ADM-016 (ver test/qa/casos/CP-ADM.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: base de datos reemplazada por un módulo falso; sin red.
 * Trazabilidad: openspec/decisions.md "Dos emisores".
 */
import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_CONFIG } from '@core/config/config-loader';
import { DatabaseModule } from '@core/database/database.module';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { GuardianTokenVerifier } from './guardian-token.verifier';
import {
  createGuardianKeyResolver,
  StaffAuthModule,
} from './staff-auth.module';

const mockConfig = {
  adminAuth: { legacyStaffTokens: true, guardian: {} },
};

@Global()
@Module({
  providers: [{ provide: APP_CONFIG.KEY, useValue: mockConfig }],
  exports: [APP_CONFIG.KEY],
})
class FakeConfigModule {}

@Global()
@Module({
  providers: [{ provide: PrismaDatasource, useValue: {} }],
  exports: [PrismaDatasource],
})
class FakeDatabaseModule {}

const withGuardian = (guardian: object) =>
  ({ adminAuth: { guardian } }) as never;

describe('StaffAuthModule', () => {
  it('resuelve sus dependencias con el emisor apagado', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [FakeConfigModule, StaffAuthModule],
    })
      .overrideModule(DatabaseModule)
      .useModule(FakeDatabaseModule)
      .compile();

    expect(moduleRef.get(GuardianTokenVerifier).enabled).toBe(false);
  });

  it('solo crea el resolvedor de claves con issuer y JWKS', () => {
    const issuer = 'https://guardian.test';
    const jwksUri = 'https://guardian.test/jwks';

    expect(createGuardianKeyResolver(withGuardian({ issuer }))).toBeNull();
    expect(createGuardianKeyResolver(withGuardian({ jwksUri }))).toBeNull();
    expect(
      createGuardianKeyResolver(withGuardian({ issuer, jwksUri })),
    ).toEqual(expect.any(Function));
  });
});
