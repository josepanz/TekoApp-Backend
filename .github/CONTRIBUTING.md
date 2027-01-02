# Cómo contribuir a TekoApp Backend — guía paso a paso

> Repositorio propietario (ver [LICENSE](../LICENSE)). Las contribuciones son por invitación.
> Antes de empezar, leé [SECURITY.md](SECURITY.md) y el [código de conducta](CODE_OF_CONDUCT.md).

Esta guía es para alguien que va a tocar el backend por primera vez. Va de lo general a lo
concreto: primero los conceptos, después recetas según el tamaño del cambio y al final qué
verificar antes del PR. Las reglas completas están en [`.agents/rules/`](../.agents/rules/). Si
esta guía y una regla se contradicen, gana la regla; avisá para corregir la guía.

Contexto de producto (qué es TEKO, hacia dónde va y en qué estado está):
[`openspec/ecosystem/`](../openspec/ecosystem/README.md).

---

## 0. Los conceptos que hay que tener claros antes de tocar nada

### Dos capas: `api/*` (HTTP) y `modules/*` (dominio y datos)

```
src/
├── api/<dominio>/          # Capa HTTP: controllers, DTOs, services orquestadores
├── modules/<dominio>-db/   # Acceso a datos de un dominio (Prisma), reutilizable
├── modules/<infra>/        # auth, email, storage, payment-gateway, push-provider, observability…
├── core/                   # config (JOI), database (PrismaDatasource), filtros, interceptores
└── common/                 # decorators, pipes, validators, helpers, i18n, DTOs base
```

**Regla de oro:** `api/*` nunca usa Prisma directamente; siempre pasa por el servicio de
`modules/<dominio>-db`. Así la lógica HTTP no depende del modelo de datos y el acceso a la base
se prueba aislado.

Dentro de `modules/*-db` se usa siempre `this.prisma.extended.<modelo>`, nunca el cliente plano.
El cliente extendido setea el usuario y la IP para los triggers de auditoría y normaliza los
`Decimal` a `number`. `DatabaseModule` es global: los módulos `-db` lo importan, nunca
`PrismaDatasource` directo.

Ejemplo real y chico para copiar: el dominio de propinas.

| Pieza | Archivo |
|---|---|
| Módulo HTTP | [`src/api/tips/tips.module.ts`](../src/api/tips/tips.module.ts) |
| Controller | [`src/api/tips/controllers/payment-tip.controller.ts`](../src/api/tips/controllers/payment-tip.controller.ts) |
| Service orquestador | [`src/api/tips/services/tips.service.ts`](../src/api/tips/services/tips.service.ts) |
| Swagger | [`src/api/tips/docs/tips.docs.ts`](../src/api/tips/docs/tips.docs.ts) |
| Acceso a datos | [`src/modules/tips-db/services/tips-db.service.ts`](../src/modules/tips-db/services/tips-db.service.ts) |

### Persistencia

| Base | Para qué | Cómo se accede |
|---|---|---|
| PostgreSQL | Todo lo transaccional: usuarios, servicios, pagos, contratos | Prisma (`prisma/schema.prisma`) vía `modules/*-db` |
| MongoDB | Logs de notificaciones | Mongoose, solo en `notifications-db` |
| Redis | Rate limit, colas (Bull), tokens revocados | Módulos de infraestructura |

### Autenticación y permisos

- `JwtAuthGuard` exige un usuario autenticado; `PermissionsGuard` junto con
  `@Permissions(PERMISSIONS.X.Y, PERMISSIONS.ADMIN.ALL)` exige un permiso concreto. Los permisos
  están en [`src/common/enum/permissions.enum.ts`](../src/common/enum/permissions.enum.ts) y se
  siembran en `prisma/seed.ts`.
- Autorización por permisos, **nunca** por nombre de rol.
- Tener un permiso no alcanza: si el recurso tiene dueño (un servicio, un pago, un archivo),
  el service verifica que el usuario sea el dueño o staff. Saltear esa verificación fue la causa
  de los IDOR corregidos en el plan E2E.

