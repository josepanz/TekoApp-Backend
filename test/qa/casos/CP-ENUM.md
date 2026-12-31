# CP-ENUM — Anti enumeración de cuentas (Backend)

Especificación según `openspec/ecosystem/qa-doc-standard.md` §2. Trazabilidad general: AUTH-1 y
`openspec/decisions.md` ("las rutas públicas de cuenta no revelan si un correo existe").

## Unitarios

| ID | Qué verifica | Prioridad | Automatizado en |
|---|---|---|---|
| CP-BE-ENUM-001..002 | Cupo por dirección y contador de intentos sin credencial (Redis) | P0 | `src/modules/email/services/email-quota.service.spec.ts`, `src/modules/auth/repositories/login-attempts.repository.spec.ts` |
| CP-BE-ENUM-003 | Login, contraseña expirada y estados solo con contraseña correcta | P0 | `src/modules/auth/services/auth.service.spec.ts` |
| CP-BE-ENUM-004 | Envíos en segundo plano y 401 de cuenta sin contraseña | P0 | `src/api/auth/services/auth-api.service.spec.ts` |
| CP-BE-ENUM-005 | Registro con correo existente: aviso, sin tocar la cuenta; contraseña débil antes de consultar | P0 | `src/modules/onboarding/services/onboarding.service.spec.ts` |
| CP-BE-ENUM-006 | Sin verificar no se abre sesión, no se renueva ni se cambia la contraseña expirada | P0 | `auth.service.spec.ts`, `auth-token.service.spec.ts`, `auth-api.service.spec.ts` |

## E2E real

Precondiciones de todos: `pnpm e2e:up` + `pnpm e2e:seed`; cliente público (`X-Client-Id`); usuarios nuevos por API;
correos leídos de MailHog. Pasos: los del test, que es el procedimiento de referencia. Datos: correos
aleatorios `@e2e.tekoapp.local`. Automatizados en `test/e2e-real/auth-enumeration.e2e-real-spec.ts`.
Las comparaciones ignoran `timestamp`, `lockedUntil` y `retryAfter`.

| ID | Título | Tipo | Prioridad | Resultado esperado |
|---|---|---|---|---|
| CP-BE-ENUM-010 | `send-*` responde 202 idéntico y solo envía a la cuenta existente | e2e | P0 | Status y cuerpo iguales; un correo a la cuenta real y ninguno al inexistente |
| CP-BE-ENUM-011 | Superado el cupo por dirección | e2e | P0 | 202 en todos los pedidos; los correos de más se descartan |
| CP-BE-ENUM-012 | `GET /auth/verification-status` | e2e | P0 | 404 (ruta eliminada) |
| CP-BE-ENUM-013 | Login: inexistente, sin contraseña y contraseña incorrecta | e2e | P0 | Mismo 401 `INVALID_CREDENTIALS`; la cuenta sin contraseña recibe el link |
| CP-BE-ENUM-014 | Bloqueo temporal con correo inexistente | e2e | P0 | Misma secuencia 401, 401, 401, 429, 429 y `Retry-After` que una cuenta real |
| CP-BE-ENUM-015 | Cuenta bloqueada por un administrador | e2e | P0 | Contraseña mala: 401 genérico; correcta: `USER_BLOCKED` |
| CP-BE-ENUM-016 | `change-expired-password` con fallos de identificación | e2e | P0 | Mismo 401 |
| CP-BE-ENUM-017 | Registro con un correo ya registrado | e2e | P0 | Mismo 202; la contraseña anterior sigue siendo la válida; aviso al dueño |
| CP-BE-ENUM-018 | Registro con contraseña débil | e2e | P0 | Mismo 400 y no se crea la cuenta |
| CP-BE-ENUM-019 | Aviso de registro con `x-lang: en` | e2e | P0 | Correo en inglés |
| CP-BE-ENUM-020 | Correo sin verificar con la contraseña correcta | e2e | P0 | Mismo 401 que un inexistente; se reenvía la verificación |
| CP-BE-ENUM-021 | Registrar y probar la contraseña, con correo nuevo y con cuenta | e2e | P0 | Misma secuencia 401, 401, 401, 429, 429, contando un intento previo al registro |
| CP-BE-ENUM-022 | Contraseña correcta repetida sin verificar | e2e | P0 | Bloquea como un fallo; al verificar el correo se puede entrar |
| CP-BE-ENUM-023 | Contraseña expirada y refresh sin verificar | e2e | P0 | 401 en ambos |
| CP-BE-ENUM-024 | Recuperar o crear la contraseña por link en una cuenta sin verificar | e2e | P0 | Queda `ACTIVE`, entra con la contraseña nueva y la de quien la registró deja de servir |

La igualdad de tiempos no se automatiza: depende del host. Se apoya en que el envío ocurre después de
responder y en que los caminos sin cuenta ejecutan un bcrypt equivalente.
