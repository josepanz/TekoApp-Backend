# CP-MFA — Verificación en dos pasos (TOTP y códigos de recuperación)

Especificación según `openspec/ecosystem/qa-doc-standard.md` §2. Trazabilidad general: AUTH-2.

## Unitarios

| ID | Qué verifica | Prioridad | Automatizado en |
|---|---|---|---|
| CP-BE-MFA-001..004 | Vectores del RFC 6238, base32, ventana de ±1 paso y rechazo de pasos ya usados | P0 | `src/modules/auth/helpers/totp.helper.spec.ts` |
| CP-BE-MFA-005..006 | AES-256-GCM (IV aleatorio, texto o etiqueta alterados) y códigos de recuperación con HMAC normalizado | P0 | `src/modules/auth/helpers/mfa-crypto.helper.spec.ts` |
| CP-BE-MFA-007 | Alta, confirmación, verificación, regeneración y 503 sin clave | P0 | `src/modules/auth/services/mfa.service.spec.ts` |
| CP-BE-MFA-008 | El login con MFA no emite tokens; desafío, intentos, bloqueo y usuario bloqueado entre pasos | P0 | `src/modules/auth/services/auth.service.spec.ts` |
| CP-BE-MFA-009 | Desafío en Redis (token sin guardar en claro, consumo único) y contador de fallos | P0 | `src/modules/auth/repositories/mfa-challenge.repository.spec.ts`, `mfa-throttle.repository.spec.ts` |
| CP-BE-MFA-010 | Escrituras condicionales y transaccionales | P0 | `src/modules/user-mfa-db/services/user-mfa-db.service.spec.ts` |
| CP-BE-MFA-011 | Administración propia: contraseña en el alta, cierre de las demás sesiones al activar, 429, mismo 400 al desactivar y avisos por correo | P0 | `src/api/auth/services/auth-mfa-api.service.spec.ts`, `auth-api.service.spec.ts`, `src/modules/email/services/email.service.spec.ts` |
| CP-BE-MFA-012 | Rutas con sesión vigente y cookies solo al completar el segundo factor | P0 | `src/api/auth/controllers/auth-mfa-api.controller.spec.ts`, `auth-api.controller.spec.ts` |
| CP-BE-MFA-013 | El código TOTP, el secreto y los códigos de recuperación no llegan a los logs | P0 | `src/common/helpers/log-redaction.helper.spec.ts` |

## E2E real

Precondiciones de todos: `pnpm e2e:up` + `pnpm e2e:seed`; cliente público (`X-Client-Id`); usuario nuevo por caso. Los
códigos TOTP se generan en el test a partir del secreto que devuelve el alta. Pasos: los del test, que
es el procedimiento de referencia. Automatizados en `test/e2e-real/auth-mfa.e2e-real-spec.ts`.

| ID | Título | Tipo | Prioridad | Resultado esperado |
|---|---|---|---|---|
| CP-BE-MFA-020 | Login sin MFA | e2e | P0 | Misma respuesta de siempre (`login`, `accessToken` y cookies) |
| CP-BE-MFA-021 | Alta (con contraseña) y confirmación | e2e | P0 | Secreto cifrado; 400 con código malo; 10 códigos; 409 si ya está activo o no hay alta; correo |
| CP-BE-MFA-022 | Login con MFA | e2e | P0 | `{mfaRequired, mfaToken}`, sin cookies ni sesión nueva |
| CP-BE-MFA-023 | TOTP válido y reutilización | e2e | P0 | Sesión con user agent e IP; desafío reutilizado vence; código repetido se rechaza |
| CP-BE-MFA-024 | Códigos incorrectos | e2e | P0 | 4 `MFA_INVALID_CODE`, luego `MFA_CHALLENGE_EXPIRED` y login bloqueado (429) |
| CP-BE-MFA-025 | Repetir la contraseña entre intentos | e2e | P0 | No reinicia el contador; solo vale el último desafío |
| CP-BE-MFA-026 | Ninguno o ambos factores | e2e | P1 | 400 |
| CP-BE-MFA-027 | Código de recuperación | e2e | P0 | Un solo uso, sin distinguir mayúsculas ni guion; correo y `audit_logs` |
| CP-BE-MFA-028 | Regenerar códigos | e2e | P0 | Solo con TOTP; los anteriores dejan de valer |
| CP-BE-MFA-029 | Desactivar | e2e | P0 | Mismo 400 con contraseña o código malos; 204; login normal; correo |
| CP-BE-MFA-030 | Fallos al administrar | e2e | P0 | 429 `MFA_TOO_MANY_ATTEMPTS` con `Retry-After` |
| CP-BE-MFA-031 | Sin `MFA_ENCRYPTION_KEY` | e2e | P0 | La app arranca; 503 `MFA_UNAVAILABLE`; una cuenta con MFA no entra sin segundo factor |
| CP-BE-MFA-032 | Alta sin contraseña o con una incorrecta | e2e | P0 | 400 sin crear el secreto (`MFA_INVALID_CREDENTIALS` si es incorrecta); a los 5 fallos 429 |
| CP-BE-MFA-033 | Sesiones al activar | e2e | P0 | Las demás no se renuevan ni administran el MFA; la actual sigue |

## Soporte y rotación de clave

| ID | Título | Nivel | Prio | Resultado esperado |
|---|---|---|---|---|
| CP-BE-MFA-040..044 | Restablecimiento por soporte: actor y motivo, 404, sin MFA, cuenta propia y cuenta de staff | unitaria | P0 | `users-mfa-support.service.spec.ts` |
| CP-BE-MFA-045 | Restablecimiento de punta a punta | e2e | P0 | 403 sin permiso; 204; sesiones cerradas; `audit_logs` con actor y motivo; correo en el idioma del usuario |
| CP-BE-MFA-046 | Rotación de `MFA_ENCRYPTION_KEY` | e2e | P0 | Con la clave anterior configurada entran TOTP y códigos; el recifrado es idempotente; sin la anterior el TOTP sigue valiendo |

