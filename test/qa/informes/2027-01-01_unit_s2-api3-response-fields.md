# Informe de ejecución QA — Pruebas unitarias — fix/s2-api3-response-fields

| Campo | Valor |
|---|---|
| Fecha y hora | 2027-01-01 22:35 |
| Repo | TekoApp-Backend |
| Rama | `fix/s2-api3-response-fields` |
| Commit | `06d0d0c` (árbol con cambios sin commitear) |
| Entorno | local, Jest con mocks (sin infraestructura), Node v22.16.0 |
| Comando | `npx jest src/api/professionals src/api/services src/api/payments src/api/payment-disputes src/api/locations src/modules/storage-access-db --json` |
| Ejecutor | ejecución local automatizada |

## 1. Resumen

| Suites | Casos | Pasaron | Fallaron | Omitidos | Duración |
|---|---|---|---|---|---|
| 30 (0 con fallo) | 522 | 522 | 0 | 0 | 11.7 s |

### Cobertura

_Cobertura no medida en esta ejecución._

## 2. Resultados por suite (agrupadas por dominio)

### Totales por dominio

| Dominio | Suites | Pasaron | Fallaron | Omitidos |
|---|---|---|---|---|
| `src/api/locations` | 5 | 97 | 0 | 0 |
| `src/api/payment-disputes` | 4 | 30 | 0 | 0 |
| `src/api/payments` | 9 | 163 | 0 | 0 |
| `src/api/professionals` | 8 | 128 | 0 | 0 |
| `src/api/services` | 3 | 100 | 0 | 0 |
| `src/modules/storage-access-db` | 1 | 4 | 0 | 0 |

### Detalle por suite

#### `src/api/locations`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/locations/controllers/locations.controller.spec.ts` | 11 | 11 | 0 | 0 | OK |
| `src/api/locations/dtos/request/find-nearby-query.dto.spec.ts` | 12 | 12 | 0 | 0 | OK |
| `src/api/locations/gateway/locations.gateway.spec.ts` | 37 | 37 | 0 | 0 | OK |
| `src/api/locations/helpers/location-obfuscation.helper.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/api/locations/services/locations.service.spec.ts` | 33 | 33 | 0 | 0 | OK |

#### `src/api/payment-disputes`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/payment-disputes/controllers/admin-disputes.controller.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/api/payment-disputes/controllers/payment-disputes.controller.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/payment-disputes/dtos/request/dispute-reference.param.dto.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/payment-disputes/services/payment-disputes.service.spec.ts` | 19 | 19 | 0 | 0 | OK |

#### `src/api/payments`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/payments/controllers/admin-payments.controller.spec.ts` | 14 | 14 | 0 | 0 | OK |
| `src/api/payments/controllers/payments.controller.spec.ts` | 13 | 13 | 0 | 0 | OK |
| `src/api/payments/dtos/request/payment-method-details.dto.spec.ts` | 17 | 17 | 0 | 0 | OK |
| `src/api/payments/guards/checkout-session-captcha.guard.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/api/payments/helpers/admin-payment-detail.helper.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/payments/helpers/payments-response.helper.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/payments/helpers/professional-net-amount.helper.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/api/payments/services/payment-gateway-flow.service.spec.ts` | 15 | 15 | 0 | 0 | OK |
| `src/api/payments/services/payments.service.spec.ts` | 85 | 85 | 0 | 0 | OK |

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
| `src/api/professionals/services/professionals.service.spec.ts` | 66 | 66 | 0 | 0 | OK |

#### `src/api/services`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/services/controllers/services.controller.spec.ts` | 18 | 18 | 0 | 0 | OK |
| `src/api/services/helpers/services-response.helper.spec.ts` | 13 | 13 | 0 | 0 | OK |
| `src/api/services/services/services.service.spec.ts` | 69 | 69 | 0 | 0 | OK |

#### `src/modules/storage-access-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/storage-access-db/services/storage-access-db.service.spec.ts` | 4 | 4 | 0 | 0 | OK |

### Casos fallidos u omitidos

Ninguno.

## 3. Defectos encontrados

Ninguno.

## 4. Desvíos y observaciones

- Alcance: specs de los módulos tocados por las respuestas con campos explícitos (profesionales, servicios
  y su helper de respuesta, ubicación), la edición de pagos (lista cerrada de campos) y la evidencia de
  disputas (validador de keys de `storage-access-db`). Sin cobertura en esta corrida.
- Además se corrió la suite unitaria completa del repo (`npx jest --silent`): 225 suites, 2977 casos, todos
  en verde. `pnpm lint` y `pnpm check:types` en 0 errores.
- Sin flakies ni omitidos.

## 5. Evidencia

- Salida JSON de jest en `coverage/jest-unit.json` (ignorado por git).

## 6. Veredicto

**APROBADO.** Todos los casos en verde.