### IDs: `id` interno, `referenceId` público

Toda entidad de negocio tiene `id` (autoincremental, solo interno) y `referenceId` (UUID, el
único que sale por la API). Nunca expongas `id` en URLs ni DTOs. Detalle en
[`database-conventions.md`](../.agents/rules/database-conventions.md).

### Errores: envelope uniforme

Los errores de negocio llevan `message` traducido, un `errorCode` estable que el frontend usa para
decidir qué mostrar y `details` opcional:

```ts
throw new ConflictException({
  message: t('payments.SERVICE_AMOUNT_UNKNOWN'),
  errorCode: 'SERVICE_AMOUNT_UNKNOWN',
  details: { serviceId },
});
```

- Los textos van en `src/i18n/es/<dominio>.json` y `src/i18n/en/<dominio>.json`, y se usan con
  `t()` de `@common/i18n/i18n.helper`.
- Un `errorCode` ya publicado no se renombra: Web y Mobile lo traducen por su cuenta.
- Validación de entrada inválida → 400, nunca 500.

- Un listado sin resultados responde **200 con `data: []`**, nunca 404. El 404 queda para buscar
  una sola entidad por su `referenceId`.

### Concurrencia: los estados se cambian de forma condicional

Las transiciones de estado (aceptar, iniciar, completar, cancelar, pagar) se hacen con
`updateMany({ where: { id, status: { in: [ESTADOS_VÁLIDOS] } } })` y, si `count === 0`, se responde
409. Nunca leer el estado, validarlo en código y después hacer un `update` incondicional: dos
pedidos simultáneos pasarían los dos la validación.

### Fechas

La hora de Paraguay es UTC-3 fija: usá `'Etc/GMT+3'`, nunca `'America/Asuncion'`. No hagas
`new Date('string sin Z')` con datos del usuario y no mutes fechas compartidas con `setHours`.
Helpers en `@common/helpers/date.helper.ts`; reglas en
[`datetime.md`](../.agents/rules/datetime.md).

### Configuración

Toda variable de entorno pasa por el schema JOI de `src/core/config` (con `Joi.valid(...)` para
enums, no `allow`). Nunca leas `process.env` directo. El `.env` es local y nunca se commitea.

---

## 1. Ajuste menor: cambiar un mensaje, una validación o un campo de respuesta

1. Ubicá el dominio en `src/api/<dominio>/`.
2. Para un mensaje, editá `src/i18n/es/<dominio>.json` y `src/i18n/en/<dominio>.json` (las dos).
3. Para una validación, cambiá el decorador de `class-validator` en
   `dtos/request/*.request.dto.ts` y el ejemplo de Swagger si corresponde.
4. Para un campo de respuesta, agregalo al `*.response.dto.ts` y al helper que arma la respuesta.
   Agregar campos es seguro; quitarlos o renombrarlos rompe Web y Mobile (ver §6).
5. Actualizá el `.spec.ts` del service afectado y corré `pnpm test -- <dominio>`.

## 2. Ajuste mediano: un endpoint nuevo en un dominio que ya existe

1. **DTOs** en `dtos/request` y `dtos/response`, exportados desde su `index.ts` y con sufijo en
   mayúsculas (`CreateTipRequestDTO`, `GetTipDetailParamDTO`). Cada `@Param` y `@Query` usa su DTO
   con validación y ejemplo de Swagger, nunca un `@Param('id', ParseIntPipe)` suelto. Los listados
   extienden `PaginatedRequest<T>` y `PaginatedResponse<T>` (con `pageSize`, no `limit`) y usan
   `PrismaPaginationUtil`.
2. **Acceso a datos**: si hace falta una consulta nueva, va en `modules/<dominio>-db`, con su
   interfaz o tipo en `interfaces/` o `types/`.
