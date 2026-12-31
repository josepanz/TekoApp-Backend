# CP-M2M — Clientes de máquina de guardian, reglas de email y JWT propios

Especificación según `openspec/ecosystem/qa-doc-standard.md` §2. Trazabilidad general:
`openspec/decisions.md` "Clientes de máquina con guardian".

## E2E real

Precondiciones de todos: `pnpm e2e:up` (crea en el guardian local los clientes de máquina y el ruleset
`tekoapp-registro`). Pasos: los del test, que es el procedimiento de referencia.

| ID | Título | Tipo | Prioridad | Resultado esperado | Automatizado en |
|---|---|---|---|---|---|
| CP-BE-M2M-001 | Token de máquina del BFF | e2e | P0 | 200 | `client-auth.e2e-real-spec.ts` |
| CP-BE-M2M-002 | Sin identificación, Basic o token falso | e2e | P0 | 401 | `client-auth.e2e-real-spec.ts` |
| CP-BE-M2M-003 | Firma alterada | e2e | P0 | 401 | `client-auth.e2e-real-spec.ts` |
| CP-BE-M2M-004 | Audiencia ajena | e2e | P0 | 401 | `client-auth.e2e-real-spec.ts` |
| CP-BE-M2M-005 | Sin el scope de la ruta | e2e | P0 | 403 | `client-auth.e2e-real-spec.ts` |
| CP-BE-M2M-006 | Cliente público de la lista y fuera de ella | e2e | P0 | 200 / 401 | `client-auth.e2e-real-spec.ts` |
| CP-BE-M2M-007 | Token de usuario como token de cliente | e2e | P0 | 401 | `client-auth.e2e-real-spec.ts` |
| CP-BE-M2M-008 | Token vencido | e2e | P0 | 401 | `client-auth.e2e-real-spec.ts` |
| CP-BE-M2M-009 | IP reenviada con y sin `tekoapp:ip.forward` | e2e | P0 | Solo se registra la IP declarada con el scope | `client-auth.e2e-real-spec.ts` |
| CP-BE-M2M-015 | Cliente fuera de `TRUSTED_CLIENT_IDS` (también para la IP) | e2e | P0 | 401; la IP declarada se ignora | `client-auth.e2e-real-spec.ts` |
| CP-BE-EML-001 | Alta permitida y rechazada en `enforce` | e2e | P0 | Misma respuesta; la rechazada no crea cuenta | `email-rules.e2e-real-spec.ts` |
| CP-BE-EML-002 | Cambio a un email rechazado | e2e | P1 | 422 `EMAIL_NOT_ALLOWED` | `email-rules.e2e-real-spec.ts` |
| CP-BE-EML-003 | Modo `shadow` | e2e | P1 | La cuenta se crea | `email-rules.e2e-real-spec.ts` |
| CP-BE-EML-004 | Guardian inaccesible | e2e | P0 | El alta se completa; un token de máquina responde 503 | `email-rules.e2e-real-spec.ts` |

## Unitarios

| ID | Qué verifica | Prioridad | Automatizado en |
|---|---|---|---|
| CP-BE-M2M-010 | Claims, firma, emisor, audiencia, tipo, tenant y lista de confianza del token de cliente | P0 | `src/modules/auth/client/client-token.verifier.spec.ts` |
| CP-BE-M2M-011 | JWKS cacheado que sobrevive a un emisor dormido | P0 | `src/modules/auth/client/jwks-key-resolver.spec.ts` |
| CP-BE-M2M-012 | Guard y decoradores (scope, cliente público, falla cerrada) | P0 | `src/modules/auth/client/client-auth.guard.spec.ts` |
| CP-BE-M2M-013 | Configuración nueva y STARTTLS | P1 | `src/core/config/client-auth-config.spec.ts` |
| CP-BE-M2M-014 | Emisor, audiencia y algoritmo de los JWT propios | P0 | `src/common/helpers/crypto-helpers.spec.ts` |
| CP-BE-EML-005 | Modos, falla abierta y logs sin email | P1 | `src/modules/email-rules/services/email-rules.service.spec.ts` |
