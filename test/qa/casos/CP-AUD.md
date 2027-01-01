# CP-AUD — Actor de auditoría (`audit_logs`)

Trazabilidad: `openspec/decisions.md`, "Actor de auditoría". Precondiciones e2e: stack local con la migración
`20270101120000_audit_actor_from_request` y el seed.

## E2E (`test/e2e-real/auditoria-actor.e2e-real-spec.ts`)

| ID | Título | Prio | Resultado esperado |
|---|---|---|---|
| CP-BE-AUD-001 | Alta, cambios y baja por distintas personas | P0 | `changed_by` = quien hizo cada petición, con IP |
| CP-BE-AUD-002 | Proceso sin petición después de una persona | P0 | No hereda el actor anterior; `last_changed_by` queda en NULL |
| CP-BE-AUD-003 | La sentencia declara otro actor | P1 | Se respeta |
| CP-BE-AUD-004 | Usuario sin rol de staff | P0 | Queda como actor de sus propios cambios |

## Unitarios

| ID | Título | Prio | Automatizado en |
|---|---|---|---|
| CP-BE-AUD-005 | El actor sale solo de la sesión verificada (staff o usuario) | P0 | `src/modules/auth/staff/request-audit.interceptor.spec.ts` |
