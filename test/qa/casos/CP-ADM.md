# Casos de prueba — Administración y emisor de staff (CP-BE-ADM)

Trazabilidad: `openspec/decisions.md`, "Dos emisores". Precondiciones e2e: stack local con la migración de
`staff_members` y el seed; el emisor externo es un JWKS que levanta el propio test.

## Unitarios

| ID | Título | Prio | Resultado esperado | Automatizado en |
|---|---|---|---|---|
| CP-BE-ADM-001..004 | Verifica firma, emisor, audiencia, tipo, algoritmo, nivel y permisos del token externo | P0 | solo el token que cumple todo se acepta | `src/modules/auth/staff/guardian-token.verifier.spec.ts` |
| CP-BE-ADM-005..009 | Decide el emisor aceptado según la ruta | P0 | 401 / 403 / principal de staff | `src/modules/auth/staff/admin-auth.guard.spec.ts` |
| CP-BE-ADM-010 | Ninguna ruta admin declarada queda sin autenticar | P0 | 401 sin token en todas | `src/modules/auth/staff/admin-routes.spec.ts` |
| CP-BE-ADM-011 | Fija el actor de auditoría del staff | P1 | actor = referenceId | `src/modules/auth/staff/admin-audit.interceptor.spec.ts` |
| CP-BE-ADM-012..014 | Alta just-in-time sin duplicados | P0 | una sola fila; P2002 relee | `src/modules/staff-members-db/services/staff-members-db.service.spec.ts` |
| CP-BE-ADM-015 | Las transacciones explícitas conservan atomicidad con actor | P1 | variables fijadas dentro de la transacción | `src/core/database/services/prisma-audit-transaction.spec.ts` |
| CP-BE-ADM-016 | El módulo de staff resuelve sus dependencias | P1 | emisor apagado sin configuración | `src/modules/auth/staff/staff-auth.module.spec.ts` |

## E2E (`test/e2e-real/admin-emisor.e2e-real-spec.ts`)

| ID | Título | Prio | Resultado esperado |
|---|---|---|---|
| CP-BE-ADM-020 | Token externo válido entra a /admin | P0 | 200 |
| CP-BE-ADM-021 | aud, iss, alg, typ, acr, permissions, vencimiento o kid incorrectos | P0 | 401 |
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
