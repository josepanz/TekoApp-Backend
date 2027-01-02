# Casos de prueba — Administración y emisor de staff (CP-BE-ADM)

Trazabilidad: `openspec/decisions.md`, "Dos emisores". Precondiciones e2e: stack local con la migración de
`staff_members` y el seed; el emisor externo es un JWKS que levanta el propio test.

## Unitarios

| ID | Título | Prio | Resultado esperado | Automatizado en |
|---|---|---|---|---|
| CP-BE-ADM-001..004 | Verifica firma, emisor, audiencia, tipo, algoritmo, nivel y permisos del token externo | P0 | solo el token que cumple todo se acepta | `src/modules/auth/staff/guardian-token.verifier.spec.ts` |
| CP-BE-ADM-005..009 | Decide el emisor aceptado según la ruta | P0 | 401 / 403 / principal de staff | `src/modules/auth/staff/admin-auth.guard.spec.ts` |
| CP-BE-ADM-010 | Ninguna ruta admin declarada queda sin autenticar | P0 | 401 sin token en todas | `src/modules/auth/staff/admin-routes.spec.ts` |
| CP-BE-ADM-011 | Fija el actor de auditoría del staff | P1 | actor = referenceId | `src/modules/auth/staff/request-audit.interceptor.spec.ts` |
| CP-BE-ADM-012..014 | Alta just-in-time sin duplicados | P0 | una sola fila; P2002 relee | `src/modules/staff-members-db/services/staff-members-db.service.spec.ts` |
| CP-BE-ADM-015 | Las transacciones explícitas conservan atomicidad con actor | P1 | variables fijadas dentro de la transacción | `src/core/database/services/prisma-audit-transaction.spec.ts` |
| CP-BE-ADM-016 | El módulo de staff resuelve sus dependencias | P1 | emisor apagado sin configuración | `src/modules/auth/staff/staff-auth.module.spec.ts` |
| CP-BE-ADM-017..018 | Perfil del staff desde `userinfo` | P1 | email y nombre; vacío ante fallo o 2 s | `src/modules/auth/staff/guardian-userinfo.client.spec.ts` |
| CP-BE-ADM-040..041 | Mapea el detalle de pago para staff | P1 | saldo y reembolsos, sin ids internos | `src/api/payments/helpers/admin-payment-detail.helper.spec.ts` |

## E2E (`test/e2e-real/admin-emisor.e2e-real-spec.ts`)

| ID | Título | Prio | Resultado esperado |
|---|---|---|---|
| CP-BE-ADM-020 | Token externo válido entra a /admin | P0 | 200 |
| CP-BE-ADM-021 | aud, iss, alg, typ, acr, permissions, vencimiento, kid, tenant o actor incorrectos (o sin canje) | P0 | 401 |
| CP-BE-ADM-022 | Permiso insuficiente | P0 | 403 |
| CP-BE-ADM-023 | Token de cliente en /admin (transición activa) | P0 | 403 |
| CP-BE-ADM-024 | Token externo en ruta de usuario | P0 | 401 |
| CP-BE-ADM-025 | Alta de staff con requests simultáneas | P0 | 200 y una sola fila |
| CP-BE-ADM-026 | Staff deshabilitado | P0 | 403 |
| CP-BE-ADM-027 | Actor de una escritura de staff | P1 | `createdBy` = referenceId del staff |
| CP-BE-ADM-028 | JWT propio de staff en transición | P1 | 200 |
| CP-BE-ADM-029 | Recorre las rutas registradas bajo /admin sin token | P0 | 401 en todas |
| CP-BE-ADM-030 | URL en mayúsculas con token de cliente | P1 | 403 |
| CP-BE-ADM-031 | Transición apagada | P0 | JWT propio 401 en /admin; token externo 200 |
| CP-BE-ADM-032 | Permiso escrito como lo emite el emisor externo | P0 | 200; permiso desconocido 403 |
| CP-BE-ADM-033 | Motivo del 401 | P0 | `errorCode` `TOKEN_EXPIRED` o `INVALID_TOKEN` |
| CP-BE-ADM-034 | Claves del emisor sin respuesta | P0 | 503 `AUTH_PROVIDER_UNAVAILABLE` |
| CP-BE-ADM-035 | Permiso de lectura de pagos intentando reembolsar o confirmar | P0 | 403; con permiso de reembolso pasa |
| CP-BE-ADM-036 | Alta de staff sin email en el token | P1 | email y nombre tomados de `userinfo` |

## E2E (`test/e2e-real/admin-lecturas.e2e-real-spec.ts`)

| ID | Título | Prio | Resultado esperado |
|---|---|---|---|
| CP-BE-ADM-040 | Detalle de pago antes y después de reembolsar | P1 | saldo y reembolsos actualizados |
| CP-BE-ADM-041 | Pago inexistente y rutas literales | P1 | 404; `summary` sigue en 200 |
| CP-BE-ADM-042 | Detalle de categoría oculta | P1 | 200 sin relaciones |
| CP-BE-ADM-043 | Cliente en los dos detalles | P0 | 403 |

## Perfil y detalle de pago (2026-12-29, unitarios)

| ID | Título | Prio | Resultado esperado |
|---|---|---|---|
| CP-BE-ADM-044 | Staff existente sin email o nombre | P2 | se completan con `userinfo` sin pisar lo guardado |
| CP-BE-ADM-045 | Detalle de un pago inexistente | P2 | 404 |

## Actor de las escrituras de staff (2026-12-29)

E2E en `test/e2e-real/admin-emisor.e2e-real-spec.ts`, con token del emisor externo. Prioridad P1.

| ID | Título | Pasos | Resultado esperado |
|---|---|---|---|
| CP-BE-ADM-050 | Actualizar un rol registra al staff | crear y actualizar un rol | `lastChangedBy` y `audit_logs.changedBy` = referenceId del staff |
| CP-BE-ADM-051 | Asignar roles y permisos registra al staff | asignar un rol y un permiso a un usuario | `assignedBy` y `createdBy` = referenceId del staff |
| CP-BE-ADM-052 | El historial resuelve al staff | suspender y reactivar un profesional, leer `status-history` | actor con referenceId, nombre y email del staff |

## Buscador de profesionales y arranque con migraciones (2026-12-31)

| ID | Título | Prio | Resultado esperado |
|---|---|---|---|
| CP-BE-ADM-060 | Buscar profesionales por nombre, correo o documento | P1 | cada palabra coincide en algún campo; incluye suspendidos |
| CP-BE-ADM-061 | Listar sin filtros | P2 | todos los estados, más recientes primero |
| CP-BE-ADM-062 | `GET /admin/professionals` exige permiso | P0 | solo `professionals:read` o `admin:all` |
| CP-BE-ADM-063 | El listado no filtra datos de más | P1 | sin teléfono ni tarifas |
| CP-BE-ADM-064 | Buscar usuarios por correo con `name` | P1 | `name` coincide también con el correo |
| CP-BE-ADM-065 | Alta, edición y baja de categorías quedan auditadas con actor e IP | P1 | las escrituras pasan por el cliente auditado (`src/modules/categories-db/services/categories-db.service.spec.ts`) |
| CP-BE-OPS-001 | Migrar al arrancar (`RUN_MIGRATIONS_ON_START=true`) | P0 | aplica migraciones y levanta la app |
| CP-BE-OPS-002 | Fallo de migración | P0 | el contenedor sale con código distinto de 0 sin levantar la app |

