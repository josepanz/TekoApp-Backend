# Informe de ejecución QA — Pruebas unitarias — feat/budget-item-selection

| Campo | Valor |
|---|---|
| Fecha y hora | 2027-01-02 00:03 |
| Repo | TekoApp-Backend |
| Rama | `feat/budget-item-selection` |
| Commit | `b654659` (árbol con cambios sin commitear) |
| Entorno | local, Jest con mocks (sin infraestructura), Node v22.16.0 |
| Comando | `npx jest src/api/budgets src/modules/budgets-db src/api/contracts src/api/services src/api/payments --json` |
| Ejecutor | ejecución local automatizada |

## 1. Resumen

| Suites | Casos | Pasaron | Fallaron | Omitidos | Duración |
|---|---|---|---|---|---|
| 17 (0 con fallo) | 346 | 346 | 0 | 0 | 7.2 s |

### Cobertura

_Cobertura no medida en esta ejecución._

## 2. Resultados por suite (agrupadas por dominio)

### Totales por dominio

| Dominio | Suites | Pasaron | Fallaron | Omitidos |
|---|---|---|---|---|
| `src/api/budgets` | 2 | 36 | 0 | 0 |
| `src/api/contracts` | 2 | 31 | 0 | 0 |
| `src/api/payments` | 9 | 163 | 0 | 0 |
| `src/api/services` | 3 | 106 | 0 | 0 |
| `src/modules/budgets-db` | 1 | 10 | 0 | 0 |

### Detalle por suite

#### `src/api/budgets`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/budgets/helpers/budget-selection.helper.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/api/budgets/services/budgets.service.spec.ts` | 31 | 31 | 0 | 0 | OK |

#### `src/api/contracts`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/contracts/helpers/contracts-pdf.helper.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/api/contracts/services/contracts.service.spec.ts` | 26 | 26 | 0 | 0 | OK |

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

#### `src/api/services`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/services/controllers/services.controller.spec.ts` | 18 | 18 | 0 | 0 | OK |
| `src/api/services/helpers/services-response.helper.spec.ts` | 13 | 13 | 0 | 0 | OK |
| `src/api/services/services/services.service.spec.ts` | 75 | 75 | 0 | 0 | OK |

#### `src/modules/budgets-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/budgets-db/services/budgets-db.service.spec.ts` | 10 | 10 | 0 | 0 | OK |

### Casos fallidos u omitidos

Ninguno.

## 3. Defectos encontrados

Ninguno. La corrida verifica la corrección de H-06 (matriz S2): precio bloqueado después de aceptar y presupuesto con ítems a elección.

## 4. Desvíos y observaciones

Solo se corrieron los dominios tocados (presupuestos, contratos, servicios, pagos) con Jest y mocks. Sin flakies ni omitidos. Cobertura global no medida en esta corrida.

## 5. Evidencia

- `coverage/lcov-report/index.html` y `coverage/coverage-summary.json` (ignorados por git; se regeneran con el comando).

## 6. Veredicto

APROBADO: todos los casos en verde, incluidos los nuevos de bloqueo de precio, selección de ítems, presupuestos adicionales y snapshot del contrato.