3. **Service** en `api/<dominio>/services`: orquesta, verifica dueño y estado, y lanza errores con
   el envelope. Tipo de retorno explícito con el ResponseDTO.
4. **Controller**: guards, `@Permissions` si aplica, `@HttpCode` y decorador de docs en
   `docs/<dominio>.docs.ts` con `@ApiResponse({ status, type })`.
5. **Tests**: spec del service (camino feliz, no-dueño → 403/404, estado inválido → 409) y del
   controller.

## 3. Ajuste mayor: cambio de schema (tablas, columnas, índices)

1. Editá `prisma/schema.prisma` respetando `id` + `referenceId` y el `@map` a snake_case.
2. Generá la migración **contra el stack e2e local**, nunca contra una base compartida:
   ```bash
   pnpm e2e:up
   npx prisma migrate dev --name <descripcion_corta>
   ```
3. Revisá el SQL generado en `prisma/migrations/<fecha>_<nombre>/migration.sql`. Agregá a mano los
   índices de las columnas por las que vas a filtrar.
4. Si una escritura toca más de una tabla, va en una transacción (`$transaction`). Si dos pedidos
   simultáneos pueden pisarse (doble submit, "marcar como default", cupos), serializá con un
   advisory lock dentro de la transacción y releé el estado adentro del lock. Ejemplos en
   `payments-db` y `promotions-db`.
5. Si una migración falla a medias: **pará** y avisá. No la "arregles" reseteando una base que
   tenga datos.
6. Si cambia el seed de permisos o de catálogos, actualizá `prisma/seed.ts` y `prisma/seed-e2e.ts`.

## 4. Dominio nuevo de cero

1. Creá `src/modules/<dominio>-db/` (módulo, servicio, interfaces y tipos) y su spec.
2. Creá `src/api/<dominio>/` con la estructura obligatoria de
   [`typescript.md`](../.agents/rules/typescript.md): `controllers/`, `services/`,
   `dtos/request`, `dtos/response`, `docs/` y `helpers/` si hace falta.
3. Registrá el módulo HTTP en `src/api/api.module.ts`.
4. Agregá los permisos nuevos a `permissions.enum.ts` y al seed.
5. Agregá los textos en `src/i18n/es` y `src/i18n/en`.
6. Agregá el e2e real del flujo principal (§5).
7. Si el dominio lo van a consumir Web o Mobile, dejá la spec en `openspec/specs/` y avisá en el PR
   qué endpoints nuevos tienen que integrar.

## 5. Pruebas

### Unitarias (jest)

- Cada service creado o modificado tiene su `.spec.ts` al lado.
- Patrón AAA, `jest.clearAllMocks()` en `afterEach`, dependencias externas siempre mockeadas.
- Los mocks se declaran como `const mockX = jest.fn()` a nivel de módulo, nunca inline en
  `useValue` (si no, salta el lint `unbound-method`).
- En los tests de controllers, los guards se mockean con `.overrideGuard(JwtAuthGuard)`.
- Los mocks de Prisma no ejercitan el cliente extendido: si tocás esa lógica, probá contra la base
  del e2e.
- Nombres en español que describen el comportamiento:
  `it('debe rechazar con 409 si el pago no está pendiente')`.
- Reglas completas en [`test.md`](../.agents/rules/test.md).

```bash
pnpm test                    # todas
pnpm test -- tips            # filtrado por ruta
pnpm test:cov                # con cobertura (umbral: funciones 80 %, ramas 70 %)
```

### e2e real (supertest contra Postgres, Mongo, Redis, MinIO y MailHog en docker)

```bash
pnpm e2e:up          # levanta docker-compose.e2e.yml (puertos 55432, 57017, 56379, 59000, 18025)
pnpm e2e:seed        # datos de prueba
pnpm test:e2e:real   # corre test/e2e-real/
pnpm e2e:serve       # opcional: backend en :3100 para el e2e real de Web
pnpm e2e:down        # baja contenedores y volúmenes
```

