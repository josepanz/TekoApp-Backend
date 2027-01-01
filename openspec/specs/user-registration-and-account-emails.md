# Spec: Registro de usuarios y emails transaccionales de cuenta

Ver también: `TekoApp-Frontend-Web/openspec/specs/user-registration-and-account-recovery.md`,
`TekoApp-Frontend-Mobile/openspec/specs/user-registration-and-account-recovery.md`.

## Objetivo

Cerrar la brecha real encontrada 2026-08-25: el backend YA tiene la mayor parte del backend de
registro/recuperación de cuenta implementado (`POST /onboarding`, `PUT /auth/forgot-password`,
`POST /auth/email/verify`, etc.), pero **ningún cliente (Web ni Mobile) tiene pantallas que lo
consuman** — hoy no existe ninguna forma de que un usuario nuevo se registre, verifique su email,
recupere su contraseña, o reciba un correo de bienvenida/comprobante desde ninguno de los 2
frontends. Esta spec (a) documenta el contrato real ya existente para que Web/Mobile lo consuman
sin adivinar, y (b) agrega los 3 gaps reales de backend: email de bienvenida, comprobantes de pago
por correo, y notificaciones de eventos de servicio por correo.

## Alcance

**Incluye**:
- Documentar el contrato real de `POST /onboarding`, `PUT /auth/forgot-password`,
  `POST /auth/create-password`, `POST /auth/email/verify` y los 3
  endpoints `POST /auth/email/send-*` — todos YA IMPLEMENTADOS, sin cambios de contrato en esta
  fase salvo lo listado en "Gaps a cerrar".
- `EmailTypeEnum.WELCOME` — email de bienvenida nuevo, disparado tras verificación exitosa (no en
  el registro mismo — ver "Riesgos/límites").
- Cablear `EmailTypeEnum.PAYMENT_RECEIPT` (ya existe en el enum, sin ningún caller hoy —
  confirmado grepeando `sendEmailByType` en todo `src/`) — disparar tras un pago exitoso.
- `EmailTypeEnum.SERVICE_STATUS_UPDATE` (nuevo) — aviso por correo en los mismos eventos que ya
  disparan notificación push/in-app (`modules/notifications`): servicio aceptado, servicio
  iniciado, servicio completado, servicio cancelado.

**No incluye**: ningún cambio a `POST /onboarding`/`PUT /auth/forgot-password`/etc. (ya
funcionan); no incluye un proveedor de email nuevo (sigue siendo nodemailer, ya configurado); no
incluye SMS.

## Contrato existente (documentado, no reimplementado)

| Endpoint | Guard | DTO / query | Qué hace |
|---|---|---|---|
| `POST /onboarding` | `ClientAuthGuard` (cliente identificado, pre-login) | `OnboardingUserRequestDTO { firstName, lastName, email, phoneNumber, password, confirmPassword, acceptTerms }` — `password`/`confirmPassword` cifrados RSA-OAEP, mismo mecanismo que login | 202 `{ accepted, message }`. Correo nuevo: crea `Users` en `PENDING_VERIFICATION` y credenciales, envía `VERIFICATION`. Correo registrado: no toca la cuenta y envía `REGISTRATION_ATTEMPT` al dueño |
| `POST /auth/email/send-verification` | `ClientAuthGuard` | `EmailSendRequestDTO { email }` | 202 `{ accepted, message }` siempre; envía después de responder si la cuenta existe |
| `POST /auth/email/verify` | `ClientAuthGuard` (pre-login) | `VerifyEmailDTO { token }` | Consume el link de verificación y activa al usuario pendiente |
| `POST /auth/email/send-password-reset` | `ClientAuthGuard` | `EmailSendRequestDTO { email }` | Igual que `send-verification`, con el email de recuperación |
| `PUT /auth/forgot-password` | `ClientAuthGuard` (pre-login) | `ForgotUserPasswordDTO { token, encryptedNewPassword, encryptedConfirmPassword }` | Aplica la nueva contraseña — `token` es el JWT temporal del email, `encrypted*` cifrados RSA-OAEP |
| `POST /auth/create-password` | `ClientAuthGuard` (pre-login) | `CreatePasswordDTO` | Flujo de invitación (usuario pre-creado por staff, crea su propia contraseña) |
| `POST /auth/email/send-create-password` | `ClientAuthGuard` | `EmailSendRequestDTO { email }` | Igual que `send-verification`, con el email para crear contraseña |

El login exige el correo verificado; sin verificar responde el 401 genérico y reenvía la verificación.

`GET /auth/verification-status` se eliminó (ningún cliente lo consumía y delataba cuentas).

### Contrato de los links de correo

`FRONTEND_URL` es la base (sin barra final; default `http://localhost:3001`).

