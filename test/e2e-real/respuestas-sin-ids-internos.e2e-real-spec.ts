/* eslint-disable */
/**
 * Suite: las respuestas reales no exponen ids internos secuenciales (API3, H-12)
 * Casos: CP-BE-IDS-001..003
 * Tipo: e2e   Prioridad: P0
 * Precondiciones: pnpm e2e:up + e2e:seed; fixtures admin, cliente_a y pro_aprobado.
 * Recorre cada GET del OpenAPI de la app en proceso como admin, cliente y profesional. Los
 * parámetros de ruta se completan con un `referenceId` tomado del listado más cercano. Ningún
 * cuerpo JSON puede traer un `id`/`*Id` numérico fuera de la allowlist de catálogos.
 * Trazabilidad: openspec/ecosystem/roadmap.md S2 (A01 y API3)
 */
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import {
  bearer,
  bootApp,
  E2eApp,
  FIXTURE,
  login,
  PREFIX,
} from './helpers/e2e-app';

/** Mismos catálogos estáticos que `src/core/config/openapi-contract.spec.ts`. */
const ALLOWED_FIELDS = new Set(['countryId', 'accessLevelId', 'serviceTypeId']);
/** Rutas de catálogo cuyo `id` entero es esa misma excepción. */
const CATALOG_PATHS = [
  '/countries',
  '/languages',
  '/service-types',
  '/currencies',
];
/**
 * Instantáneas forenses de la auditoría (`GET /admin/audit-logs`): copian la fila tal cual quedó en
 * la base, solo para staff con permiso de auditoría. No son contrato de la API.
 */
const AUDIT_SNAPSHOTS = new Set(['oldData', 'newData']);
/** Streams o descargas que no devuelven JSON. */
const SKIP = [
  /\/sse/,
  /\/stream/,
  /\/export/,
  /\/swagger/,
  /\/docs/,
  /\/health/,
  /\/events/,
];

const ID_FIELD = /(^id$|Id$|Ids$)/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function numericIds(value: unknown, path = '$'): string[] {
  if (Array.isArray(value)) {
    return value
      .slice(0, 5)
      .flatMap((item, i) => numericIds(item, `${path}[${i}]`));
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(
      ([key, child]) => {
        if (AUDIT_SNAPSHOTS.has(key)) return [];
        const here = `${path}.${key}`;
        const numeric =
          typeof child === 'number' ||
          (Array.isArray(child) &&
            child.some((item) => typeof item === 'number'));
        const bad = ID_FIELD.test(key) && numeric && !ALLOWED_FIELDS.has(key);
        return [...(bad ? [here] : []), ...numericIds(child, here)];
      },
    );
  }
  return [];
}

function firstReferenceId(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = firstReferenceId(item);
      if (found) return found;
    }
    return undefined;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (
      typeof record.referenceId === 'string' &&
      UUID.test(record.referenceId)
    ) {
      return record.referenceId;
    }
    for (const child of Object.values(record)) {
      const found = firstReferenceId(child);
      if (found) return found;
    }
  }
  return undefined;
}

describe('Respuestas sin ids internos (e2e real)', () => {
  let ctx: E2eApp;
  let getPaths: string[];
  const tokens: Record<string, string> = {};

  beforeAll(async () => {
    ctx = await bootApp();
    const document = SwaggerModule.createDocument(
      ctx.app,
      new DocumentBuilder().setTitle('e2e').build(),
    );
    getPaths = Object.entries(document.paths)
      .filter(([, operations]) => 'get' in operations)
      .map(([path]) => path)
      .filter((path) => !SKIP.some((re) => re.test(path)));
    tokens.admin = (
      await login(ctx.http, FIXTURE.admin.email, FIXTURE.admin.password)
    ).accessToken;
    tokens.cliente = (
      await login(ctx.http, FIXTURE.clienteA.email, FIXTURE.clienteA.password)
    ).accessToken;
    tokens.pro = (
      await login(
        ctx.http,
        FIXTURE.proAprobado.email,
        FIXTURE.proAprobado.password,
      )
    ).accessToken;
  });

  afterAll(async () => {
    await ctx?.close();
  });

  it('CP-BE-IDS-001 el OpenAPI de la app real tiene GETs para recorrer', () => {
    // Arrange / Act
    const count = getPaths.length;

    // Assert
    expect(count).toBeGreaterThan(50);
  });

  it.each(['admin', 'cliente', 'pro'])(
    'CP-BE-IDS-002 ningún GET devuelve un id numérico como %s',
    async (role) => {
      // Arrange
      const offenders: string[] = [];
      const referenceByPrefix = new Map<string, string>();
      const sorted = [...getPaths].sort(
        (a, b) => (a.match(/\{/g) ?? []).length - (b.match(/\{/g) ?? []).length,
      );

      // Act
      for (const template of sorted) {
        const prefix = template.split('/{')[0];
        let path = template;
        if (template.includes('{')) {
          const reference =
            referenceByPrefix.get(prefix) ??
            [...referenceByPrefix.entries()]
              .filter(([known]) => prefix.startsWith(known))
              .sort(([a], [b]) => b.length - a.length)[0]?.[1];
          if (!reference) continue;
          path = template.replace(/\{[^}]+\}/g, reference);
        }
        const res = await ctx.http.get(path).set(bearer(tokens[role]));
        if (res.status >= 400 || !res.type?.includes('json')) continue;
        if (!template.includes('{')) {
          const reference = firstReferenceId(res.body);
          if (reference) referenceByPrefix.set(template, reference);
        }
        if (
          CATALOG_PATHS.some((catalog) =>
            template.startsWith(`${PREFIX}${catalog}`),
          )
        ) {
          continue;
        }
        numericIds(res.body).forEach((field) =>
          offenders.push(`GET ${template} ${field}`),
        );
      }

      // Assert
      expect(offenders).toEqual([]);
    },
    300000,
  );
});
