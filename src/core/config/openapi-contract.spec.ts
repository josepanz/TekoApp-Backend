/**
 * Suite: contrato OpenAPI — la API no expone ids internos secuenciales
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: documento OpenAPI armado con todos los controllers y dependencias simuladas,
 * sin base de datos ni arranque de la app.
 */
import { readdirSync } from 'fs';
import { join, resolve } from 'path';
import { INestApplication, Type, VersioningType } from '@nestjs/common';
import {
  GUARDS_METADATA,
  INTERCEPTORS_METADATA,
  PIPES_METADATA,
} from '@nestjs/common/constants';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

/**
 * Campos numéricos permitidos. Son catálogos estáticos sembrados, sin datos personales ni valor
 * para enumerar, y sin `referenceId` en el modelo: se identifican por su clave natural única
 * (`iso2`, `code`, `name`), que la API también devuelve. Cualquier otro `id`/`*Id` entero en un
 * parámetro, un body o una respuesta rompe esta prueba.
 */
const CATALOG_ALLOWLIST: Record<string, string> = {
  countryId: 'catálogo de países (clave natural iso2)',
  accessLevelId: 'catálogo de niveles de acceso (clave natural name)',
  serviceTypeId: 'catálogo de tipos de servicio (clave natural name)',
};

/** Schemas de catálogo cuyo `id` entero es la misma excepción de arriba. */
const CATALOG_SCHEMAS_WITH_ID = new Set([
  'CountryResponseDTO',
  'LanguageResponseDTO',
  'ServiceTypeResponseDTO',
]);

const ID_FIELD = /(^id$|Id$|Ids$)/;

interface SchemaObject {
  type?: string;
  properties?: Record<string, SchemaObject>;
  items?: SchemaObject;
  $ref?: string;
  allOf?: SchemaObject[];
}

const controllerFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return controllerFiles(path);
    return entry.name.endsWith('.controller.ts') ? [path] : [];
  });

const isController = (value: unknown): value is Type<object> =>
  typeof value === 'function' &&
  Reflect.getMetadata('path', value) !== undefined;

const loadControllers = (): Type<object>[] =>
  ['../../api', '../../modules']
    .flatMap((dir) => controllerFiles(resolve(__dirname, dir)))
    .flatMap((file) =>
      Object.values(jest.requireActual<Record<string, unknown>>(file)).filter(
        isController,
      ),
    );

type EnhancerKind = 'guard' | 'interceptor' | 'pipe';

const ENHANCER_KEYS: [string, EnhancerKind][] = [
  [GUARDS_METADATA, 'guard'],
  [INTERCEPTORS_METADATA, 'interceptor'],
  [PIPES_METADATA, 'pipe'],
];

/** Guards, interceptors y pipes por clase: se reemplazan por dobles para no tocar Redis ni config. */
const enhancersOf = (
  controllers: Type<object>[],
): Map<Type<object>, EnhancerKind> => {
  const found = new Map<Type<object>, EnhancerKind>();
  const collect = (target: object): void => {
    for (const [key, kind] of ENHANCER_KEYS) {
      const values = (Reflect.getMetadata(key, target) ?? []) as unknown[];
      values
        .filter((value): value is Type<object> => typeof value === 'function')
        .forEach((value) => found.set(value, kind));
    }
  };
  for (const controller of controllers) {
    collect(controller);
    const prototype = controller.prototype as Record<string, object>;
    Object.getOwnPropertyNames(prototype)
      .filter((name) => name !== 'constructor')
      .forEach((name) => collect(prototype[name]));
  }
  return found;
};

const STUB = {
  canActivate: () => true,
  intercept: () => undefined,
  transform: (value: unknown) => value,
};

const withStubbedEnhancers = (
  builder: TestingModuleBuilder,
  enhancers: Map<Type<object>, EnhancerKind>,
): TestingModuleBuilder => {
  for (const [enhancer, kind] of enhancers) {
    if (kind === 'guard') builder.overrideGuard(enhancer).useValue(STUB);
    if (kind === 'interceptor')
      builder.overrideInterceptor(enhancer).useValue(STUB);
    if (kind === 'pipe') builder.overridePipe(enhancer).useValue(STUB);
  }
  return builder;
};

const isNumeric = (schema: SchemaObject | undefined): boolean =>
  schema?.type === 'integer' ||
  schema?.type === 'number' ||
  schema?.items?.type === 'integer' ||
  schema?.items?.type === 'number';

const isAllowed = (schemaName: string, field: string): boolean =>
  field in CATALOG_ALLOWLIST ||
  (field === 'id' && CATALOG_SCHEMAS_WITH_ID.has(schemaName));

describe('Contrato OpenAPI: sin ids internos', () => {
  let app: INestApplication;
  let document: OpenAPIObject;

  beforeAll(async () => {
    const controllers = loadControllers();
    const moduleRef = await withStubbedEnhancers(
      Test.createTestingModule({ controllers }).useMocker(() => ({})),
      enhancersOf(controllers),
    ).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.setGlobalPrefix('/tekoapp-backend/api');
    document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('contrato').build(),
    );
  });

  afterAll(async () => {
    await app?.close();
  });

  it('debe documentar las rutas de la API', () => {
    // Arrange
    const paths = Object.keys(document.paths);

    // Act
    const hasProfessionals = paths.some((p) => p.includes('/professionals'));

    // Assert
    expect(paths.length).toBeGreaterThan(100);
    expect(hasProfessionals).toBe(true);
  });

  it('ningún parámetro de ruta o query recibe un id numérico', () => {
    // Arrange
    const offenders: string[] = [];

    // Act
    for (const [path, operations] of Object.entries(document.paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        const parameters = (operation as { parameters?: unknown[] })
          .parameters as
          { name: string; in: string; schema?: SchemaObject }[] | undefined;
        for (const parameter of parameters ?? []) {
          if (
            ID_FIELD.test(parameter.name) &&
            isNumeric(parameter.schema) &&
            !(parameter.name in CATALOG_ALLOWLIST)
          ) {
            offenders.push(
              `${method.toUpperCase()} ${path} ${parameter.in}:${parameter.name}`,
            );
          }
        }
      }
    }

    // Assert
    expect(offenders).toEqual([]);
  });

  it('ningún schema (request o respuesta) declara un id numérico fuera de la allowlist', () => {
    // Arrange
    const schemas = (document.components?.schemas ?? {}) as Record<
      string,
      SchemaObject
    >;
    const offenders: string[] = [];

    // Act
    for (const [name, schema] of Object.entries(schemas)) {
      for (const [field, property] of Object.entries(schema.properties ?? {})) {
        if (
          ID_FIELD.test(field) &&
          isNumeric(property) &&
          !isAllowed(name, field)
        ) {
          offenders.push(`${name}.${field}`);
        }
      }
    }

    // Assert
    expect(offenders).toEqual([]);
  });
});