| Correo | URL | La pantalla llama (identificando la aplicación cliente) | Vigencia |
|---|---|---|---|
| Verificación | `<FRONTEND_URL>/auth/verify-email/confirm?token=<token>` | `POST /auth/email/verify` `{ token }` | `LINK_TTL_EMAIL_VERIFICATION` (24h) |
| Recuperar contraseña | `<FRONTEND_URL>/auth/reset-password?token=<token>` | `PUT /auth/forgot-password` `{ token, encryptedNewPassword, encryptedConfirmPassword }` | `LINK_TTL_PASSWORD_RESET` (1h) |
| Crear contraseña | `<FRONTEND_URL>/auth/set-password?token=<token>` | `POST /auth/create-password` `{ token, encryptedPassword }` | `LINK_TTL_PASSWORD_CREATE` (24h) |

- Ningún link lleva el correo ni otros datos del usuario. `create-password` acepta `email` como campo
  opcional (clientes previos): si viene, debe ser el del link.
- `token` es opaco para el cliente: se reenvía tal cual, no se decodifica (puede ser JWT o 43
  caracteres base64url).
- Un solo uso; pedir otro correo del mismo tipo invalida el anterior. Éxito: 200 (201 en crear
  contraseña). Token inválido, usado, vencido o de otro tipo: 401, y la pantalla ofrece reenviar
  (`POST /auth/email/send-verification`, `send-password-reset` o `send-create-password`).
- Completar `forgot-password` o `create-password` también verifica el correo.
- La verificación responde 200 aunque el usuario ya estuviera verificado, si el link sigue vigente.
- La Web llama a través de su BFF: `auth/email/verify` debe estar en las rutas que envían el token de máquina.
- Las 3 pantallas todavía no existen en Web ni en Mobile.

## Gaps a cerrar (Tareas de esta fase)

1. **`EmailTypeEnum.WELCOME`** — nuevo template + trigger. Se dispara en el mismo punto donde el
   `UserStatus` pasa de `PENDING_VERIFICATION` a `ACTIVE` (dentro de `verifyEmail()` en
   `AuthApiService`, después de persistir el cambio de estado) — nunca en el registro mismo, para
   no darle la bienvenida a alguien que nunca confirmó ser dueño de ese email.
2. **`EmailTypeEnum.PAYMENT_RECEIPT` cableado** — el enum existe pero no tiene ningún caller hoy.
   Disparar desde el punto donde un pago pasa a estado exitoso (`modules/payments`, ver el mismo
   hook que ya usa la notificación push `payment_received`) — incluir en el template: monto,
   servicio, fecha, profesional/cliente contraparte.
3. **`EmailTypeEnum.SERVICE_STATUS_UPDATE`** (nuevo) — email en los mismos eventos que ya generan
   notificación push/in-app hoy (`service_accepted`, `service_rejected`, `service_completed` —
   ver `NotificationTypeEnum` en `modules/notifications`). Reusar el mismo punto de disparo que la
   notificación push existente, no duplicar la lógica de "cuándo" — solo agregar el canal email al
   lado del canal push ya existente para esos 3 eventos puntuales.

## Qué es parametrizable/configurable

- Qué eventos de servicio disparan email (lista de `NotificationTypeEnum` que además de push
  dispara email) — vive como config en `core/config`, no hardcodeado disperso en `services.service.ts`.
- Los 3 templates nuevos/cableados van al mismo mecanismo de templates ya usado por
  `VERIFICATION`/`FORGOT_PASSWORD`/`CREATE_PASSWORD` — no se introduce un motor de templates
  nuevo.

## Casos de error

- `PAYMENT_RECEIPT`/`SERVICE_STATUS_UPDATE`/`WELCOME` fallando al enviar (SMTP caído, etc.) nunca
  debe hacer fallar la operación de negocio que lo dispara (pago exitoso, cambio de estado de
  servicio, verificación de email) — mismo criterio best-effort que ya usa el resto de
  `modules/email` (confirmar el manejo de errores actual antes de replicarlo, no asumido).

## Fuera de alcance de esta spec

- Cambiar el contrato de `POST /onboarding`/`PUT /auth/forgot-password`/`POST /auth/create-password`
  (ya funcionan, se documentan tal cual).
- SMS, cualquier proveedor de email nuevo, preferencias de usuario para desactivar estos emails
  (backlog futuro si se pide).

## Riesgos / límites explícitos

- El nombre de ruta emailado (`/auth/verify-email/confirm`, `/auth/reset-password`) vive hoy
  dentro de los templates de `modules/email` (no en esta spec) — verificar que coincida
  exactamente con lo que implementa `TekoApp-Frontend-Web` al llegar a esa fase, un desalineamiento
  ahí rompe el link del email en silencio (sin error visible hasta que un usuario real lo clickea).

## Captcha

Con `CAPTCHA_MODE=enforce`, el registro y los `send-*` exigen la cabecera `X-Captcha-Token`
(acciones `register`, `reset` y `email`): 403 `CAPTCHA_REQUIRED` o 503 `CAPTCHA_UNAVAILABLE`. Los
clientes leen `GET /v1/auth/captcha-config` y piden un token nuevo en cada intento. Ver
`openspec/decisions.md`.
