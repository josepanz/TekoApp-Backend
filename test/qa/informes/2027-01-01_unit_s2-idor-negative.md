# Informe de ejecución QA — Pruebas unitarias — test/s2-idor-negative

| Campo | Valor |
|---|---|
| Fecha y hora | 2027-01-01 21:55 |
| Repo | TekoApp-Backend |
| Rama | `test/s2-idor-negative` |
| Commit | `63ef0c3` (árbol con cambios sin commitear) |
| Entorno | local, Jest con mocks (sin infraestructura), Node v22.16.0 |
| Comando | `npx jest src/api/professionals src/api/services src/api/service-progress src/api/promotions src/modules/storage-access-db src/api/uploads --json` |
| Ejecutor | ejecución local automatizada |

## 1. Resumen

| Suites | Casos | Pasaron | Fallaron | Omitidos | Duración |
|---|---|---|---|---|---|
| 19 (0 con fallo) | 330 | 330 | 0 | 0 | 7.8 s |

### Cobertura

_Cobertura no medida en esta ejecución._

## 2. Resultados por suite (agrupadas por dominio)

### Totales por dominio

| Dominio | Suites | Pasaron | Fallaron | Omitidos |
|---|---|---|---|---|
| `src/api/professionals` | 8 | 123 | 0 | 0 |
| `src/api/promotions` | 3 | 42 | 0 | 0 |
| `src/api/service-progress` | 1 | 20 | 0 | 0 |
| `src/api/services` | 3 | 89 | 0 | 0 |
| `src/api/uploads` | 3 | 53 | 0 | 0 |
| `src/modules/storage-access-db` | 1 | 3 | 0 | 0 |

### Detalle por suite

#### `src/api/professionals`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/professionals/controllers/admin-professionals-export.controller.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/professionals/controllers/admin-professionals.controller.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/api/professionals/controllers/professionals.controller.spec.ts` | 18 | 18 | 0 | 0 | OK |
| `src/api/professionals/dtos/request/reactivate-professional.request.dto.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/api/professionals/dtos/request/verify-professional.request.dto.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/api/professionals/helpers/professional-reviews-response.helper.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/api/professionals/helpers/professional-status-history.helper.spec.ts` | 12 | 12 | 0 | 0 | OK |
| `src/api/professionals/services/professionals.service.spec.ts` | 61 | 61 | 0 | 0 | OK |

#### `src/api/promotions`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/promotions/controllers/admin-promotions.controller.spec.ts` | 9 | 9 | 0 | 0 | OK |
| `src/api/promotions/controllers/promotions.controller.spec.ts` | 8 | 8 | 0 | 0 | OK |
| `src/api/promotions/services/promotions.service.spec.ts` | 25 | 25 | 0 | 0 | OK |

#### `src/api/service-progress`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/service-progress/services/service-progress.service.spec.ts` | 20 | 20 | 0 | 0 | OK |

#### `src/api/services`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/services/controllers/services.controller.spec.ts` | 18 | 18 | 0 | 0 | OK |
| `src/api/services/helpers/services-response.helper.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/api/services/services/services.service.spec.ts` | 66 | 66 | 0 | 0 | OK |

#### `src/api/uploads`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/uploads/controllers/uploads.controller.spec.ts` | 14 | 14 | 0 | 0 | OK |
| `src/api/uploads/services/uploads-access.service.spec.ts` | 17 | 17 | 0 | 0 | OK |
| `src/api/uploads/services/uploads.service.spec.ts` | 22 | 22 | 0 | 0 | OK |

#### `src/modules/storage-access-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/storage-access-db/services/storage-access-db.service.spec.ts` | 3 | 3 | 0 | 0 | OK |

### Casos fallidos u omitidos

Ninguno.

## 3. Defectos encontrados

Ninguno.

## 4. Desvíos y observaciones

- Alcance: specs de los módulos tocados (professionals, services, service-progress, promotions, uploads y
  storage-access-db), sin cobertura. Lint (`pnpm lint`) y tipos (`pnpm check:types`) del repo completo en
  0 errores.
- Sin flakies ni omitidos.

## 5. Evidencia

- Salida JSON de jest en `coverage/jest-unit.json` (ignorado por git).

## 6. Veredicto

**APROBADO.** Todos los casos en verde.
