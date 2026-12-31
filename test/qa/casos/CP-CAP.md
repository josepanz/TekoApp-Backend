# CP-CAP — Captcha en las rutas públicas de cuenta (Backend)

Especificación según `openspec/ecosystem/qa-doc-standard.md` §2. Trazabilidad general: AUTH-1 y
`openspec/decisions.md` ("Captcha en las rutas públicas de cuenta").

## Unitarios

| ID | Qué verifica | Prioridad | Automatizado en |
|---|---|---|---|
| CP-BE-CAP-001..007 | Llamada a `siteverify`: datos enviados, token mal formado, rechazo, acción, hostname, fallos del verificador y timeout | P0 | `src/modules/captcha/services/captcha.service.spec.ts` |
| CP-BE-CAP-008 | Configuración pública sin secretos y nula con el captcha apagado | P1 | `src/modules/captcha/services/captcha.service.spec.ts` |
| CP-BE-CAP-009..013 | Guard según el modo: `off`, `enforce` (403/503) y `shadow` sin token en los logs | P0 | `src/modules/captcha/guards/captcha.guard.spec.ts` |
| CP-BE-CAP-014..016 | Validación de las variables al arrancar, solo con el captcha activo | P1 | `src/core/config/env-validation.spec.ts` |
| CP-BE-CAP-017 | El controller publica la configuración | P2 | `src/api/auth/controllers/auth-api.controller.spec.ts` |

## E2E real

Precondiciones de todos: `pnpm e2e:up` + `pnpm e2e:seed`; cliente público (`X-Client-Id`); `siteverify` falso en
127.0.0.1 que levanta el propio test (nunca guardian ni otro servicio remoto). Pasos: los del test,
que es el procedimiento de referencia. Datos: fixture `cliente_a` y correos aleatorios
`@e2e.tekoapp.local`. Automatizados en `test/e2e-real/auth-captcha.e2e-real-spec.ts`.

| ID | Título | Tipo | Prioridad | Resultado esperado |
|---|---|---|---|---|
| CP-BE-CAP-020 | `GET /auth/captcha-config` con `enforce` | e2e | P1 | Modo, sitekey, issuer y acciones; sin secreto; 401 sin cliente identificado |
| CP-BE-CAP-021 | Login sin token, con token rechazado o de otra acción | e2e | P0 | Mismo 403 `CAPTCHA_REQUIRED` |
| CP-BE-CAP-022 | Login con token válido y reintento con el mismo token | e2e | P0 | 200; el verificador recibe secreto e IP; el reintento da 403 |
| CP-BE-CAP-023 | Correo existente e inexistente | e2e | P0 | Misma respuesta |
| CP-BE-CAP-024 | `send-password-reset`, `send-verification` y `send-create-password` | e2e | P0 | 403 sin token o con otra acción; 202 con `reset` / `email` |
| CP-BE-CAP-025 | Registro sin token y con token | e2e | P0 | 403 sin crear la cuenta; 202 y cuenta creada |
| CP-BE-CAP-026 | `change-expired-password` | e2e | P0 | 403 sin token; con token `login` sigue el flujo normal |
| CP-BE-CAP-027 | Token sin cliente identificado | e2e | P0 | 401 y el verificador no se consulta |
| CP-BE-CAP-028 | Verificador con 500 o sin respuesta | e2e | P0 | 503 `CAPTCHA_UNAVAILABLE` |
| CP-BE-CAP-029 | Preflight CORS con `X-Captcha-Token` | e2e | P1 | La cabecera está permitida |
| CP-BE-CAP-030 | `shadow` sin token y con token rechazado | e2e | P0 | 200 en ambos |
| CP-BE-CAP-031 | `shadow` con el verificador colgado | e2e | P0 | 200 |
| CP-BE-CAP-032 | `off` | e2e | P0 | Sin llamadas al verificador; `siteKey` e `issuer` null |

## Captcha de acciones con sesión (`payment`, `service_create`)

Cada acción tiene su modo (`CAPTCHA_PAYMENT_MODE`, `CAPTCHA_SERVICE_CREATE_MODE`), independiente de
`CAPTCHA_MODE`. Sin declararlo queda en `shadow` si hay claves y en `off` si faltan.

| ID | Qué verifica | Tipo | Prioridad | Automatizado en |
|---|---|---|---|---|
| CP-BE-CAP-040 | Las acciones con sesión usan su modo; las de cuenta, el general; con una acción activa se publica la sitekey | unitaria | P0 | `src/modules/captcha/services/captcha.service.spec.ts` |
| CP-BE-CAP-041 | `enforce` en una acción exige las claves aunque `CAPTCHA_MODE` esté apagado; un modo inválido no arranca | unitaria | P1 | `src/core/config/env-validation.spec.ts` |
| CP-BE-CAP-042 | Sin declarar el modo: `shadow` con claves y `off` sin ellas | unitaria | P1 | `src/core/config/env-validation.spec.ts` |
| CP-BE-CAP-043 | La primera sesión de checkout de un pago propio recién creado no pide otro token (ventana de 5 minutos) | unitaria | P0 | `src/api/payments/guards/checkout-session-captcha.guard.spec.ts` |
| CP-BE-CAP-044 | Pago ajeno, viejo, con sesión previa o inexistente: la sesión pide token | unitaria | P0 | `src/api/payments/guards/checkout-session-captcha.guard.spec.ts` |
| CP-BE-CAP-045 | `POST /services` y `POST /payments` en `enforce`: sin token o con el de otra acción 403; con el propio responde la validación del body | e2e | P0 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` |