- La pasarela de pago en e2e es la **fake**: nunca se llama a Dinelco real desde pruebas.
- **Nunca** apuntes el e2e a Supabase ni a ninguna base con datos reales.
- Los specs viven en `test/e2e-real/` y usan los helpers de `test/e2e-real/helpers/`.

### Documento QA (obligatorio en cada ejecución)

Toda corrida de pruebas que se reporte lleva su documento en `test/qa/`, según
[`qa-doc-standard.md`](../openspec/ecosystem/qa-doc-standard.md):

- casos `test/qa/casos/CP-<MÓDULO>.md` para los escenarios nuevos;
- informe generado con `pnpm qa:unit` o `pnpm qa:e2e` en `test/qa/informes/`;
- cada test nuevo o tocado empieza con su comentario de trazabilidad
  (`Trazabilidad: M<n> del plan maestro …`).

## 6. Contrato con Web y Mobile

El backend es la fuente de verdad del contrato. Antes de mergear un cambio que lo afecte:

- **Compatible** (campo nuevo, endpoint nuevo, `errorCode` nuevo): avisá en el PR.
- **Incompatible** (quitar o renombrar un campo, cambiar un tipo, cambiar un `errorCode`): abrí PRs
  enlazados en Web y Mobile y mergeá primero el backend. Si podés, deprecá antes de quitar:
  el campo sigue aceptado y se documenta como deprecado en Swagger.
- Montos, precios y comisiones los calcula **siempre** el servidor; un monto que manda el cliente
  solo se compara contra el calculado.

## 7. Antes de abrir el PR

1. Rama desde `develop`: `feat/…`, `fix/…`, `docs/…`, `test/…` o `chore/…`. Nunca commits
   directos a `develop`, `qa` ni `master`.
2. Commits en Conventional Commits y en español (`commitlint` los valida). El hook de pre-commit
   corre `check:types` y eslint sobre lo staged.
3. Todo en cero, sin warnings:
   ```bash
   pnpm lint
   pnpm exec prettier --check "src/**/*.ts" "test/**/*.ts"
   pnpm check:types
   pnpm test
   ```
4. Si tocaste un flujo de negocio, corriste el e2e real y generaste el informe QA.
5. Sin secretos, tokens ni datos personales en el diff, en los fixtures ni en los logs de prueba.
6. PR contra `develop` con la [plantilla](PULL_REQUEST_TEMPLATE/feature.md). Se mergea con
   **squash** y el título define la versión: `feat:`/`refactor:` → minor; `fix:`/`perf:`/`docs:`/`ci:` →
   patch; `test:`/`chore:` no generan versión. Ramas, promociones y hotfixes:
   [`gitflow.md`](../openspec/ecosystem/gitflow.md).
7. Si el cambio afecta a Web o Mobile, enlazá sus PRs (§6).

## 8. GitHub Actions: interruptores

Variables del repo o de la organización (Settings → Secrets and variables → Actions → Variables).

| Variable | Efecto | Sin definir |
| --- | --- | --- |
| `ACTIONS_ENABLED` | con `false` apaga todos los jobs | encendido |
| `ACTIONS_ON_PRIVATE` | con `true` permite correr con el repo privado | en privado no corre nada |
| `SECURITY_SCAN_ENABLED` | con `false` apaga los análisis de `security.yml` y el escaneo de imagen | encendido |
| `SECURITY_SCHEDULE_ENABLED` | con `true` corre el análisis semanal programado | apagado |
| `RELEASE_ENABLED` | con `false` apaga release y deploy | encendido |
| `DOCKER_ENABLED` | con `false` apaga la validación, publicación y escaneo de la imagen | encendido |

Las corridas programadas no informan la visibilidad del repo: dependen solo de las variables.
Con el plan Free, las variables y los secretos de organización no llegan a repos privados: cargarlos en el propio repo.
