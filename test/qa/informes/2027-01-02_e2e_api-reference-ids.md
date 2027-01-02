# Informe de ejecución QA — E2E real (smoke) — refactor/api-reference-ids

| Campo | Valor |
|---|---|
| Fecha y hora | 2027-01-02 16:16 |
| Repo | TekoApp-Backend |
| Rama | `refactor/api-reference-ids` |
| Commit | `859a3c4` |
| Entorno | compose e2e (docker-compose.e2e.yml, .env.e2e), Node v22.16.0, Docker 29.6.2, build dfc4efb |
| Comando | `pnpm qa:e2e` |
| Ejecutor | ejecución local automatizada |

## 1. Resumen

| Suites | Casos | Pasaron | Fallaron | Omitidos | Duración |
|---|---|---|---|---|---|
| 35 (0 con fallo) | 644 | 644 | 0 | 0 | 15 min 17 s |

## 2. Resultados por caso

| Caso CP | Suite | Caso (it) | Estado |
|---|---|---|---|
| CP-BE-ADM-020 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) un token válido del emisor externo entra a /admin | passed |
| CP-BE-ADM-021 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) rechaza con 401 audiencia, emisor, alg, typ, acr, permissions, vencimiento y kid incorrectos | passed |
| CP-BE-ADM-022 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) con permiso insuficiente responde 403 | passed |
| CP-BE-ADM-032 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) el permiso escrito como lo emite el emisor externo abre la ruta que lo exige | passed |
| CP-BE-ADM-033 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) el 401 informa si el token venció o si es inválido | passed |
| CP-BE-ADM-035 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) ver pagos no alcanza para reembolsar ni confirmar reembolsos | passed |
| CP-BE-ADM-036 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) el alta de un staff sin email en el token lo completa desde userinfo | passed |
| CP-BE-ADM-023 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) en transición, un token de cliente en /admin responde 403 | passed |
| CP-BE-ADM-024 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) un token del emisor externo en una ruta de usuario responde 401 | passed |
| CP-BE-ADM-025 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) da de alta al staff una sola vez aunque las primeras requests sean simultáneas | passed |
| CP-BE-ADM-026 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) un staff deshabilitado recibe 403 | passed |
| CP-BE-ADM-027 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) el actor de una escritura de staff es StaffMembers.referenceId | passed |
| CP-BE-ADM-028 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) en transición, el JWT propio de un usuario con permisos de staff entra a /admin | passed |
| CP-BE-ADM-029 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) ninguna ruta registrada bajo /admin responde sin token algo distinto de 401 | passed |
| CP-BE-ADM-030 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) tampoco entra un cliente cambiando mayúsculas en la URL | passed |
| CP-BE-ADM-034 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) si las claves del emisor no responden devuelve 503, no 401 | passed |
| CP-BE-ADM-050 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) actualizar un rol registra como actor al staff | passed |
| CP-BE-ADM-051 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) asignar roles y permisos a un usuario registra como actor al staff | passed |
| CP-BE-ADM-052 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) el historial de estados resuelve al staff que suspendió y reactivó | passed |
| CP-BE-ADM-031 | `test/e2e-real/admin-emisor.e2e-real-spec.ts` | Dos emisores en /admin (e2e real) con la transición apagada el JWT propio responde 401 en /admin (staff y cliente) | passed |
| CP-BE-ADM-040 | `test/e2e-real/admin-lecturas.e2e-real-spec.ts` | Lecturas de staff (e2e real) el detalle de un pago trae partes, saldo reembolsable y reembolsos | passed |
| CP-BE-ADM-041 | `test/e2e-real/admin-lecturas.e2e-real-spec.ts` | Lecturas de staff (e2e real) un pago inexistente responde 404 y las rutas literales siguen resolviendo | passed |
| CP-BE-ADM-042 | `test/e2e-real/admin-lecturas.e2e-real-spec.ts` | Lecturas de staff (e2e real) el staff ve el detalle de una categoría oculta | passed |
| CP-BE-ADM-043 | `test/e2e-real/admin-lecturas.e2e-real-spec.ts` | Lecturas de staff (e2e real) un cliente no accede a ninguno de los dos detalles | passed |
| - | `test/e2e-real/auditoria-actor.e2e-real-spec.ts` | Actor de auditoría (e2e real) CP-BE-AUD-001: alta, cambio y baja registran a quien hizo cada petición, con IP | passed |
| - | `test/e2e-real/auditoria-actor.e2e-real-spec.ts` | Actor de auditoría (e2e real) CP-BE-AUD-002: un proceso de sistema no hereda el actor anterior | passed |
| - | `test/e2e-real/auditoria-actor.e2e-real-spec.ts` | Actor de auditoría (e2e real) CP-BE-AUD-003: el actor que la sentencia declara se respeta | passed |
| - | `test/e2e-real/auditoria-actor.e2e-real-spec.ts` | Actor de auditoría (e2e real) CP-BE-AUD-004: un usuario sin rol de staff queda como actor de sus propios cambios | passed |
| CP-BE-CAP-020 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) publica la configuración solo a un cliente autenticado | passed |
| CP-BE-CAP-021 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) login sin token, con token inválido o de otra acción: el mismo 403 | passed |
| CP-BE-CAP-022 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) login con token válido abre sesión y el token no se reutiliza | passed |
| CP-BE-CAP-023 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) sin token responde igual exista o no el correo | passed |
| CP-BE-CAP-024 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) auth/email/send-password-reset exige la acción reset | passed |
| CP-BE-CAP-024 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) auth/email/send-verification exige la acción email | passed |
| CP-BE-CAP-024 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) auth/email/send-create-password exige la acción email | passed |
| CP-BE-CAP-025 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) registro: sin token no crea la cuenta y con token sí | passed |
| CP-BE-CAP-024 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) change-expired-password exige la acción login | passed |
| CP-BE-CAP-027 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) sin credenciales de cliente responde 401 y no consulta al verificador | passed |
| CP-BE-CAP-028 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) responde 503 si el verificador falla (error) | passed |
| CP-BE-CAP-028 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) responde 503 si el verificador falla (hang) | passed |
| CP-BE-CAP-029 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo enforce (e2e real) permite la cabecera del token en el preflight de CORS | passed |
| CP-BE-CAP-030 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo shadow (e2e real) verifica pero no bloquea, con token malo o ausente | passed |
| CP-BE-CAP-031 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha en modo shadow (e2e real) deja pasar si el verificador no responde | passed |
| CP-BE-CAP-032 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha apagado (e2e real) no verifica nada y publica la configuración vacía | passed |
| CP-BE-CAP-045 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha de acciones con sesión, con las cuentas apagadas (e2e real) POST /services exige el token de su acción | passed |
| CP-BE-CAP-045 | `test/e2e-real/auth-captcha.e2e-real-spec.ts` | Captcha de acciones con sesión, con las cuentas apagadas (e2e real) POST /payments exige el token de su acción | passed |
| CP-BE-ENUM-010 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) POST /auth/email/send-* send-verification responde 202 idéntico y solo envía a la cuenta existente | passed |
| CP-BE-ENUM-010 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) POST /auth/email/send-* send-create-password responde 202 idéntico y solo envía a la cuenta existente | passed |
| CP-BE-ENUM-010 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) POST /auth/email/send-* send-password-reset responde 202 idéntico y solo envía a la cuenta existente | passed |
| CP-BE-ENUM-011 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) POST /auth/email/send-* superado el cupo por dirección sigue respondiendo 202 y descarta el correo | passed |
| CP-BE-ENUM-012 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) POST /auth/email/send-* GET /auth/verification-status ya no existe | passed |
| CP-BE-ENUM-013 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) POST /auth/login inexistente, sin credencial y contraseña incorrecta reciben el mismo 401 | passed |
| CP-BE-ENUM-014 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) POST /auth/login el bloqueo temporal se dispara igual con un correo inexistente | passed |
| CP-BE-ENUM-015 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) POST /auth/login el estado BLOCKED solo se informa con la contraseña correcta | passed |
| CP-BE-ENUM-020 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) correo sin verificar con la contraseña correcta responde como un correo inexistente y reenvía la verificación | passed |
| CP-BE-ENUM-021 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) correo sin verificar registrar y probar la contraseña no distingue un correo nuevo de uno con cuenta | passed |
| CP-BE-ENUM-022 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) correo sin verificar la contraseña correcta de una cuenta sin verificar cuenta para el bloqueo y verificar la libera | passed |
| CP-BE-ENUM-024 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) correo sin verificar recuperar la contraseña por link verifica el correo y anula la contraseña de quien registró | passed |
| CP-BE-ENUM-024 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) correo sin verificar crear la contraseña por link verifica el correo y anula la contraseña de quien registró | passed |
| CP-BE-ENUM-023 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) correo sin verificar no deja cambiar la contraseña expirada ni renovar una sesión | passed |
| CP-BE-ENUM-016 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) PUT /auth/change-expired-password todos los fallos de identificación responden el mismo 401 | passed |
| CP-BE-ENUM-017 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) POST /onboarding un correo ya registrado recibe la misma respuesta, sin tocar la cuenta y con aviso al dueño | passed |
| CP-BE-ENUM-018 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) POST /onboarding una contraseña débil falla igual con correo nuevo o registrado y no crea la cuenta | passed |
| CP-BE-ENUM-019 | `test/e2e-real/auth-enumeration.e2e-real-spec.ts` | Anti enumeración de cuentas (e2e real) POST /onboarding el aviso respeta el idioma del pedido | passed |
| CP-BE-AUTH-061 | `test/e2e-real/auth-links.e2e-real-spec.ts` | Tipos de token y links de un solo uso (e2e real) GET /auth/me?access_token=<válido> sin header -> 401 | passed |
| CP-BE-AUTH-062 | `test/e2e-real/auth-links.e2e-real-spec.ts` | Tipos de token y links de un solo uso (e2e real) un token de otro tipo no sirve para crear ni para recuperar la contraseña (401) | passed |
| CP-BE-AUTH-063 | `test/e2e-real/auth-links.e2e-real-spec.ts` | Tipos de token y links de un solo uso (e2e real) un link jwt se usa una sola vez y uno nuevo invalida al anterior | passed |
| CP-BE-AUTH-063 | `test/e2e-real/auth-links.e2e-real-spec.ts` | Tipos de token y links de un solo uso (e2e real) un link opaque se usa una sola vez y uno nuevo invalida al anterior | passed |
| CP-BE-AUTH-067 | `test/e2e-real/auth-links.e2e-real-spec.ts` | Tipos de token y links de un solo uso (e2e real) el link de verificación activa al usuario, una sola vez y sin sesión | passed |
| CP-BE-AUTH-068 | `test/e2e-real/auth-links.e2e-real-spec.ts` | Tipos de token y links de un solo uso (e2e real) ya no se puede verificar el correo solo con la sesión (404) | passed |
| CP-BE-AUTH-070 | `test/e2e-real/auth-links.e2e-real-spec.ts` | Tipos de token y links de un solo uso (e2e real) crea la contraseña solo con el link, sin el correo en el pedido | passed |
| CP-BE-AUTH-064 | `test/e2e-real/auth-links.e2e-real-spec.ts` | Tipos de token y links de un solo uso (e2e real) un link de otro usuario o expirado -> 401 | passed |
| - | `test/e2e-real/auth-mfa-soporte.e2e-real-spec.ts` | Soporte y rotación de MFA (e2e real) CP-BE-MFA-045: soporte restablece el MFA, cierra sesiones, audita y avisa | passed |
| - | `test/e2e-real/auth-mfa-soporte.e2e-real-spec.ts` | Soporte y rotación de MFA (e2e real) CP-BE-MFA-046: rotar la clave no deja a nadie afuera y el recifrado es idempotente | passed |
| CP-BE-MFA-020 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) el login de una cuenta sin MFA no cambia | passed |
| CP-BE-MFA-021 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) da de alta, confirma con un código y entrega los códigos una sola vez | passed |
| CP-BE-MFA-032 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) el alta exige la contraseña y los fallos cuentan para el 429 | passed |
| CP-BE-MFA-033 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) activar el MFA cierra las demás sesiones y conserva la actual | passed |
| CP-BE-MFA-022 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) con MFA el login devuelve solo el desafío y no crea sesión | passed |
| CP-BE-MFA-023 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) un TOTP válido abre la sesión; el desafío y el código no se reutilizan | passed |
| CP-BE-MFA-024 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) los códigos incorrectos agotan el desafío y bloquean el login | passed |
| CP-BE-MFA-025 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) repetir la contraseña no reinicia el contador ni deja dos desafíos vigentes | passed |
| CP-BE-MFA-026 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) pide exactamente un segundo factor | passed |
| CP-BE-MFA-027 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) un código de recuperación sirve una sola vez, avisa y queda auditado | passed |
| CP-BE-MFA-028 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) regenerar los códigos exige TOTP e invalida los anteriores | passed |
| CP-BE-MFA-029 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) desactivar exige contraseña y código, y el login vuelve a ser normal | passed |
| CP-BE-MFA-030 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA TOTP (e2e real) cinco fallos al administrar el MFA responden 429 | passed |
| CP-BE-MFA-031 | `test/e2e-real/auth-mfa.e2e-real-spec.ts` | MFA sin MFA_ENCRYPTION_KEY (e2e real) arranca, el login normal funciona y el MFA responde 503 sin saltarse el segundo factor | passed |
| CP-BE-AUTH-035 | `test/e2e-real/auth-rate-limit.e2e-real-spec.ts` | M1 Auth - rate limit (multiplicador = 1) el 6º intento de login tras 5 fallidos -> 429 (incluso con credenciales válidas) | passed |
| CP-BE-ERR-006 | `test/e2e-real/auth-rate-limit.e2e-real-spec.ts` | M1 Auth - rate limit (multiplicador = 1) DEF-BE-005: el 429 debe usar el envelope {success:false,error:{code,message}} | passed |
| CP-BE-SES-020 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) login crea la sesión y el refresh rota la cookie sin extender la sesión | passed |
| CP-BE-SES-021 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) reusar el refresh rotado fuera de la gracia da 401 y revoca la sesión | passed |
| CP-BE-SES-022 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) dos refresh en paralelo responden bien y solo uno rota | passed |
| CP-BE-SES-023 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) cambiar la contraseña revoca todas las sesiones del usuario | passed |
| CP-BE-SES-024 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) logout revoca la sesión con motivo LOGOUT | passed |
| CP-BE-SES-025 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) un refresh sin sid se rechaza y no abre ninguna sesión | passed |
| CP-BE-SES-026 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) una sesión revocada en la base no vuelve a emitir tokens | passed |
| CP-BE-SES-040 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) listar y cerrar sesiones lista las sesiones propias, marca la actual y no expone la familia ni hashes | passed |
| CP-BE-SES-041 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) listar y cerrar sesiones cierra una sesión propia: 204, sale de la lista y no se puede renovar | passed |
| CP-BE-SES-045 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) listar y cerrar sesiones el access token de un dispositivo cerrado ya no puede administrar sesiones | passed |
| CP-BE-SES-042 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) listar y cerrar sesiones responde el mismo 404 para inexistente, ajena, ya cerrada o vencida | passed |
| CP-BE-SES-043 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) listar y cerrar sesiones revoke-others cierra las demás y conserva la actual | passed |
| CP-BE-SES-044 | `test/e2e-real/auth-sessions.e2e-real-spec.ts` | Sesiones y rotación de refresh (e2e real) listar y cerrar sesiones un access token sin sid sigue funcionando y revoke-others responde 409 | passed |
| CP-BE-AUTH-007 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Registro POST /onboarding registra un usuario nuevo (202) que entra al verificar su correo | passed |
| CP-BE-AUTH-008 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Registro POST /onboarding un email duplicado responde igual que uno nuevo (202) | passed |
| CP-BE-AUTH-009 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Registro POST /onboarding rechaza passwords que no coinciden con 400 | passed |
| CP-BE-AUTH-010 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Registro POST /onboarding DEF-BE-001: body inválido debe responder 400/422 | passed |
| CP-BE-AUTH-011 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Registro POST /onboarding un usuario recién registrado no puede iniciar sesión hasta verificar su correo | passed |
| CP-BE-AUTH-012 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Login password incorrecta -> 401 | passed |
| CP-BE-AUTH-013 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Login DEF-BE-003: email inexistente debe dar 401 como la password incorrecta | passed |
| CP-BE-AUTH-014 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Login DEF-BE-001: login con body vacío debe dar 400/422 | passed |
| CP-BE-AUTH-015 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Login reutilizar un nonce no permite un segundo login | passed |
| CP-BE-AUTH-016 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Login el login emite cookies httpOnly accessToken y refreshToken | passed |
| CP-BE-AUTH-017 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Login el BFF con token de máquina de guardian también puede autenticar | passed |
| CP-BE-AUTH-018 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) /auth/scope refleja permisos reales por fixture admin: rol ADMIN y admin:all | passed |
| CP-BE-AUTH-019 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) /auth/scope refleja permisos reales por fixture cliente_a: sin roles ni permisos administrativos | passed |
| CP-BE-AUTH-020 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) /auth/scope refleja permisos reales por fixture compliance: rol COMPLIANCE con permisos legales y sin admin:all | passed |
| CP-BE-AUTH-021 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + cliente identificado) refresh válido devuelve un accessToken utilizable | passed |
| CP-BE-AUTH-022 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + cliente identificado) refresh con cookie basura -> 401 | passed |
| CP-BE-AUTH-023 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + cliente identificado) refresh sin cookie -> 401 | passed |
| CP-BE-AUTH-024 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + cliente identificado) refresh expirado (firmado con la clave real) -> 401 | passed |
| CP-BE-AUTH-025 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + cliente identificado) refresh firmado con otra clave -> 401 | passed |
| CP-BE-AUTH-026 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + cliente identificado) DEF-BE-004: el 401 de refresh debe llamarse "Unauthorized" en error.error | passed |
| CP-BE-AUTH-027 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + cliente identificado) DEF-BE-006: logout revoca el refresh; refresh posterior -> 401 en envelope uniforme | passed |
| CP-BE-AUTH-036 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + cliente identificado) DEF-BE-006: un segundo logout con el mismo refresh es idempotente (204) | passed |
| CP-BE-AUTH-037 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + cliente identificado) DEF-BE-006: logout solo revoca ese refresh; otra sesión del mismo usuario sigue válida | passed |
| CP-BE-AUTH-038 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + cliente identificado) DEF-BE-006: logout sin cookie, con cookie basura o sin cliente identificado -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login public-key sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login nonce sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login login sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login onboarding sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login refresh-token sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login forgot-password sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login create-password sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login change-expired-password sin Authorization -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login public-key con un token de cliente falso -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login nonce con un token de cliente falso -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login login con un token de cliente falso -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login onboarding con un token de cliente falso -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login refresh-token con un token de cliente falso -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login forgot-password con un token de cliente falso -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login create-password con un token de cliente falso -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login change-expired-password con un token de cliente falso -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login public-key con un cliente público desconocido -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login nonce con un cliente público desconocido -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login login con un cliente público desconocido -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login onboarding con un cliente público desconocido -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login refresh-token con un cliente público desconocido -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login forgot-password con un cliente público desconocido -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login create-password con un cliente público desconocido -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login change-expired-password con un cliente público desconocido -> 401 | passed |
| CP-BE-AUTH-031 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) cliente identificado inválido o ausente en endpoints pre-login Authorization con formato Bearer del usuario en una ruta previa a la sesión -> 401 | passed |
| CP-BE-AUTH-032 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización cliente_a: GET /admin/ai-disclosures -> 403 | passed |
| CP-BE-AUTH-032 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización cliente_a: GET /admin/audit-logs -> 403 | passed |
| CP-BE-AUTH-032 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización cliente_a: GET /admin/users -> 403 | passed |
| CP-BE-AUTH-032 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización cliente_a: GET /admin/legal/document-versions -> 403 | passed |
| CP-BE-AUTH-032 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización cliente_a: POST /admin/professionals/1/verify -> 403 | passed |
| CP-BE-AUTH-032 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización cliente_a: POST /admin/professionals/1/suspend -> 403 | passed |
| CP-BE-AUTH-033 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización pro_aprobado sin permiso no puede verify/suspend de professionals (403) | passed |
| CP-BE-AUTH-033 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización compliance sin permiso no puede verify/suspend de professionals (403) | passed |
| CP-BE-AUTH-034 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización token ausente, malformado o de otra clave -> 401 en endpoint protegido | passed |
| CP-BE-AUTH-036 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance accede a GET /admin/legal/consents (200) | passed |
| CP-BE-AUTH-036 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance accede a GET /admin/legal/content-consents (200) | passed |
| CP-BE-AUTH-036 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance accede a GET /admin/legal/document-versions (200) | passed |
| CP-BE-AUTH-036 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance accede a GET /admin/legal/retention-policies (200) | passed |
| CP-BE-AUTH-037 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance recibe 403 en endpoint admin ajeno GET /admin/users | passed |
| CP-BE-AUTH-037 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance recibe 403 en endpoint admin ajeno GET /admin/audit-logs | passed |
| CP-BE-AUTH-037 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance recibe 403 en endpoint admin ajeno GET /admin/ai-disclosures | passed |
| CP-BE-AUTH-038 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE cliente_a no accede a la auditoría de consentimientos (403) | passed |
| CP-BE-CMP-031 | `test/e2e-real/baja-anonimizacion.e2e-real-spec.ts` | Baja de cuenta: no queda PII (e2e real) cliente: se borran sus datos, direcciones, reseña, notificaciones, avatar y fotos | passed |
| CP-BE-CMP-032 | `test/e2e-real/baja-anonimizacion.e2e-real-spec.ts` | Baja de cuenta: no queda PII (e2e real) profesional: se borran documentos, portafolio y documentos de comercio | passed |
| CP-BE-CMP-033 | `test/e2e-real/baja-anonimizacion.e2e-real-spec.ts` | Baja de cuenta: no queda PII (e2e real) no borra un archivo ajeno que la cuenta eliminada mencionaba | passed |
| - | `test/e2e-real/borde-limites.e2e-real-spec.ts` | Borde de la API (e2e real) el healthcheck público no expone dependencias ni versión, y el detalle exige sesión | passed |
| - | `test/e2e-real/borde-limites.e2e-real-spec.ts` | Borde de la API (e2e real) un usuario común no puede encolar un email con texto libre -> 403 | passed |
| - | `test/e2e-real/borde-limites.e2e-real-spec.ts` | Borde de la API (e2e real) la IP reenviada solo cuenta con un token de cliente con ip.forward | passed |
| - | `test/e2e-real/borde-limites.e2e-real-spec.ts` | Borde de la API (e2e real) post admin/payments/00000000-0000-4000-8000-000000000000/refund responde 429 al pasar su cupo de 20 | passed |
| - | `test/e2e-real/borde-limites.e2e-real-spec.ts` | Borde de la API (e2e real) post uploads/image responde 429 al pasar su cupo de 10 | passed |
| - | `test/e2e-real/borde-limites.e2e-real-spec.ts` | Borde de la API (e2e real) get locations/nearby responde 429 al pasar su cupo de 30 | passed |
| - | `test/e2e-real/borde-limites.e2e-real-spec.ts` | Borde de la API (e2e real) superar el cupo de correos de una dirección sigue respondiendo 202 | passed |
| CP-BE-CAT-001 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías admin crea una categoría y aparece en el listado público (sin token) | passed |
| CP-BE-CAT-002 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías una categoría oculta (isVisible=false) no aparece en listados públicos ni por slug | passed |
| CP-BE-CAT-003 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías toggle-visibility oculta y vuelve a mostrar la categoría | passed |
| CP-BE-CAT-004 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías una categoría INACTIVE no aparece en el listado público | passed |
| CP-BE-CAT-005 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías admin actualiza una categoría (PATCH) y el cambio se refleja | passed |
| CP-BE-CAT-006 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías nombre duplicado -> 409 | passed |
| CP-BE-CAT-007 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías admin elimina una categoría sin relaciones: 204 y luego 404 | passed |
| CP-BE-CAT-008 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías subcategoría: se crea bajo un padre y aparece en /subcategories/:parentReferenceId; 3er nivel -> 400 | passed |
| CP-BE-CAT-009 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías mutaciones sin token -> 401; referenceId inexistente -> 404 | passed |
| CP-BE-CAT-010 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías cliente sin permiso admin (403 esperado) DEF-BE-002: cliente_a NO debe poder crear una categoría | passed |
| CP-BE-CAT-011 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías cliente sin permiso admin (403 esperado) DEF-BE-002: cliente_a NO debe poder editar una categoría | passed |
| CP-BE-CAT-012 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías cliente sin permiso admin (403 esperado) DEF-BE-002: cliente_a NO debe poder ocultar una categoría | passed |
| CP-BE-CAT-013 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías cliente sin permiso admin (403 esperado) DEF-BE-002: cliente_a NO debe poder cambiar el estado de una categoría | passed |
| CP-BE-CAT-014 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías cliente sin permiso admin (403 esperado) DEF-BE-002: cliente_a NO debe poder borrar una categoría | passed |
| CP-BE-CAT-015 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías DEF-BE-001: GET /categories/abc (o un id numérico viejo) debe dar 400/422 | passed |
| CP-BE-CAT-016 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías DEF-BE-008: GET /categories/:referenceId de una categoría oculta debe dar 404 como slug/listados | passed |
| CP-BE-CAT-016 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías DEF-BE-008: el admin sí ve la categoría oculta o inactiva por id; la visible la ve cualquiera | passed |
| CP-BE-CAT-017 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Service types GET /service-types es público y devuelve solo tipos activos del seed | passed |
| CP-BE-CAT-018 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Países, monedas e idiomas (públicos, sin guard) GET /countries (sin token) lista Paraguay con paginación | passed |
| CP-BE-CAT-019 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Países, monedas e idiomas (públicos, sin guard) GET /countries/:iso2 existente 200; inexistente 404; formato inválido 400 | passed |
| CP-BE-CAT-020 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Países, monedas e idiomas (públicos, sin guard) GET /currencies (sin token) incluye PYG sin decimales; /currencies/PYG 200; /ZZZ 404 | passed |
| CP-BE-CAT-021 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Países, monedas e idiomas (públicos, sin guard) GET /languages (sin token) incluye es y en; /languages/:code 200 y 404 | passed |
| CP-BE-CAT-022 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) ProfessionalDocumentTypes admin crea un tipo y un usuario autenticado lo ve en el listado | passed |
| CP-BE-CAT-023 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) ProfessionalDocumentTypes admin actualiza y desactiva un tipo (PATCH): deja de listarse | passed |
| CP-BE-CAT-024 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) ProfessionalDocumentTypes cliente_a recibe 403 al crear/editar; sin token 401; referenceId inexistente 404 | passed |
| CP-BE-CAT-025 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) ProfessionalDocumentTypes DEF-BE-010: código de tipo de documento duplicado debe dar 409 | passed |
| CP-BE-CAT-026 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) ProfessionalDocumentTypes DEF-BE-001: body inválido en alta de tipo de documento debe dar 400/422 | passed |
| CP-BE-CAT-027 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) TaxConfig / TipConfig sin fila -> fallback seguro GET /tax/config sin fila: impuesto deshabilitado, tasa 0 | passed |
| CP-BE-CAT-028 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) TaxConfig / TipConfig sin fila -> fallback seguro GET /tips/config sin fila: propinas habilitadas con 10/15/20, no obligatoria | passed |
| CP-BE-CAT-029 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) TaxConfig / TipConfig sin fila -> fallback seguro con una fila activa, /tax/config refleja la fila (y no el fallback) | passed |
| CP-BE-CAT-030 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) TaxConfig / TipConfig sin fila -> fallback seguro tax/tips config exigen autenticación (401 sin token) | passed |
| CP-BE-CAT-031 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Paginación: pageSize enorme DEF-BE-009: GET /countries?pageSize=100000 debe dar 400 (tope 100) | passed |
| CP-BE-CAT-032 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Paginación: pageSize enorme DEF-BE-009: GET /admin/users?pageSize=100000 (admin) debe dar 400 (tope 100) | passed |
| CP-BE-CAT-033 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Paginación: pageSize enorme DEF-BE-001: pageSize inválido (-1 / abc) debe dar 400/422 | passed |
| CP-BE-CAT-034 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías: paginación admin y nombre vacío DEF-BE-012: GET /admin/categories/all respeta page/pageSize y devuelve {data, pagination} | passed |
| CP-BE-CAT-035 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías: paginación admin y nombre vacío DEF-BE-013: POST /admin/categories con name vacío o solo espacios -> 400 | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | Clientes de las rutas previas a la sesión (e2e real) acepta el token de máquina del BFF | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | Clientes de las rutas previas a la sesión (e2e real) rechaza sin identificación, con Basic o con un token falso -> 401 | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | Clientes de las rutas previas a la sesión (e2e real) rechaza un token con la firma alterada -> 401 | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | Clientes de las rutas previas a la sesión (e2e real) rechaza un token emitido para otra audiencia -> 401 | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | Clientes de las rutas previas a la sesión (e2e real) rechaza un token sin el scope de la ruta -> 403 | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | Clientes de las rutas previas a la sesión (e2e real) rechaza un cliente fuera de la lista de confianza -> 401 | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | Clientes de las rutas previas a la sesión (e2e real) acepta un cliente público de la lista y rechaza el resto | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | Clientes de las rutas previas a la sesión (e2e real) un token de usuario no identifica a una aplicación -> 401 | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | Clientes de las rutas previas a la sesión (e2e real) rechaza un token vencido -> 401 | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | IP reenviada por un BFF (e2e real) usa la IP declarada con un token que tiene ip.forward | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | IP reenviada por un BFF (e2e real) ignora la IP declarada sin token | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | IP reenviada por un BFF (e2e real) ignora la IP declarada con un token falso | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | IP reenviada por un BFF (e2e real) ignora la IP declarada con un token sin ip.forward | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | IP reenviada por un BFF (e2e real) ignora la IP declarada con un token de un cliente fuera de la lista | passed |
| - | `test/e2e-real/client-auth.e2e-real-spec.ts` | IP reenviada por un BFF (e2e real) ignora la IP declarada con un token de otra audiencia | passed |
| CP-BE-PAY-069 | `test/e2e-real/cobros-profesional.e2e-real-spec.ts` | Cobros del profesional (e2e real) el profesional ve su cobro sin ningún dato del pagador | passed |
| CP-BE-PAY-070 | `test/e2e-real/cobros-profesional.e2e-real-spec.ts` | Cobros del profesional (e2e real) aísla los cobros: otro profesional 404, cliente 403, sin JWT 401 y /:id sigue siendo del pagador | passed |
| CP-BE-PAY-071 | `test/e2e-real/cobros-profesional.e2e-real-spec.ts` | Cobros del profesional (e2e real) avisa al pagador y al profesional con el referenceId del pago | passed |
| CP-BE-CMP-001 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Consentimientos legales sin token -> 401 en pendientes, aceptar, historial y revocación; un cliente en /admin/legal/* -> 403 | passed |
| CP-BE-CMP-002 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Consentimientos legales un usuario nuevo tiene versiones pendientes; aceptar una (201) la quita de pendientes y la deja en su historial | passed |
| CP-BE-CMP-003 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Consentimientos legales aceptar dos veces -> 409; versión inexistente -> 404; id no UUID -> 400 | passed |
| CP-BE-CMP-004 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Consentimientos legales el consentimiento pendiente bloquea la operación protegida (403 CONSENT_REQUIRED) y aceptarlo la habilita; el de otro usuario no cuenta | passed |
| CP-BE-CMP-005 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Consentimientos legales el historial es propio: no muestra los consentimientos de otro usuario | passed |
| CP-BE-CMP-006 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Consentimientos legales DEF-BE-076: revocar el consentimiento de contenido de otro usuario -> 403/404 y el consentimiento sigue vigente | passed |
| CP-BE-CMP-006 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Consentimientos legales DEF-BE-080: el dueño revoca su consentimiento de contenido (204, queda revocado); repetir o un id inexistente 404; id no UUID 400 | passed |
| CP-BE-CMP-006 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Consentimientos legales DEF-BE-080: con retención legal activa para el tipo de contenido no se puede revocar (409 LEGAL_HOLD_ACTIVE) | passed |
| CP-BE-CMP-007 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Consentimientos legales administración legal: el admin crea (201), lista y edita una versión; datos inválidos -> 400 con el campo | passed |
| CP-BE-CMP-008 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Consentimientos legales DEF-BE-072: crear contenido de usuario (servicio y calificación) exige USER_CONTENT_LIABILITY_DISCLAIMER; tras aceptarlo la creación pasa | passed |
| CP-BE-CMP-009 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Disclosure de contenido asistido por IA el dueño declara su descripción de servicio como asistida por IA; es visible para otros usuarios y queda en la auditoría admin | passed |
| CP-BE-CMP-036 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Disclosure de contenido asistido por IA la lectura de una declaración de IA devuelve solo los campos públicos; la auditoría admin incluye quién declaró | passed |
| CP-BE-CMP-010 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Disclosure de contenido asistido por IA IDOR: otro usuario no puede declarar ni retirar la declaración de un contenido ajeno (403); sin token 401 | passed |
| CP-BE-CMP-011 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Disclosure de contenido asistido por IA retirar la declaración (204) la quita; retirar otra vez 404; el GET de una entidad sin declaración devuelve vacío | passed |
| CP-BE-CMP-012 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Disclosure de contenido asistido por IA validación: tipo no declarable 400, entidad inexistente 404, UUID inválido 400, nota > 500 caracteres 400; declarar de nuevo es idempotente | passed |
| CP-BE-CMP-013 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Disclosure de contenido asistido por IA el profesional declara la descripción de su perfil (PROFESSIONAL_DESCRIPTION) y otro profesional no puede | passed |
| CP-BE-CMP-014 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización sin token -> 401 en solicitar y cancelar | passed |
| CP-BE-CMP-014 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización DEF-BE-077: una cuenta sin verificar (PENDING_VERIFICATION) que pide la baja se borra de inmediato (borrado lógico) y ya no puede entrar | passed |
| CP-BE-CMP-015 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización DEF-BE-079: solicitar (200, PENDING_DELETION con fecha de gracia) -> cancelar (200, ACTIVE) -> cancelar otra vez 400 DELETION_NOT_REQUESTED | passed |
| CP-BE-CMP-016 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización DEF-BE-079: durante la ventana de gracia el usuario puede iniciar sesión, usar su token y cancelar el pedido | passed |
| CP-BE-CMP-017 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización bloqueantes: un servicio activo (PENDING) impide la baja con 409 DELETION_BLOCKED y detalle ACTIVE_SERVICE; completado no bloquea | passed |
| CP-BE-CMP-018 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización bloqueantes: una disputa abierta impide la baja (OPEN_DISPUTE) y al resolverla se permite | passed |
| CP-BE-CMP-019 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización DEF-BE-079: pedido y cancelación de OTRO usuario no afectan a terceros: cada endpoint opera solo sobre el JWT | passed |
| CP-BE-CMP-020 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización DEF-BE-079: el job no toca a quien sigue dentro de la ventana de gracia ni a quien canceló | passed |
| CP-BE-CMP-021 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización anonimización completa de un cliente: el job vacía sus datos personales y la cuenta deja de existir para el login, el token y el refresh | passed |
| CP-BE-CMP-022 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización anonimización de un profesional: queda SUSPENDED e inactivo, sus documentos pierden la key de archivo y sale de las búsquedas | passed |
| CP-BE-CMP-023 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización DEF-BE-078: tras la anonimización el profesional queda fuera de nearby, offline y sin su última ubicación guardada | passed |
| CP-BE-CMP-024 | `test/e2e-real/cumplimiento.e2e-real-spec.ts` | M9 Cumplimiento (e2e real) Eliminación de cuenta: solicitar, cancelar, bloqueantes y anonimización las calificaciones de una cuenta eliminada muestran el nombre anonimizado y no el original | passed |
| CP-BE-EML-001 | `test/e2e-real/email-rules.e2e-real-spec.ts` | Reglas de email en modo enforce (e2e real) responde igual al alta permitida y a la rechazada, y solo crea la primera | passed |
| CP-BE-EML-002 | `test/e2e-real/email-rules.e2e-real-spec.ts` | Reglas de email en modo enforce (e2e real) el cambio a un correo rechazado responde 422 EMAIL_NOT_ALLOWED | passed |
| CP-BE-EML-003 | `test/e2e-real/email-rules.e2e-real-spec.ts` | Reglas de email en modo shadow (e2e real) registra la decisión pero crea la cuenta | passed |
| CP-BE-EML-004 | `test/e2e-real/email-rules.e2e-real-spec.ts` | Reglas de email con guardian inaccesible (e2e real) falla abierto: el alta se completa | passed |
| - | `test/e2e-real/email-rules.e2e-real-spec.ts` | Reglas de email con guardian inaccesible (e2e real) un token de máquina no se puede verificar sin claves -> 503 | passed |
| CP-BE-ERR-001 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 400 (onboarding con passwords distintas): envelope {success:false, error:{code,message,timestamp,path}} | passed |
| CP-BE-ERR-001 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 401 (endpoint protegido sin token): envelope {success:false, error:{code,message,timestamp,path}} | passed |
| CP-BE-ERR-001 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 403 (cliente en endpoint admin): envelope {success:false, error:{code,message,timestamp,path}} | passed |
| CP-BE-ERR-001 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 404 (categoría inexistente): envelope {success:false, error:{code,message,timestamp,path}} | passed |
| CP-BE-ERR-001 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 409 (profesional que se postula de nuevo): envelope {success:false, error:{code,message,timestamp,path}} | passed |
| CP-BE-ERR-007 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 401 (endpoint protegido sin token): error.error con el nombre HTTP | passed |
| CP-BE-ERR-007 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 403 (cliente en endpoint admin): error.error con el nombre HTTP | passed |
| CP-BE-ERR-007 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 404 (categoría inexistente): error.error con el nombre HTTP | passed |
| CP-BE-ERR-007 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 409 (profesional que se postula de nuevo): error.error con el nombre HTTP | passed |
| CP-BE-ERR-008 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) DEF-BE-007: el 400 debe incluir error.error "Bad Request" como el resto | passed |
| CP-BE-ERR-009 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) DEF-BE-001: un body inválido debe usar el mismo envelope de error | passed |
| CP-BE-ERR-010 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) S2-A05: JSON mal formado -> 400 sin stack ni rutas internas en la respuesta | passed |
| CP-BE-ERR-011 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) S2-A05: cabeceras de seguridad en las respuestas de la API | passed |
| CP-BE-IDOR-001 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Servicios my-services con rol profesional no devuelve servicios a quien no tiene perfil profesional | passed |
| CP-BE-IDOR-002 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Servicios el detalle de un servicio PENDING muestra a cada profesional solo su oferta; el cliente dueño ve todas | passed |
| CP-BE-IDOR-003 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Servicios una solicitud no acepta como foto un archivo de otro usuario ni una key con carpetas; la subida propia sí | passed |
| CP-BE-IDOR-004 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Servicios la bitácora no acepta fotos de la solicitud de otro cliente ni keys con carpetas; la subida propia sí | passed |
| CP-BE-IDOR-009 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Servicios el marketplace devuelve del cliente solo el nombre, la dirección reducida y coordenadas aproximadas; el dueño y el asignado ven todo | passed |
| CP-BE-IDOR-011 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Servicios ni el profesional asignado ni el cliente modifican los montos acordados después de aceptar (409 SERVICE_PRICE_LOCKED) | passed |
| CP-BE-IDOR-005 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Profesionales los servicios y estadísticas de un profesional solo los ven él y gestión; otro cliente u otro profesional 404; sin token 401 | passed |
| CP-BE-IDOR-010 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Profesionales el perfil y los listados de profesionales no exponen contacto, documento ni ubicación exacta; el propio profesional y admin sí | passed |
| CP-BE-IDOR-012 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Profesionales el filtro por zona responde igual para bordes dentro de la misma celda de la grilla | passed |
| CP-BE-IDOR-006 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Promociones validar o aplicar una promoción sobre la solicitud de otro cliente no la aplica ni registra uso | passed |
| CP-BE-IDOR-007 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Notificaciones no marca como leída ni borra la notificación de otro usuario; sin token 401 | passed |
| CP-BE-IDOR-008 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Notificaciones no borra el token de dispositivo de otro usuario; el dueño sí | passed |
| CP-BE-LOC-031 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) REST /locations: acceso anónimo, con otro usuario y validaciones sin token -> 401 en TODOS los endpoints de locations | passed |
| CP-BE-LOC-009 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) REST /locations: acceso anónimo, con otro usuario y validaciones un cliente sin perfil profesional no puede actualizar su ubicación ni cambiar el estado online (404) | passed |
| CP-BE-LOC-010 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) REST /locations: acceso anónimo, con otro usuario y validaciones validación de update: latitud/longitud fuera de rango o no numéricas y datos negativos -> 400 con el campo | passed |
| CP-BE-LOC-011 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) REST /locations: acceso anónimo, con otro usuario y validaciones nearby, area y distance validan sus parámetros (400) y online-count responde un entero | passed |
| CP-BE-LOC-012 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) REST /locations: acceso anónimo, con otro usuario y validaciones el profesional actualiza su ubicación (200) y nearby/area la devuelven APROXIMADA, nunca la exacta | passed |
| CP-BE-LOC-013 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) REST /locations: acceso anónimo, con otro usuario y validaciones un profesional que se pone offline desaparece de nearby | passed |
| CP-BE-LOC-014 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) REST /locations: acceso anónimo, con otro usuario y validaciones coordenada exacta: el propio profesional y el admin 200; un desconocido, otro profesional y un cliente sin servicio 403; id que no es UUID 400; inexistente 404 | passed |
| CP-BE-LOC-015 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) REST /locations: acceso anónimo, con otro usuario y validaciones la coordenada exacta la ve el cliente con servicio ACCEPTED/IN_PROGRESS y deja de verla al completarse | passed |
| CP-BE-LOC-016 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: autenticación del handshake sin token el servidor cierra el socket y no recibe difusiones | passed |
| - | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: autenticación del handshake con token basura el socket se cierra | passed |
| - | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: autenticación del handshake con token expirado el socket se cierra | passed |
| - | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: autenticación del handshake con firmado con otra clave (HS256 con secreto ajeno) el socket se cierra | passed |
| - | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: autenticación del handshake con alg=none el socket se cierra | passed |
| CP-BE-LOC-018 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: autenticación del handshake un token válido de profesional mantiene la conexión (por auth.token y por cabecera Authorization) | passed |
| CP-BE-LOC-019 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: autenticación del handshake DEF-BE-073: un refresh token o un token temporal NO sirven para abrir el WebSocket | passed |
| CP-BE-LOC-020 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: autenticación del handshake DEF-BE-073: un token válido de una cuenta bloqueada no abre el WebSocket | passed |
| CP-BE-LOC-021 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: difusión aproximada, sala exacta y latencia un cliente sin servicio recibe locationUpdated (aproximada) < 2 s y NUNCA exactLocationUpdated | passed |
| CP-BE-LOC-022 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: difusión aproximada, sala exacta y latencia un usuario sin el servicio asignado no puede suscribirse a la sala y no recibe la exacta | passed |
| CP-BE-LOC-023 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: difusión aproximada, sala exacta y latencia el cliente con servicio ACCEPTED se suscribe, recibe la exacta < 2 s y deja de recibirla al desuscribirse | passed |
| CP-BE-LOC-024 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: difusión aproximada, sala exacta y latencia el admin puede suscribirse a la sala de cualquier profesional | passed |
| CP-BE-LOC-025 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: difusión aproximada, sala exacta y latencia OBS-W4-02: un updateLocation emitido en el mismo instante de conectar ya se procesa con el profesional resuelto | passed |
| CP-BE-LOC-025 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: difusión aproximada, sala exacta y latencia OBS-W4-02: un handshake sin token o con token inválido se rechaza antes de conectar (connect_error) | passed |
| CP-BE-LOC-025 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: difusión aproximada, sala exacta y latencia subscribe con professionalReferenceId inválido o inexistente -> subscriptionError | passed |
| CP-BE-LOC-026 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: difusión aproximada, sala exacta y latencia un cliente (sin perfil profesional) no puede emitir updateLocation: recibe locationUpdateError y nadie recibe difusión | passed |
| CP-BE-LOC-027 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: difusión aproximada, sala exacta y latencia un professionalId enviado en el payload se ignora: solo se actualiza el profesional del JWT | passed |
| CP-BE-LOC-028 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: difusión aproximada, sala exacta y latencia DEF-BE-074: updateLocation por WebSocket valida el payload (latitud fuera de rango o no numérica no se guarda ni se difunde) | passed |
| CP-BE-LOC-029 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: difusión aproximada, sala exacta y latencia un profesional offline no difunde la posición global pero sí la exacta a su sala | passed |
| CP-BE-LOC-030 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) WebSocket /locations: difusión aproximada, sala exacta y latencia DEF-BE-075: al completarse el servicio el cliente deja de recibir la ubicación exacta aunque siga suscripto | passed |
| CP-BE-LOG-001 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) Bitácora del servicio (service-progress): consentimiento de foto e IDOR una entrada de texto no exige consentimiento; con foto y sin IMAGE_USAGE_CONSENT -> 403 CONSENT_REQUIRED; con consentimiento -> 201 | passed |
| CP-BE-LOG-002 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) Bitácora del servicio (service-progress): consentimiento de foto e IDOR IDOR: ni otro cliente, ni otro profesional, ni el cliente dueño crean entradas; leen solo las partes y el admin | passed |
| CP-BE-LOG-003 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) Bitácora del servicio (service-progress): consentimiento de foto e IDOR servicio inexistente 404; id no UUID 400; profesional sin asignar 403; servicio completado 409 al crear | passed |
| CP-BE-LOG-004 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) Bitácora del servicio (service-progress): consentimiento de foto e IDOR validación: sin nota ni foto 400; nota > 2000 caracteres 400; demasiadas fotos 400 | passed |
| CP-BE-LOG-005 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) Bitácora del servicio (service-progress): consentimiento de foto e IDOR borrar una entrada: solo su autor (otro 403); desconocida 404; después ya no se lista | passed |
| CP-BE-LOG-006 | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` | M8 Locations, WebSocket y bitácora (e2e real) Bitácora del servicio (service-progress): consentimiento de foto e IDOR el consentimiento de fotos de OTRO profesional no habilita al primero | passed |
| CP-BE-MKT-001 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz el cliente publica una solicitud: queda PENDING, sin profesional, con UUID público | passed |
| CP-BE-MKT-002 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz oferta del profesional -> el cliente la acepta -> ACCEPTED con el profesional asignado y la oferta ACCEPTED | passed |
| CP-BE-MKT-003 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz start (IN_PROGRESS) y complete (COMPLETED) por el profesional asignado, con startedAt/completedAt y finalAmount | passed |
| CP-BE-MKT-004 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz aceptación directa del profesional (POST /services/:id/accept) deja ACCEPTED con él asignado | passed |
| CP-BE-MKT-005 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz rechazar una oferta la deja REJECTED y el servicio sigue PENDING y abierto a otras ofertas | passed |
| CP-BE-MKT-040 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz DEF-BE-027 (descartado): el motivo al rechazar una oferta es opcional; sin motivo, motivo vacio o con motivo -> 200 REJECTED | passed |
| CP-BE-MKT-006 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz al aceptar una oferta, las demás ofertas pendientes pasan a REJECTED | passed |
| CP-BE-MKT-007 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz el profesional ve el servicio asignado en my-services?role=professional y el cliente en role=client | passed |
| CP-BE-MKT-008 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Cancelación el cliente cancela un servicio PENDING: CANCELLED con motivo y cancelledAt | passed |
| CP-BE-MKT-009 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Cancelación el cliente y el profesional asignado pueden cancelar un servicio ACCEPTED | passed |
| CP-BE-MKT-010 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Cancelación cancelar sin motivo -> 400; un tercero (cliente_b, otro profesional) -> 403 y el servicio no cambia | passed |
| CP-BE-MKT-011 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Cancelación DEF-BE-019: no se puede cancelar un servicio IN_PROGRESS, COMPLETED ni CANCELLED: 409 con envelope uniforme | passed |
| CP-BE-MKT-012 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas DEF-BE-019: completar sin iniciar -> 409 con envelope uniforme | passed |
| CP-BE-MKT-013 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas DEF-BE-019: iniciar un servicio ya iniciado, o aceptar uno no PENDING -> 409 | passed |
| CP-BE-MKT-014 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas iniciar un servicio PENDING (sin profesional asignado) -> 403/409, nunca avanza | passed |
| CP-BE-MKT-015 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas DEF-BE-019: enviar una oferta a un servicio que ya no está PENDING -> 409 | passed |
| CP-BE-MKT-016 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas DEF-BE-019: la oferta duplicada del mismo profesional -> 409 | passed |
| CP-BE-MKT-017 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas DEF-BE-020: una oferta ya aceptada no se puede rechazar después (la oferta y el servicio no quedan incoherentes) | passed |
| CP-BE-MKT-018 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas responder una oferta con un estado distinto de ACCEPTED/REJECTED -> 400 y no la modifica | passed |
| CP-BE-MKT-019 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas DEF-BE-019: PUT /services/:id: el dueño edita en PENDING; fuera de PENDING/ACCEPTED -> 409 | passed |
| CP-BE-MKT-020 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas ids inexistentes o mal formados -> 404 / 400 con envelope uniforme | passed |
| CP-BE-MKT-021 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas crear una solicitud con datos inválidos (sin título, coordenadas fuera de rango, categoría inexistente) -> 400/404 | passed |
| CP-BE-MKT-022 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Concurrencia: exactamente un ganador, el otro recibe 409 (x20) dos profesionales aceptan el mismo servicio en paralelo: 20/20 con un solo 2xx y un 409 | passed |
| CP-BE-MKT-023 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Concurrencia: exactamente un ganador, el otro recibe 409 (x20) el mismo profesional acepta dos veces en paralelo: 20/20 con un solo 2xx y un 409 | passed |
| CP-BE-MKT-024 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Concurrencia: exactamente un ganador, el otro recibe 409 (x20) el cliente acepta dos ofertas distintas en paralelo: 20/20 con un solo 200 y un 409, y una sola oferta ACCEPTED | passed |
| CP-BE-MKT-025 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) DEF-BE-021: cliente_b no puede ver el detalle de un servicio de cliente_a (403/404) | passed |
| CP-BE-MKT-026 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) DEF-BE-021: cliente_b no puede listar las ofertas de un servicio de cliente_a | passed |
| CP-BE-MKT-027 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) cliente_b no puede editar, cancelar ni responder ofertas de un servicio de cliente_a; el servicio no cambia | passed |
| CP-BE-MKT-028 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) my-services de cliente_b no incluye servicios de cliente_a | passed |
| CP-BE-MKT-029 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) un profesional no asignado no puede iniciar ni completar (403) y el estado no cambia | passed |
| CP-BE-MKT-030 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) un usuario sin perfil profesional no puede aceptar ni ofertar (403) | passed |
| CP-BE-MKT-031 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) DEF-BE-022: un profesional PENDING o SUSPENDIDO no puede aceptar ni ofertar (403) | passed |
| CP-BE-MKT-032 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) DEF-BE-021: GET /services (listado) no expone servicios ajenos a un cliente sin perfil profesional | passed |
| CP-BE-MKT-033 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) un profesional ve los servicios PENDING del marketplace (listado) y admin ve todo | passed |
| CP-BE-MKT-034 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) el profesional que ofertó no puede responder su propia oferta (solo el cliente dueño) | passed |
| CP-BE-MKT-035 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Alcance de /locations según el estado del servicio el cliente no ve la posición exacta del profesional mientras el servicio está PENDING; el propio profesional y admin sí | passed |
| CP-BE-MKT-036 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Alcance de /locations según el estado del servicio ACCEPTED e IN_PROGRESS autorizan al cliente del servicio; COMPLETED revoca; un tercero nunca | passed |
| CP-BE-MKT-037 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Alcance de /locations según el estado del servicio CANCELLED también revoca el acceso a la posición exacta | passed |
| CP-BE-MKT-038 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Alcance de /locations según el estado del servicio sin JWT /locations/professional/:professionalReferenceId -> 401 | passed |
| CP-BE-MKT-039 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Alcance de /locations según el estado del servicio DEF-BE-030: un profesional suspendido a mitad de servicio sigue visible (por referenceId) para su cliente con servicio ACCEPTED/IN_PROGRESS; terceros y quien perdio el vinculo reciben 404 | passed |
| CP-BE-ONB-001 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals un usuario registrado se postula y queda PENDING, no disponible | passed |
| CP-BE-ONB-002 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals DEF-BE-015: la doble postulación (USER_ALREADY_PROFESSIONAL) debe responder 409 | passed |
| CP-BE-ONB-003 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals una categoría inexistente se rechaza con 400 y mensaje claro | passed |
| CP-BE-ONB-004 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals body inválido (sin categoryReferenceId, tarifa negativa, descripción vacía) -> 400 con detalle por campo | passed |
| CP-BE-ONB-005 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals sin JWT -> 401 | passed |
| CP-BE-ONB-006 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals un usuario sin perfil profesional recibe 404 en GET /professionals/me | passed |
| CP-BE-ONB-034 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Visibilidad pública de postulantes DEF-BE-023: un cliente no puede ver el perfil de un postulante PENDING (por referenceId) | passed |
| CP-BE-ONB-035 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Visibilidad pública: listados de postulantes DEF-BE-023: el listado, la búsqueda por skills y los cercanos no devuelven postulantes PENDING a un cliente | passed |
| CP-BE-ONB-036 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Visibilidad pública: listados de postulantes DEF-BE-023: admin ve al postulante PENDING (lista, referenceId, services, stats) y el propio profesional se ve a sí mismo | passed |
| CP-BE-ONB-037 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Visibilidad pública: listados de postulantes DEF-BE-023: un profesional APPROVED sí es visible para el cliente; REJECTED y SUSPENDED dejan de serlo (referenceId y listado) | passed |
| CP-BE-ONB-007 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Consentimiento previo a subir documentos DEF-BE-014: las versiones legales activas aparecen como pendientes para un usuario nuevo | passed |
| CP-BE-ONB-008 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Consentimiento previo a subir documentos sin DATA_PROCESSING_CONSENT subir un documento da 403 CONSENT_REQUIRED; tras aceptarlo funciona | passed |
| CP-BE-ONB-009 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Consentimiento previo a subir documentos aceptar dos veces la misma versión -> 409 y deja de figurar como pendiente | passed |
| CP-BE-ONB-010 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión el listado propio muestra cada tipo aplicable sin documento al inicio | passed |
| CP-BE-ONB-011 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión la subida llega a MinIO: el URL presignado devuelve los mismos bytes | passed |
| CP-BE-ONB-012 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión rechaza archivo inválido: tipo no permitido, > 8 MB, sin archivo, tipo de documento desconocido o UUID inválido | passed |
| CP-BE-ONB-013 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión un usuario sin perfil profesional (con consentimiento) no puede subir documentos: 4xx, nunca 500 | passed |
| CP-BE-ONB-014 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión la cola de admin lista el documento PENDING con filtros y un usuario común recibe 403 | passed |
| CP-BE-ONB-015 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión rechazar sin motivo -> 400 con el campo rejectionReason y el documento sigue PENDING | passed |
| CP-BE-ONB-031 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión DEF-BE-016: rechazar con motivo vacío o solo espacios debe dar 400 y no cambiar el estado | passed |
| CP-BE-ONB-016 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión un usuario común no puede revisar (403); estado inválido 400, inexistente 404 y doble revisión 409 | passed |
| CP-BE-ONB-017 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión el rechazo con motivo se refleja en el listado propio y no verifica al profesional | passed |
| CP-BE-ONB-018 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión requiredDocumentsVerified se recalcula tras cada revisión: false con 1 de N aprobados, true con todos, estable al rechazar uno no requerido | passed |
| CP-BE-ONB-019 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión el endpoint público solo muestra documentos APROBADOS de tipos visibles al cliente | passed |
| CP-BE-ONB-020 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión expiración: el job vence el documento aprobado y recalcula requiredDocumentsVerified (run() invocado directo) | passed |
| CP-BE-ONB-021 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales sin permiso (cliente, el propio profesional postulado) verify y suspend -> 403 y el estado no cambia | passed |
| CP-BE-ONB-022 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales admin verifica: APPROVED + VERIFIED; admin rechaza: REJECTED; referenceId inexistente 404, id numérico 400; sin JWT 401 | passed |
| CP-BE-ONB-023 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales suspender exige motivo (400) y deja SUSPENDED/isActive=false | passed |
| CP-BE-ONB-038 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales DEF-BE-028: verify sobre un SUSPENDED o APPROVED responde 409 con envelope y no cambia el estado; sobre REJECTED sí (re-revision) | passed |
| CP-BE-ONB-039 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales DEF-BE-029: suspend sobre un SUSPENDED (o PENDING/REJECTED) responde 409 y conserva el motivo original | passed |
| CP-BE-ONB-032 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales DEF-BE-017: suspender con motivo solo espacios debe dar 400 y no suspender | passed |
| CP-BE-ONB-024 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales DEF-BE-018: GET /locations/nearby no debe dar 500 y un profesional suspendido desaparece de /locations/nearby y de la lista de disponibles | passed |
| CP-BE-ONB-040 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales reactivate: SUSPENDED -> APPROVED con motivo; vuelve a ser visible y queda como un APPROVED normal (isActive, no disponible hasta re-marcarse) | passed |
| CP-BE-ONB-041 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales reactivate sobre PENDING, REJECTED, APPROVED o ya reactivado -> 409 con envelope y no cambia el estado ni el motivo | passed |
| CP-BE-ONB-042 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales reactivate exige motivo (400 si falta, vacío o solo espacios), permiso (403), JWT (401) y existencia (404) | passed |
| CP-BE-ONB-044 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales auditoría: verify, suspend y reactivate registran actor (referenceId), estado anterior/nuevo, motivo, IP y user-agent en audit_logs | passed |
| CP-BE-ONB-045 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales rechazar exige motivo (400 si falta o está en blanco); verify sin nota no arrastra el motivo previo | passed |
| CP-BE-ONB-046 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales status-history: lista paginada de transiciones (más reciente primero) con actor, de->a, motivo, fecha, IP y user-agent | passed |
| CP-BE-ONB-047 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales status-history: pageSize > 100 -> 400, sin permiso 403, sin JWT 401, inexistente 404; una actualización sin cambio de estado no genera entrada | passed |
| CP-BE-ONB-043 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales reactivate con la cuenta del usuario no ACTIVE (bloqueada) -> 409 y sigue SUSPENDED | passed |
| CP-BE-ONB-025 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos subir al portafolio exige IMAGE_USAGE_CONSENT (403 CONSENT_REQUIRED) y con él queda PENDING y visible | passed |
| CP-BE-ONB-026 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos rechaza archivos que no son imagen (PDF) con 400 | passed |
| CP-BE-ONB-027 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos PENDING no aparece en el endpoint público; aprobado sí; ocultar (isVisible:false) lo saca; mostrar lo devuelve | passed |
| CP-BE-ONB-028 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos reordenar por sortOrder cambia el orden del listado propio y del público | passed |
| CP-BE-ONB-029 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos borrar quita el item del listado propio y del público; ajeno -> 403; ya borrado -> 404 | passed |
| CP-BE-ONB-033 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos DEF-BE-016: rechazar un item de portafolio con motivo vacío o solo espacios -> 400 y sigue PENDING | passed |
| CP-BE-ONB-030 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos la revisión de portafolio exige permiso y motivo al rechazar; un item rechazado no es público ni re-revisable | passed |
| CP-BE-PAY-001 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago alta, listado y detalle del método: pertenece al usuario y no se mezcla con otro usuario | passed |
| CP-BE-PAY-002 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago validación del alta: sin nombre, tipo o proveedor inválidos -> 400 | passed |
| CP-BE-PAY-003 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago cambiar el default deja un único default; el listado lo devuelve primero | passed |
| CP-BE-PAY-004 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago DEF-BE-044: baja de un método: 204 y deja de listarse; no se puede borrar el último activo (400); ajeno -> 404 | passed |
| CP-BE-PAY-005 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago un usuario no puede editar el método de otro (404) y la edición de nombre se refleja | passed |
| CP-BE-PAY-006 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago DEF-BE-033: dos altas simultáneas con isDefault=true dejan un único default (x20) | passed |
| CP-BE-PAY-007 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago DEF-BE-045: dos "set default" simultáneos sobre métodos distintos dejan un único default (x20) | passed |
| CP-BE-PAY-008 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago DEF-BE-044: dos altas simultáneas dejan ambos métodos activos; dos bajas simultáneas nunca dejan 0 activos (x20) | passed |
| CP-BE-PAY-009 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago pagar un servicio COMPLETED: 201 PENDING con montos coherentes (total = amount + fees + impuesto) | passed |
| CP-BE-PAY-054 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago DEF-BE-051: la comisión de plataforma (seed 5 = 5 %) sobre 100.000 es 5.000 y el total = amount + fee + 5.000 + tax | passed |
| CP-BE-PAY-010 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago DEF-BE-034: pagar un servicio PENDING (no completado) -> 409 y no se crea el pago | passed |
| CP-BE-PAY-011 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago validación: monto 0/negativo, UUID inválido, servicio o profesional inexistente -> 400/404 | passed |
| CP-BE-PAY-012 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago doble submit secuencial del mismo pago -> el segundo se rechaza (400) y queda un solo pago | passed |
| CP-BE-PAY-013 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago DEF-BE-035: doble submit simultáneo del mismo pago (no existe idempotency key) crea un solo cargo (x20) | passed |
| CP-BE-PAY-014 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago DEF-BE-036: nadie puede pagar el servicio de otro ni con un profesional que no lo prestó (403/400) | passed |
| CP-BE-PAY-015 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago DEF-BE-048: método guardado vencido -> 400 PAYMENT_METHOD_EXPIRED; tarjeta suelta vencida también; sin sesión -> 401 | passed |
| CP-BE-PAY-016 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago cancelar: el dueño cancela un PENDING (200 CANCELLED); otro usuario 403; ya cancelado -> 400 | passed |
| CP-BE-PAY-017 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Autorización (IDOR, dueño vs admin) GET /payments/:id: el dueño y admin lo ven; otro usuario 403/404; sin JWT 401; inexistente 404 | passed |
| CP-BE-PAY-018 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Autorización (IDOR, dueño vs admin) /payments/me solo devuelve lo propio; GET /admin/payments, summary, trends y export exigen permiso de auditoría | passed |
| CP-BE-PAY-019 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Autorización (IDOR, dueño vs admin) DEF-BE-037: PUT /payments/:id por un usuario que no es el dueño -> 403 y el pago no cambia | passed |
| CP-BE-PAY-053 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Inmutabilidad del dinero de un pago DEF-BE-050: editar amount, fee, total o moneda de un pago -> 409 PAYMENT_AMOUNT_IMMUTABLE y el pago no cambia; description sí se edita | passed |
| CP-BE-PAY-020 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos reembolsos parciales consecutivos hasta el total: PARTIAL_REFUNDED y al agotar REFUNDED; uno más -> 400 | passed |
| CP-BE-PAY-021 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos un reembolso por encima del total (o del saldo) -> 400 y no se modifica nada | passed |
| CP-BE-PAY-022 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos reembolso con monto inválido (0, negativo) o motivo inválido -> 400; pago PENDING no reembolsable -> 400; inexistente 404 | passed |
| CP-BE-PAY-023 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos un cliente sin permiso de auditoría no puede reembolsar (403), ni siquiera su propio pago | passed |
| CP-BE-PAY-024 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos DEF-BE-038: el staff (payments.audit:read) puede reembolsar el pago de un cliente | passed |
| CP-BE-PAY-025 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos reembolsos concurrentes que juntos superan el total: nunca se reembolsa de más (x20) | passed |
| CP-BE-PAY-026 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos reembolsos concurrentes que suman exactamente el total terminan REFUNDED con el total exacto (x20) | passed |
| CP-BE-PAY-027 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones promo válida: validar da el descuento correcto y aplicar registra el uso (currentUsage + 1) y deja el monto final | passed |
| CP-BE-PAY-028 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones promo vencida, futura, inactiva o inexistente: validar -> isValid=false y aplicar -> success=false sin consumir cupo | passed |
| CP-BE-PAY-029 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones promo sin cupo (maxUsage agotado) no es válida; con monto mínimo no alcanzado tampoco | passed |
| CP-BE-PAY-030 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones promo restringida a otro usuario o a otro tipo de usuario no es válida | passed |
| CP-BE-PAY-031 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones la misma promo dos veces por el mismo usuario (maxUsagePerUser=1): la segunda no aplica | passed |
| CP-BE-PAY-032 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-039: la misma promo aplicada dos veces en paralelo por el mismo usuario se consume una sola vez (x20) | passed |
| CP-BE-PAY-033 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones cupo global de 1 con dos usuarios en paralelo: exactamente uno gana y currentUsage nunca pasa de maxUsage (x20) | passed |
| CP-BE-PAY-034 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones redondeo: porcentaje con decimales se redondea a 2 decimales; el monto fijo no supera el monto y FREE_SERVICE da 100% | passed |
| CP-BE-PAY-035 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones el listado público /promotions/active solo trae promos vigentes (no vencidas ni inactivas) | passed |
| CP-BE-PAY-036 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-040: un usuario común no puede crear, editar ni desactivar promociones (403) | passed |
| CP-BE-PAY-037 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-041: el staff puede crear una promoción por API (el DTO y el modelo coinciden) | passed |
| CP-BE-PAY-038 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-049: las reglas del DTO se persisten y GET /promotions/:id las devuelve (categorías, servicios, primera compra, solo clientes) | passed |
| CP-BE-PAY-055 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-049: una categoría inexistente o isClientOnly + isProfessionalOnly se rechazan con 400 y no se crea la promo | passed |
| CP-BE-PAY-056 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-049: promo de categoría: sin serviceId -> inválida; servicio de otra categoría -> inválida; de la categoría -> válida | passed |
| CP-BE-PAY-057 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-049: promo de servicios específicos: solo aplica a esos servicios | passed |
| CP-BE-PAY-058 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-049: isClientOnly excluye al profesional aprobado; isProfessionalOnly lo exige (y excluye al cliente) | passed |
| CP-BE-PAY-059 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-049: isFirstTimeOnly vale para quien no compró ni usó promos; deja de valer tras un pago completado | passed |
| CP-BE-PAY-039 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Propinas propina PERCENTAGE: el monto se calcula server-side sobre el amount y queda en el pago | passed |
| CP-BE-PAY-040 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Propinas propina FREE con monto libre: 201; FIXED sin UI también se acepta por API (se documenta); duplicada -> 400 | passed |
| CP-BE-PAY-041 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Propinas validación de propina: porcentaje 0 o >100, monto 0, modo inválido -> 400; pago PENDING no elegible -> 400; ajeno -> 403 | passed |
| CP-BE-PAY-042 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Propinas DEF-BE-042: dos propinas simultáneas sobre el mismo pago: una 201 y la otra 4xx (nunca 500) (x20) | passed |
| CP-BE-PAY-043 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Propinas DEF-BE-043: GET /payments/:id/tip de un pago ajeno -> 403/404 | passed |
| CP-BE-PAY-044 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Propinas GET /tips/config devuelve la configuración con porcentajes sugeridos | passed |
| CP-BE-PAY-045 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago abrir una disputa: el cliente (y el profesional) del pago; queda OPEN; un tercero 403; pago PENDING 400; duplicada 409 | passed |
| CP-BE-PAY-046 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago IDOR: listar disputas del pago solo para las partes y staff; un tercero 403; el pro de otro pago 403 | passed |
| CP-BE-PAY-047 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago transiciones: OPEN -> claim (UNDER_REVIEW) -> resolve NO_REFUND (REJECTED, improcedente); doble claim/resolve 409; retirar tras claim: ver DEF-BE-046 | passed |
| CP-BE-PAY-048 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago DEF-BE-046: retirar: solo quien la abrió (otro 403); OPEN -> WITHDRAWN; la disputa de otro pago por la URL -> 404; permite abrir otra | passed |
| CP-BE-PAY-049 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago resolver con reembolso: FULL/PARTIAL exigen refundAmount (400); PARTIAL mueve el pago a PARTIAL_REFUNDED con trazabilidad | passed |
| CP-BE-PAY-050 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago resolver con un reembolso mayor al saldo falla (400) y la disputa NO queda resuelta (atomicidad) | passed |
| CP-BE-PAY-051 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago DEF-BE-047: dos disputas abiertas en paralelo sobre el mismo pago: una 201 y una 409 (x20) | passed |
| CP-BE-PAY-052 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago la cola de staff /admin/disputes lista con paginación y filtra por estado; un cliente común 403 | passed |
| CP-BE-PAY-060 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-058: un amount distinto al del servicio -> 409 PAYMENT_AMOUNT_MISMATCH con expectedAmount y no se crea el pago | passed |
| CP-BE-PAY-061 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-058: sin amount (o con el correcto) el servidor cobra el precio acordado y respeta la comisión (5 %) | passed |
| CP-BE-PAY-062 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-058: con promotionCode aplicado el servidor descuenta; el amount sin descuento se rechaza y el pago queda inmutable | passed |
| CP-BE-PAY-063 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-058: promotionCode sin haberse aplicado a ese servicio (o aplicado por otro usuario) -> 409 PAYMENT_PROMOTION_NOT_APPLICABLE | passed |
| CP-BE-PAY-064 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-058: un servicio sin ningún monto acordado -> 409 SERVICE_AMOUNT_UNKNOWN | passed |
| CP-BE-PAY-065 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-055: tras un pago FAILED o CANCELLED se puede crear uno nuevo; con PENDING/COMPLETED sigue el 400 | passed |
| CP-BE-PAY-066 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-055: dos reintentos simultáneos tras un pago FAILED crean exactamente un pago nuevo (x20) | passed |
| CP-BE-PAY-067 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-057: details de un método de pago inválidos -> 400; PAN completo y CVV no se aceptan; last4/brand/vencimiento sí | passed |
| CP-BE-PAY-068 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-060: el OpenAPI documenta el schema de la cola de reembolsos manuales pendientes | passed |
| CP-BE-GW-040 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) checkout-session: el dueño obtiene {integrityToken, sessionId, expirationDate, checkoutFormAction, checkoutOrigin} y se guarda sessionId + provider | passed |
| CP-BE-GW-041 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) checkout-session: pago ajeno 403, inexistente 404, sin sesión 401, no PENDING 409 PAYMENT_NOT_PENDING | passed |
| CP-BE-GW-042 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) página embed fake: HTML con Aprobar/Rechazar, embebible por el frontend (sin X-Frame-Options, frame-ancestors del targetOrigin); GET y POST de form; token inválido 400 | passed |
| CP-BE-GW-043 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) flujo completo: Aprobar -> postMessage payment.success con receiptData -> callback verificado -> COMPLETED; propina y reembolso habilitados; comprobante por email | passed |
| CP-BE-GW-044 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) Rechazar -> payment.failed -> FAILED con failureReason; el pago ya no admite otra sesión | passed |
| CP-BE-GW-045 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) callback duplicado (x20 en paralelo): el pago se confirma una sola vez y nada cambia después | passed |
| CP-BE-GW-046 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) callback con monto distinto al del pago: responde 200 pero NO confirma (queda PENDING) | passed |
| CP-BE-GW-047 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) callback de un pago inexistente, ajeno a la pasarela, de provider desconocido o sin referencia: 200 sin efectos y sin JWT | passed |
| CP-BE-GW-048 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) un callback que afirma APPROVED para un pago cuya sesión sigue en proceso no lo confirma (el body no es confiable) | passed |
| CP-BE-GW-049 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) GET /payments/:id/status: dueño y staff; ajeno 403; inexistente 404; sin sesión 401 | passed |
| CP-BE-GW-050 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) el polling de status verifica contra la pasarela aunque el callback nunca llegue (dev sin URL pública) | passed |
| CP-BE-GW-051 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) conciliación: POST /admin/payments/reconcile confirma los PENDING con sesión cuyo callback se perdió; solo admin | passed |
| CP-BE-GW-052 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) reembolso total primero y dentro de la ventana -> method GATEWAY COMPLETED; un segundo reembolso ya no hay saldo (400) | passed |
| CP-BE-GW-053 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) reembolso parcial -> MANUAL PROVIDER_NO_PARTIAL (PENDING_MANUAL); el siguiente -> PROVIDER_NO_MULTIPLE; nunca se supera el total | passed |
| CP-BE-GW-054 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) reembolso total fuera de la ventana de 24 h -> MANUAL OUTSIDE_REFUND_WINDOW | passed |
| CP-BE-GW-055 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) confirmación manual: staff con nota -> COMPLETED con autor y fecha; doble confirmación 409; nota corta 400; sin permiso 403; aparece en la cola mientras está pendiente | passed |
| CP-BE-GW-056 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) reembolsos concurrentes sobre un pago con pasarela: nunca se reembolsa de más (x20) | passed |
| CP-BE-GW-057 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) pasarela no configurada -> 503 PAYMENT_GATEWAY_NOT_CONFIGURED; con otro provider las rutas fake no existen (404) | passed |
| CP-BE-BUD-001 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Catálogo de materiales el catálogo de materiales lista ítems y requiere sesión | passed |
| CP-BE-BUD-002 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Catálogo de materiales admin da de alta un ítem de catálogo, un cliente común no puede (403) y el ítem aparece en el listado | passed |
| CP-BE-BUD-028 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Catálogo de materiales el catálogo de materiales devuelve solo los campos del ítem, sin identificadores internos ni auditoría | passed |
| CP-BE-BUD-003 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Presupuesto multi-opción el pro arma un presupuesto de 2 opciones: totalPrice recalculado server-side y el cliente las compara | passed |
| CP-BE-BUD-004 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Presupuesto multi-opción el cliente elige una opción: queda isSelected, el servicio ACCEPTED con el pro y las demás sin seleccionar | passed |
| CP-BE-BUD-005 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Presupuesto multi-opción reemplazar el presupuesto antes de elegir sustituye el set completo; sobre el máximo de la categoría -> 400 | passed |
| CP-BE-BUD-006 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Presupuesto multi-opción validación del presupuesto: sin opciones, sin ítems, cantidad 0, precio negativo, catálogo inexistente -> 400 | passed |
| CP-BE-BUD-007 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Presupuesto multi-opción un ítem referenciando el catálogo se acepta y el precio unitario puede diferir del sugerido | passed |
| CP-BE-BUD-008 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Presupuesto multi-opción redondeo: cantidades decimales con total a 2 decimales (subtotal = qty x unitPrice redondeado) | passed |
| CP-BE-BUD-009 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) finalAmount al completar sin tarifa por hora, finalAmount es el totalPrice de la opción elegida | passed |
| CP-BE-BUD-010 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) finalAmount al completar con tarifa por hora, finalAmount sale de horas reales x tarifa (no del presupuesto) | passed |
| CP-BE-BUD-011 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Elegir: exactamente una gana elegir la misma opción dos veces o dos opciones distintas en secuencia -> la segunda 409 | passed |
| CP-BE-BUD-012 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Elegir: exactamente una gana dos selecciones de la misma opción en paralelo: 20/20 un solo 200 y un 409 | passed |
| CP-BE-BUD-013 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Elegir: exactamente una gana dos opciones distintas en paralelo: 20/20 un solo 200 y un 409, una sola opción isSelected | passed |
| CP-BE-BUD-014 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Elegir: exactamente una gana DEF-BE-032: elegir una opción de una oferta ya RECHAZADA por el cliente no debe aceptar el servicio | passed |
| CP-BE-BUD-015 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Elegir: exactamente una gana el presupuesto no se reemplaza una vez aceptada la oferta (400/409) ni por un pro ajeno (403) | passed |
| CP-BE-BUD-016 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) IDOR del presupuesto otro cliente u otro pro no ven las opciones (403) ni eligen (403); nada cambia | passed |
| CP-BE-BUD-017 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) IDOR del presupuesto opción inexistente o de otra oferta -> 404; id mal formado -> 400; sin JWT -> 401 | passed |
| CP-BE-CTR-001 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado generar contrato sobre una opción NO elegida -> 400; por quien no es el cliente -> 403; inexistente -> 404 | passed |
| CP-BE-CTR-002 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado contrato desde la opción elegida: PENDING_CLIENT_SIGNATURE con snapshot congelado del presupuesto | passed |
| CP-BE-CTR-003 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado generar dos veces en paralelo (x20) devuelve el mismo contrato: uno solo por opción | passed |
| CP-BE-CTR-004 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado firma secuencial: cliente (PENDING_PROFESSIONAL_SIGNATURE) y luego pro (SIGNED) con PDF disponible | passed |
| CP-BE-CTR-005 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado firma fuera de orden: el pro antes que el cliente -> 409; repetida -> 409; sin aceptar -> 400 | passed |
| CP-BE-CTR-006 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado firma por un tercero (otro cliente u otro pro) -> 403 y el contrato no cambia; inexistente -> 404 | passed |
| CP-BE-CTR-007 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado doble firma simultánea de cada parte: 20/20 un 201 y un 409, y el contrato termina SIGNED | passed |
| CP-BE-CTR-008 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado el PDF antes de estar SIGNED no se entrega (403), y un tercero tampoco | passed |
| CP-BE-CTR-009 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado el PDF firmado se descarga (application/pdf, > 0 bytes, %PDF) y contiene los datos del servicio | passed |
| CP-BE-CTR-010 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado el contrato firmado es inmutable: sin rutas de edición, no se re-firma y el presupuesto no se reemplaza | passed |
| CP-BE-CTR-011 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado DRAFT y CANCELLED existen en el enum pero ningún endpoint los produce: el contrato nace PENDING_CLIENT_SIGNATURE | passed |
| CP-BE-CTR-012 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado admin/contracts: el staff lista y un cliente común recibe 403 | passed |
| CP-BE-BUD-018 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Defectos de la ola W3b (DEF-BE-053/054/056) DEF-BE-053: el profesional que ofertó lista SU oferta (200) y no ve las de otros; un tercero sin perfil 403 | passed |
| CP-BE-BUD-019 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Defectos de la ola W3b (DEF-BE-053/054/056) DEF-BE-054: la oferta trae professional.user con nombre y apellido, sin email ni teléfono | passed |
| CP-BE-CTR-013 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Defectos de la ola W3b (DEF-BE-053/054/056) DEF-BE-056: GET /contracts incluye serviceReferenceId del servicio de cada contrato | passed |
| CP-BE-BUD-020 | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` | H-06 Presupuesto con ítems a elección (e2e real) el profesional arma ítems obligatorios/opcionales/alternativos; el servidor informa total por defecto y rango | passed |
| CP-BE-BUD-021 | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` | H-06 Presupuesto con ítems a elección (e2e real) rechaza presupuestos mal armados: alternativa sin grupo, grupo de un solo ítem, solo opcionales | passed |
| CP-BE-BUD-022 | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` | H-06 Presupuesto con ítems a elección (e2e real) valida la selección del cliente: falta alternativa, dos del mismo grupo, ítem ajeno y monto enviado por el cliente | passed |
| CP-BE-BUD-023 | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` | H-06 Presupuesto con ítems a elección (e2e real) otro cliente no puede elegir la opción (IDOR) y el dueño acepta con su selección: total, contrato y monto final salen de lo elegido | passed |
| CP-BE-BUD-024 | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` | H-06 Presupuesto con ítems a elección (e2e real) Presupuesto adicional después de aceptar solo el profesional asignado envía un adicional, y solo con el servicio aceptado o en curso | passed |
| CP-BE-BUD-025 | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` | H-06 Presupuesto con ítems a elección (e2e real) Presupuesto adicional después de aceptar otro cliente no ve, no acepta ni rechaza el adicional (IDOR) | passed |
| CP-BE-BUD-026 | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` | H-06 Presupuesto con ítems a elección (e2e real) Presupuesto adicional después de aceptar el cliente acepta un adicional parcialmente y rechaza otro: el monto final suma solo lo aceptado | passed |
| CP-BE-BUD-027 | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` | H-06 Presupuesto con ítems a elección (e2e real) Presupuesto adicional después de aceptar con el servicio completado ya no se envían ni se responden adicionales | passed |
| CP-BE-RAT-001 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) DEF-BE-063/071: una calificación anónima no expone la identidad del autor a un tercero en NINGÚN endpoint | passed |
| CP-BE-RAT-002 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) DEF-BE-063/071: tampoco se la expone al propio profesional calificado ni a otro profesional | passed |
| CP-BE-RAT-003 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) DEF-BE-063: la fila anónima no filtra al autor en createdBy | passed |
| CP-BE-RAT-003 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) DEF-BE-071: la reseña anónima del perfil público no filtra el userReferenceId del autor | passed |
| CP-BE-RAT-004 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) el autor SÍ ve su propia identidad, y el admin (ratings.audit:read) ve todo | passed |
| CP-BE-RAT-005 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) DEF-BE-066: listar por usuario (GET /ratings/user/:userReferenceId) no permite des-anonimizar por filtro | passed |
| CP-BE-RAT-006 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) una calificación NO anónima sí muestra el nombre del autor (contraste del control) | passed |
| CP-BE-RAT-003 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) DEF-BE-081: el perfil público muestra solo el nombre del autor de una reseña visible | passed |
| CP-BE-RAT-007 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) DEF-BE-063: PROFESSIONAL_TO_CLIENT anónima: el cliente calificado y un tercero no ven al profesional autor | passed |
| CP-BE-RAT-008 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Alta de calificación alta feliz: 201 con la calificación y el promedio del profesional la refleja | passed |
| CP-BE-RAT-009 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Alta de calificación DEF-BE-061: calificar dos veces el mismo servicio -> 409 (no 400) y queda una sola | passed |
| CP-BE-RAT-010 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Alta de calificación DEF-BE-061: 10 altas simultáneas del mismo servicio -> una 201, el resto 409, nunca 500 | passed |
| CP-BE-RAT-011 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Alta de calificación validación: rating fuera de 1..5, UUID inválido, tipo inválido y campos faltantes -> 400 con el campo | passed |
| CP-BE-RAT-012 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Alta de calificación mass assignment: campos no declarados (userId, createdBy, isReported) se rechazan con 400 | passed |
| CP-BE-RAT-013 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Alta de calificación sin token -> 401 en todos los endpoints de ratings; cliente común en GET /admin/ratings -> 403 | passed |
| CP-BE-RAT-014 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) IDOR negativo en el alta de calificaciones DEF-BE-062: otro cliente NO puede calificar un servicio ajeno -> 403/404 y no se crea | passed |
| CP-BE-RAT-015 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) IDOR negativo en el alta de calificaciones DEF-BE-062: no se califica a un profesional que no atendió el servicio -> 403/404/409 | passed |
| CP-BE-RAT-016 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) IDOR negativo en el alta de calificaciones DEF-BE-062: no se califica un servicio que no está COMPLETED -> 409/422 | passed |
| CP-BE-RAT-017 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) IDOR negativo en el alta de calificaciones DEF-BE-062: un cliente no puede falsificar una calificación PROFESSIONAL_TO_CLIENT por POST /ratings | passed |
| CP-BE-RAT-018 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) IDOR negativo en el alta de calificaciones DEF-BE-062: profesional inexistente o servicio inexistente -> 404 (no 500) | passed |
| CP-BE-RAT-019 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) IDOR negativo en el alta de calificaciones DEF-BE-062: el profesional califica al cliente solo del servicio que atendió (otro profesional 403/404) y una vez (409) | passed |
| CP-BE-RAT-020 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Editar, reportar y borrar una calificación solo el autor edita y borra (otro cliente, el profesional y un desconocido: 403); 404 si no existe; 400 si el id no es UUID | passed |
| CP-BE-RAT-020 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Editar, reportar y borrar una calificación DEF-BE-065 / OBS-BE-W4-01: el autor edita su calificación (rating y comment) dentro de la ventana de 24 h -> 200 con userName y professionalName resueltos | passed |
| CP-BE-RAT-020 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Editar, reportar y borrar una calificación decisión 2026-12-21: el admin NO puede borrar calificaciones ajenas (solo el autor, DELETE -> 403) | passed |
| CP-BE-RAT-021 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Editar, reportar y borrar una calificación editar con valores inválidos o campos no editables -> 400 | passed |
| CP-BE-RAT-022 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Editar, reportar y borrar una calificación reportar: un tercero puede (200, queda isReported); el autor no puede reportar la propia (400) | passed |
| CP-BE-RAT-025 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Editar, reportar y borrar una calificación cada usuario reporta una calificación una sola vez (409) y el motivo del reporte solo lo ve moderación | passed |
| CP-BE-RAT-023 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Editar, reportar y borrar una calificación DEF-BE-064: una calificación borrada deja de ser visible en detalle, recientes y listado por usuario | passed |
| CP-BE-RAT-024 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Editar, reportar y borrar una calificación agregados (average, top-professionals, stats) responden 200 sin identidades y con listas vacías para quien no tiene datos | passed |
| - | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Editar, reportar y borrar una calificación las rutas por usuario/profesional solo aceptan referenceId: un id numérico -> 400 y un UUID inexistente -> 404 | passed |
| CP-BE-TIP-001 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Propinas (PERCENTAGE y FREE) e IDOR PERCENTAGE: el monto sale del pago (server-side) y FREE usa el monto enviado | passed |
| CP-BE-TIP-002 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Propinas (PERCENTAGE y FREE) e IDOR IDOR: ni el profesional, ni otro cliente, ni otro profesional pueden propinar ni leer la propina (403); sin token 401 | passed |
| CP-BE-TIP-003 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Propinas (PERCENTAGE y FREE) e IDOR pago inexistente -> 404; id no UUID -> 400; sin pago COMPLETED -> 400 | passed |
| CP-BE-TIP-004 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Propinas (PERCENTAGE y FREE) e IDOR validación: FREE sin monto, PERCENTAGE sin porcentaje y cuerpo vacío -> 400 con el campo | passed |
| CP-BE-TIP-005 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Propinas (PERCENTAGE y FREE) e IDOR segunda propina sobre el mismo pago se rechaza (4xx) y el GET devuelve solo la primera | passed |
| CP-BE-TIP-006 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Propinas (PERCENTAGE y FREE) e IDOR el admin puede leer la propina de cualquier pago; sin propina el GET devuelve null/vacío | passed |
| CP-BE-TIP-007 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Propinas (PERCENTAGE y FREE) e IDOR GET /tips/config exige sesión (401 sin token) y devuelve la configuración | passed |
| CP-BE-DIS-001 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Disputas: transiciones inválidas, IDs y permisos (complementa W3) claim y resolve: un cliente, el profesional del pago y otro profesional reciben 403; sin token 401 | passed |
| CP-BE-DIS-002 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Disputas: transiciones inválidas, IDs y permisos (complementa W3) id inexistente -> 404; id no UUID -> 400 en claim y resolve | passed |
| CP-BE-DIS-003 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Disputas: transiciones inválidas, IDs y permisos (complementa W3) resolver sin pasar por claim es válido (OPEN -> REJECTED); luego claim/resolve/retirar -> 409 | passed |
| CP-BE-DIS-004 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Disputas: transiciones inválidas, IDs y permisos (complementa W3) una disputa retirada no se puede tomar ni resolver (409) | passed |
| CP-BE-DIS-005 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Disputas: transiciones inválidas, IDs y permisos (complementa W3) validación: resolución inválida, notas cortas y reembolso <= 0 -> 400 con el campo | passed |
| CP-BE-DIS-006 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Disputas: transiciones inválidas, IDs y permisos (complementa W3) abrir: motivo inválido o evidencia fuera de rango -> 400; pago inexistente -> 404; id no UUID -> 400 | passed |
| CP-BE-DIS-007 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Disputas: transiciones inválidas, IDs y permisos (complementa W3) la respuesta de la disputa solo expone nombre y referenceId de las partes (sin email, teléfono ni PK) | passed |
| - | `test/e2e-real/realtime-socket.e2e-real-spec.ts` | Realtime: ticket y contrato del socket (e2e real) sin access token no emite ticket (401) | passed |
| - | `test/e2e-real/realtime-socket.e2e-real-spec.ts` | Realtime: ticket y contrato del socket (e2e real) con un ticket recién emitido el socket conecta | passed |
| - | `test/e2e-real/realtime-socket.e2e-real-spec.ts` | Realtime: ticket y contrato del socket (e2e real) un ticket reutilizado o inventado se rechaza | passed |
| - | `test/e2e-real/realtime-socket.e2e-real-spec.ts` | Realtime: ticket y contrato del socket (e2e real) los eventos llevan professionalReferenceId y nunca el id numérico ni la entidad | passed |
| - | `test/e2e-real/realtime-socket.e2e-real-spec.ts` | Realtime: ticket y contrato del socket (e2e real) un segundo envío inmediato recibe THROTTLED con retryAfterMs | passed |
| - | `test/e2e-real/respuestas-sin-ids-internos.e2e-real-spec.ts` | Respuestas sin ids internos (e2e real) CP-BE-IDS-001 el OpenAPI de la app real tiene GETs para recorrer | passed |
| - | `test/e2e-real/respuestas-sin-ids-internos.e2e-real-spec.ts` | Respuestas sin ids internos (e2e real) CP-BE-IDS-002 ningún GET devuelve un id numérico como admin | passed |
| - | `test/e2e-real/respuestas-sin-ids-internos.e2e-real-spec.ts` | Respuestas sin ids internos (e2e real) CP-BE-IDS-002 ningún GET devuelve un id numérico como cliente | passed |
| - | `test/e2e-real/respuestas-sin-ids-internos.e2e-real-spec.ts` | Respuestas sin ids internos (e2e real) CP-BE-IDS-002 ningún GET devuelve un id numérico como pro | passed |
| CP-BE-SEC-001 | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` | Seguridad W4: autorización y tipos de token (e2e real) DEF-BE-067: un cliente común recibe 403 en TODOS los endpoints de roles y de asignación de permisos | passed |
| CP-BE-SEC-002 | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` | Seguridad W4: autorización y tipos de token (e2e real) DEF-BE-067: el admin conserva el acceso (2xx) y un cliente no puede asignarse un rol | passed |
| CP-BE-SEC-003 | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` | Seguridad W4: autorización y tipos de token (e2e real) DEF-BE-068: un refresh token usado como Bearer se rechaza con 401 (no suplanta a nadie) | passed |
| CP-BE-SEC-004 | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` | Seguridad W4: autorización y tipos de token (e2e real) DEF-BE-068: un token temporal (verificación/recuperación) firmado y vigente tampoco sirve de Bearer | passed |
| CP-BE-SEC-005 | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` | Seguridad W4: autorización y tipos de token (e2e real) DEF-BE-069: /admin/analytics/dashboard y /admin/analytics/categories exigen sesión (401) y permiso (403 al cliente); el admin sí accede | passed |
| - | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` | Seguridad W4: autorización y tipos de token (e2e real) la ruta de staff sin prefijo /admin ya no existe: get /users -> 404 aun con sesión de admin | passed |
| - | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` | Seguridad W4: autorización y tipos de token (e2e real) la ruta de staff sin prefijo /admin ya no existe: get /analytics/dashboard -> 404 aun con sesión de admin | passed |
| - | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` | Seguridad W4: autorización y tipos de token (e2e real) la ruta de staff sin prefijo /admin ya no existe: post /professionals/1/verify -> 404 aun con sesión de admin | passed |
| CP-BE-SEC-006 | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` | Seguridad W4: autorización y tipos de token (e2e real) DEF-BE-070: bloqueo temporal con backoff exponencial 4 fallos bloquean el login 5 min con 429 + Retry-After; nunca queda BLOCKED; aviso por email | passed |
| CP-BE-SEC-006 | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` | Seguridad W4: autorización y tipos de token (e2e real) DEF-BE-070: bloqueo temporal con backoff exponencial durante el bloqueo, aun con la contraseña correcta, se rechaza con 429 y sin contar intentos | passed |
| CP-BE-SEC-006 | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` | Seguridad W4: autorización y tipos de token (e2e real) DEF-BE-070: bloqueo temporal con backoff exponencial al expirar el bloqueo el login correcto entra y resetea intentos, lockedUntil y lockCount | passed |
| CP-BE-SEC-006 | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` | Seguridad W4: autorización y tipos de token (e2e real) DEF-BE-070: bloqueo temporal con backoff exponencial un segundo bloqueo sin login correcto en el medio dura el doble (10 min) | passed |
| CP-BE-AUTH-001 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real healthcheck (version-neutral): Postgres, Mongo y Redis reales en up | passed |
| CP-BE-AUTH-002 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real GET /auth/public-key devuelve el PEM publico generado para el E2E | passed |
| CP-BE-AUTH-003 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real cliente sin identificar o desconocido -> 401 | passed |
| CP-BE-AUTH-004 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real nonce + RSA -> login admin -> /auth/scope | passed |
| CP-BE-AUTH-005 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real endpoint protegido sin token -> 401 | passed |
| CP-BE-AUTH-006 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real usuario sin permiso -> 403 en endpoint de staff | passed |
| CP-BE-RR-001 | `test/e2e-real/solicitudes-reembolso.e2e-real-spec.ts` | Solicitudes de reembolso (e2e real) solicitar -> aprobar: ejecuta el reembolso total una sola vez y queda APPROVED | passed |
| CP-BE-RR-002 | `test/e2e-real/solicitudes-reembolso.e2e-real-spec.ts` | Solicitudes de reembolso (e2e real) aprobación parcial: el pago queda PARTIAL_REFUNDED y admite otra solicitud por el saldo | passed |
| CP-BE-RR-003 | `test/e2e-real/solicitudes-reembolso.e2e-real-spec.ts` | Solicitudes de reembolso (e2e real) solicitar -> rechazar: el pago no cambia y el usuario ve el motivo | passed |
| CP-BE-RR-004 | `test/e2e-real/solicitudes-reembolso.e2e-real-spec.ts` | Solicitudes de reembolso (e2e real) cancelar: solo mientras está pendiente | passed |
| CP-BE-RR-005 | `test/e2e-real/solicitudes-reembolso.e2e-real-spec.ts` | Solicitudes de reembolso (e2e real) otro usuario no puede solicitar sobre un pago ajeno ni ver o cancelar solicitudes ajenas | passed |
| CP-BE-RR-007 | `test/e2e-real/solicitudes-reembolso.e2e-real-spec.ts` | Solicitudes de reembolso (e2e real) filtra por paymentReferenceId las propias y las de staff | passed |
| CP-BE-RR-008 | `test/e2e-real/solicitudes-reembolso.e2e-real-spec.ts` | Solicitudes de reembolso (e2e real) approve avisa con el referenceId del pago y el de la solicitud | passed |
| CP-BE-RR-008 | `test/e2e-real/solicitudes-reembolso.e2e-real-spec.ts` | Solicitudes de reembolso (e2e real) reject avisa con el referenceId del pago y el de la solicitud | passed |
| CP-BE-RR-009 | `test/e2e-real/solicitudes-reembolso.e2e-real-spec.ts` | Solicitudes de reembolso (e2e real) el reembolso directo de staff avisa con el referenceId del pago | passed |
| CP-BE-RR-006 | `test/e2e-real/solicitudes-reembolso.e2e-real-spec.ts` | Solicitudes de reembolso (e2e real) un cliente no puede decidir ni listar las solicitudes de staff | passed |
| CP-BE-LOC-044 | `test/e2e-real/ubicacion-almacenamiento.e2e-real-spec.ts` | Almacenamiento de ubicación (e2e real) nearby y area devuelven la posición aproximada del último ping, nunca la exacta | passed |
| CP-BE-LOC-045 | `test/e2e-real/ubicacion-almacenamiento.e2e-real-spec.ts` | Almacenamiento de ubicación (e2e real) la exacta sale de Redis (último ping) aunque Postgres siga con la primera | passed |
| CP-BE-LOC-046 | `test/e2e-real/ubicacion-almacenamiento.e2e-real-spec.ts` | Almacenamiento de ubicación (e2e real) el histórico es time-series con retención de 90 días y muestrea los pings | passed |
| CP-BE-LOC-047 | `test/e2e-real/ubicacion-almacenamiento.e2e-real-spec.ts` | Almacenamiento de ubicación (e2e real) al borrar la cuenta no queda posición en Redis ni puntos en el histórico | passed |
| CP-BE-UPL-001 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Documentos de identidad del profesional DEF-BE-024: cliente_b no puede obtener el URL presignado de un documento de un profesional ni descargar sus bytes | passed |
| CP-BE-UPL-002 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Documentos de identidad del profesional DEF-BE-024: otro profesional tampoco puede; el dueño y el admin sí, con los mismos bytes | passed |
| CP-BE-UPL-003 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Documentos de identidad del profesional DEF-BE-024: un documento aprobado y visible al cliente lo ve cualquier autenticado; uno aprobado no visible, no | passed |
| CP-BE-UPL-004 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Documentos de identidad del profesional DEF-BE-024: GET /uploads/info/:filename aplica la misma regla | passed |
| CP-BE-UPL-005 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Portafolio DEF-BE-024: una foto PENDING u oculta (isVisible:false) solo la ven el dueño y el admin | passed |
| CP-BE-UPL-006 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Portafolio una foto aprobada y visible la ve cualquier usuario autenticado y los bytes se descargan | passed |
| CP-BE-UPL-007 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Avatar, claves no referenciadas, TTL y sin JWT el avatar de un usuario lo ve cualquier autenticado | passed |
| CP-BE-UPL-019 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Avatar, claves no referenciadas, TTL y sin JWT un usuario no puede asignarse el avatar subido por otro -> 403 | passed |
| CP-BE-UPL-020 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Avatar, claves no referenciadas, TTL y sin JWT un avatar que supera el tope de su contexto -> 413 con el envelope de error | passed |
| CP-BE-UPL-008 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Avatar, claves no referenciadas, TTL y sin JWT DEF-BE-024: una key que ninguna fila referencia (inventada o recién subida sin guardar) -> 404 | passed |
| CP-BE-UPL-009 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Avatar, claves no referenciadas, TTL y sin JWT DEF-BE-024: el URL presignado expira en 5 minutos como máximo | passed |
| CP-BE-UPL-010 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Avatar, claves no referenciadas, TTL y sin JWT sin JWT o sin key -> 401 / 400 | passed |
| CP-BE-UPL-011 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Fotos de servicio y de bitácora DEF-BE-024: la foto de un servicio PENDING la ven el cliente, un profesional aprobado y el admin; no un tercero | passed |
| CP-BE-UPL-012 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Fotos de servicio y de bitácora DEF-BE-024: tras asignarse, la foto del servicio y las de la bitácora solo las ven el cliente, el profesional asignado y el admin | passed |
| CP-BE-UPL-013 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Fotos de servicio y de bitácora DEF-BE-024: adjuntar la key de un documento ajeno a una entrada de bitácora no da acceso a ese documento | passed |
| CP-BE-UPL-014 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Borrado de archivos DEF-BE-025: cliente_b no puede borrar un documento ajeno (403) y el archivo sigue ahí | passed |
| CP-BE-UPL-015 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Borrado de archivos DEF-BE-025: borrar una key no referenciada -> 404 | passed |
| CP-BE-UPL-016 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Borrado de archivos el dueño y el admin pueden borrar el archivo | passed |
| CP-BE-UPL-017 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Auditoría de IDOR en /services/:id/progress y /budget-options (regresión) bitácora: un tercero (cliente_b, otro profesional) no puede leer ni escribir; el dueño, el asignado y el admin leen | passed |
| CP-BE-UPL-018 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Auditoría de IDOR en /services/:id/progress y /budget-options (regresión) presupuestos: un tercero no puede leer, reemplazar ni elegir opciones; solo el autor edita y solo el cliente dueño elige | passed |

### Casos fallidos u omitidos

Ninguno.

## 3. Defectos encontrados

Ninguno abierto. Durante la migración se corrigieron en la misma rama dos regresiones que detectaron las pruebas: listados de ratings sin la relación de la otra parte (`referenceId` en `null`) y el include de ofertas que perdía el nombre de quien oferta (DEF-BE-054).

## 4. Desvíos y observaciones

- Alcance: suite e2e real completa (35 suites), incluida la nueva `respuestas-sin-ids-internos.e2e-real-spec.ts` (recorre cada GET como admin, cliente y profesional).
- Sin flakies ni omitidos.

## 5. Evidencia

- Salida JSON de jest en `coverage/jest-e2e.json` (ignorado por git).
- Logs de la corrida en `test/qa/informes/artefactos/2027-01-02_e2e_api-reference-ids/logs/` (ignorado por git; ver sección 7).

## 6. Veredicto

**APROBADO.** 644/644 casos en verde; los 5xx y errores de los logs son casos negativos esperados (ver sección 7).

## 7. Logs de servicios

Carpeta de artefactos (gitignoreada): `test/qa/informes/artefactos/2027-01-02_e2e_api-reference-ids/logs/`. `app` es el stdout de la app in-process de jest (pino) y `app-stderr` su stderr; el resto es `docker compose -f docker-compose.e2e.yml logs` por contenedor.

| Servicio | Archivo | Líneas | ERROR/FATAL | 5xx | No manejados | WARN |
|---|---|---|---|---|---|---|
| app | `app.log` | 828786 | 5 (0 fatal) | 9 | 0 | 1001 |
| app-stderr | `app-stderr.log` | 59418 | 35 (0 fatal) | 0 | 0 | 0 |
| guardian-postgres | `guardian-postgres.log` | 66 | 0 (0 fatal) | 0 | 0 | 1 |
| guardian | `guardian.log` | 10 | 0 (0 fatal) | 0 | 0 | 0 |
| mailhog | `mailhog.log` | 705297 | 0 (0 fatal) | 0 | 0 | 0 |
| minio | `minio.log` | 24 | 0 (0 fatal) | 0 | 0 | 0 |
| mongo | `mongo.log` | 52871 | 0 (0 fatal) | 0 | 0 | 4 |
| postgres | `postgres.log` | 580 | 168 (0 fatal) | 0 | 0 | 0 |
| redis | `redis.log` | 137 | 0 (0 fatal) | 0 | 0 | 1 |

**Atención: 9 respuesta(s) 5xx y 0 error(es) no manejado(s) en los logs. Con tests en verde igual impiden el veredicto APROBADO hasta explicarlos (caso negativo esperado, con su CP) o registrarlos como DEF.**

### Primeras 10 líneas de error por servicio

#### app

```text
ERROR: Error | POST /tekoapp-backend/api/v1/auth/mfa/enroll - (503 - SERVICE_UNAVAILABLE) | Trace ID: b646eab2-d90b-4a77-8c54-c016a82f628b
ERROR: Error | POST /tekoapp-backend/api/v1/auth/login/mfa - (503 - SERVICE_UNAVAILABLE) | Trace ID: e8a9bad4-37bb-42ed-aa6e-4bff8a23265a
ERROR: Error | POST /tekoapp-backend/api/v1/payments/19bfecc8-ef48-4d67-9d47-328d47716fc7/checkout-session - (503 - SERVICE_UNAVAILABLE) | Trace ID: 9ec58695-143d-4caf-a372-07c63543acc5
5xx: ❌ Error | GET /tekoapp-backend/api/v1/admin/audit-logs - (503) | Trace ID: 53708a1b-ceb5-4120-9550-e432732df77d
5xx: ❌ Error | GET /tekoapp-backend/api/v1/auth/public-key - (503) | Trace ID: 2207751d-01fc-411a-bc71-55e23f91dd83
5xx: ❌ Error | POST /tekoapp-backend/api/v1/auth/login - (503) | Trace ID: eb14ae2a-3a65-45f0-994e-e6ce832573b3
5xx: ❌ Error | POST /tekoapp-backend/api/v1/auth/login - (503) | Trace ID: 2bf80f2d-45d5-4c92-a3b3-b07824036efa
ERROR: Error | GET /tekoapp-backend/api/healthcheck - (503 - SERVICE_UNAVAILABLE) | Trace ID: fb6c0e1a-21cb-4ac4-8eb9-9432b386b221
ERROR: Error | GET /tekoapp-backend/api/healthcheck - (503 - SERVICE_UNAVAILABLE) | Trace ID: 387154e2-2206-499a-94ed-b84b25b250f2
```

#### app-stderr

```text
ERROR: [Nest] 13692  - 02/01/2027, 4:07:59 p. m.   ERROR [PaymentGatewayFlowService] Aprobación con datos que no coinciden payment=3f064710-9c84-4735-9dd9-6765c2d67de0 provider=fake esperado=105000 PYG recibido=1 PYG: NO se confirma
ERROR: [Nest] 13692  - 02/01/2027, 4:07:59 p. m.   ERROR [PaymentGatewayFlowService] Aprobación con datos que no coinciden payment=3f064710-9c84-4735-9dd9-6765c2d67de0 provider=fake esperado=105000 PYG recibido=1 PYG: NO se confirma
ERROR: [Nest] 13692  - 02/01/2027, 4:08:02 p. m.   ERROR [PaymentGatewayFlowService] Aprobación con datos que no coinciden payment=3f064710-9c84-4735-9dd9-6765c2d67de0 provider=fake esperado=105000 PYG recibido=1 PYG: NO se confirma
ERROR: [Nest] 13692  - 02/01/2027, 4:12:54 p. m.   ERROR [AdminAuthGuard] Claves del emisor de staff no disponibles: ECONNREFUSED
ERROR: [Nest] 13692  - 02/01/2027, 4:13:31 p. m.   ERROR [MfaService] No se pudo recifrar el MFA 1: Error: No hay clave MFA para "6acdf33e"
ERROR: [Nest] 13692  - 02/01/2027, 4:13:31 p. m.   ERROR [MfaService] No se pudo recifrar el MFA 2: Error: No hay clave MFA para "6acdf33e"
ERROR: [Nest] 13692  - 02/01/2027, 4:13:31 p. m.   ERROR [MfaService] No se pudo recifrar el MFA 3: Error: No hay clave MFA para "6acdf33e"
ERROR: [Nest] 13692  - 02/01/2027, 4:13:31 p. m.   ERROR [MfaService] No se pudo recifrar el MFA 4: Error: No hay clave MFA para "6acdf33e"
ERROR: [Nest] 13692  - 02/01/2027, 4:13:31 p. m.   ERROR [MfaService] No se pudo recifrar el MFA 5: Error: No hay clave MFA para "6acdf33e"
ERROR: [Nest] 13692  - 02/01/2027, 4:13:31 p. m.   ERROR [MfaService] No se pudo recifrar el MFA 6: Error: No hay clave MFA para "6acdf33e"
```

#### guardian-postgres

Ninguna.

#### guardian

Ninguna.

#### mailhog

Ninguna.

#### minio

Ninguna.

#### mongo

Ninguna.

#### postgres

```text
ERROR: 2027-01-02 17:49:52.787 UTC [6823] ERROR:  duplicate key value violates unique constraint "professional_document_types_code_key"
ERROR: 2027-01-02 17:49:59.267 UTC [6851] ERROR:  duplicate key value violates unique constraint "staff_members_guardian_sub_key"
ERROR: 2027-01-02 17:49:59.267 UTC [6852] ERROR:  duplicate key value violates unique constraint "staff_members_guardian_sub_key"
ERROR: 2027-01-02 17:50:31.156 UTC [6646] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 17:50:32.262 UTC [6803] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 17:50:33.048 UTC [6644] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 17:50:33.846 UTC [6803] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 17:50:34.601 UTC [6980] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 17:50:35.272 UTC [6803] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 17:50:36.045 UTC [6803] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
```

#### redis

Ninguna.

### Revisión

Sin defectos: los 5xx y errores son casos negativos de indisponibilidad que las suites afirman, ajenos al cambio de ids.

- `POST /auth/mfa/enroll` y `POST /auth/login/mfa` 503, y `app-stderr` "No se pudo recifrar el MFA": sin clave MFA configurada (`auth-mfa.e2e-real-spec.ts:528`, "el MFA responde 503 sin saltarse el segundo factor").
- `POST /payments/:referenceId/checkout-session` 503: pasarela no configurada (`pasarela.e2e-real-spec.ts:600`); "Aprobación con datos que no coinciden" son los casos de monto manipulado de la misma suite.
- `GET /admin/audit-logs` 503 y "Claves del emisor de staff no disponibles": emisor caído (`admin-emisor.e2e-real-spec.ts:360`).
- `GET /auth/public-key` y `POST /auth/login` 503: verificador de captcha caído o token de máquina sin claves para verificar (`auth-captcha.e2e-real-spec.ts:326`, `email-rules.e2e-real-spec.ts:175`).
- `GET /healthcheck` 503: llamada de calentamiento del smoke (`smoke.e2e-real-spec.ts`); el indicador de memoria del proceso de jest supera el umbral con las suites in-process.
- `postgres` `duplicate key`: casos negativos de doble propina, código de tipo de documento repetido y alta concurrente de staff (la API los traduce a 400/409).
