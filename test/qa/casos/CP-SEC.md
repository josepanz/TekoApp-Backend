# CP-SEC — Seguridad W4 (Backend)

Hallazgos de seguridad verificados por el orquestador (S2-A01/A07): DEF-BE-067 (roles sin PermissionsGuard), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics sin guard) y DEF-BE-070 (lockout permanente, CORREGIDO: bloqueo temporal con backoff). Unitarios asociados: CP-BE-AUTH-040..043.

### CP-BE-SEC-001 — DEF-BE-067: un cliente común recibe 403 en TODOS los endpoints de roles y de asignación de permisos

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-001 |
| Título | DEF-BE-067: un cliente común recibe 403 en TODOS los endpoints de roles y de asignación de permisos |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (lockout permanente, CORREGIDO: bloqueo temporal con backoff). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-067: un cliente común recibe 403 en TODOS los endpoints de roles y de asignación de permisos |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `DEF-BE-067: un cliente común recibe 403 en TODOS los endpoints de roles y de asignación de permisos` |

### CP-BE-SEC-002 — DEF-BE-067: el admin conserva el acceso (2xx) y un cliente no puede asignarse un rol

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-002 |
| Título | DEF-BE-067: el admin conserva el acceso (2xx) y un cliente no puede asignarse un rol |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (lockout permanente, CORREGIDO: bloqueo temporal con backoff). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-067: el admin conserva el acceso (2xx) y un cliente no puede asignarse un rol |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `DEF-BE-067: el admin conserva el acceso (2xx) y un cliente no puede asignarse un rol` |

### CP-BE-SEC-003 — DEF-BE-068: un refresh token usado como Bearer se rechaza con 401 (no suplanta a nadie)

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-003 |
| Título | DEF-BE-068: un refresh token usado como Bearer se rechaza con 401 (no suplanta a nadie) |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (lockout permanente, CORREGIDO: bloqueo temporal con backoff). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-068: un refresh token usado como Bearer se rechaza con 401 (no suplanta a nadie) |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `DEF-BE-068: un refresh token usado como Bearer se rechaza con 401 (no suplanta a nadie)` |

### CP-BE-SEC-004 — DEF-BE-068: un token temporal (verificación/recuperación) firmado y vigente tampoco sirve de Bearer

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-004 |
| Título | DEF-BE-068: un token temporal (verificación/recuperación) firmado y vigente tampoco sirve de Bearer |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (lockout permanente, CORREGIDO: bloqueo temporal con backoff). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-068: un token temporal (verificación/recuperación) firmado y vigente tampoco sirve de Bearer |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `DEF-BE-068: un token temporal (verificación/recuperación) firmado y vigente tampoco sirve de Bearer` |

### CP-BE-SEC-005 — DEF-BE-069: /admin/analytics/dashboard y /admin/analytics/categories exigen sesión (401) y permiso (403 al cliente); el admin sí accede

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-005 |
| Título | DEF-BE-069: /admin/analytics/dashboard y /admin/analytics/categories exigen sesión (401) y permiso (403 al cliente); el admin sí accede |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (lockout permanente, CORREGIDO: bloqueo temporal con backoff). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-069: /admin/analytics/dashboard y /admin/analytics/categories exigen sesión (401) y permiso (403 al cliente); el admin sí accede |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `DEF-BE-069: /admin/analytics/dashboard y /admin/analytics/categories exigen sesión (401) y permiso (403 al cliente); el admin sí accede` |

### CP-BE-SEC-006 — 4 fallos bloquean el login 5 min con 429 + Retry-After; nunca queda BLOCKED; aviso por email

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-006 |
| Título | 4 fallos bloquean el login 5 min con 429 + Retry-After; nunca queda BLOCKED; aviso por email |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (bloqueo temporal con backoff en vez de BLOCKED permanente, CORREGIDO). |
| Precondiciones | pnpm e2e:up + e2e:seed + MailHog (puerto 18025); fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP del test indicado en «Automatizado en» (login con contraseña incorrecta vía `rawLogin`, consulta a DB y a MailHog); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuario nuevo por API (`registerUser`); se fuerza `lockedUntil` al pasado por DB para simular el vencimiento; sin datos reales ni secretos. |
| Resultado esperado | Los 3 primeros fallos responden 401 y el 4.º 429 con `errorCode` ACCOUNT_TEMPORARILY_LOCKED, header `Retry-After` (≈300 s) y `details.retryAfter`; el usuario nunca pasa a status BLOCKED; `lockCount` = 1; llega a MailHog el aviso «Bloqueamos tu acceso temporalmente». |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `4 fallos bloquean el login 5 min con 429 + Retry-After; nunca queda BLOCKED; aviso por email` |

### CP-BE-SEC-006b — durante el bloqueo, aun con la contraseña correcta, se rechaza con 429 y sin contar intentos

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-006b |
| Título | durante el bloqueo, aun con la contraseña correcta, se rechaza con 429 y sin contar intentos |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (bloqueo temporal con backoff en vez de BLOCKED permanente, CORREGIDO). |
| Precondiciones | pnpm e2e:up + e2e:seed + MailHog (puerto 18025); fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP del test indicado en «Automatizado en» (login con contraseña incorrecta vía `rawLogin`, consulta a DB y a MailHog); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuario nuevo por API (`registerUser`); se fuerza `lockedUntil` al pasado por DB para simular el vencimiento; sin datos reales ni secretos. |
| Resultado esperado | Con el bloqueo vigente, tanto la contraseña correcta como una incorrecta responden 429 con Retry-After; `attempts`, `lockCount` y `lockedUntil` no cambian (no se cuenta el intento ni se renueva el bloqueo). |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `durante el bloqueo, aun con la contraseña correcta, se rechaza con 429 y sin contar intentos` |

### CP-BE-SEC-006c — al expirar el bloqueo el login correcto entra y resetea intentos, lockedUntil y lockCount

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-006c |
| Título | al expirar el bloqueo el login correcto entra y resetea intentos, lockedUntil y lockCount |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (bloqueo temporal con backoff en vez de BLOCKED permanente, CORREGIDO). |
| Precondiciones | pnpm e2e:up + e2e:seed + MailHog (puerto 18025); fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP del test indicado en «Automatizado en» (login con contraseña incorrecta vía `rawLogin`, consulta a DB y a MailHog); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuario nuevo por API (`registerUser`); se fuerza `lockedUntil` al pasado por DB para simular el vencimiento; sin datos reales ni secretos. |
| Resultado esperado | Con `lockedUntil` en el pasado el login correcto responde 200 y la credencial queda con `attempts` 0, `lockCount` 0 y `lockedUntil` null. |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `al expirar el bloqueo el login correcto entra y resetea intentos, lockedUntil y lockCount` |

### CP-BE-SEC-006d — un segundo bloqueo sin login correcto en el medio dura el doble (10 min)

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-006d |
| Título | un segundo bloqueo sin login correcto en el medio dura el doble (10 min) |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (bloqueo temporal con backoff en vez de BLOCKED permanente, CORREGIDO). |
| Precondiciones | pnpm e2e:up + e2e:seed + MailHog (puerto 18025); fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP del test indicado en «Automatizado en» (login con contraseña incorrecta vía `rawLogin`, consulta a DB y a MailHog); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuario nuevo por API (`registerUser`); se fuerza `lockedUntil` al pasado por DB para simular el vencimiento; sin datos reales ni secretos. |
| Resultado esperado | Tras expirar el primer bloqueo, 4 nuevos fallos dan 429 con Retry-After ≈600 s y `lockCount` = 2 (backoff exponencial 5, 10, 20... min con tope de 24 h). |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `un segundo bloqueo sin login correcto en el medio dura el doble (10 min)` |

### CP-BE-SEC-LOG-001 — OBS-W4-04: ningún token, contraseña ni cabecera de credenciales llega a los logs

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-LOG-001 |
| Título | OBS-W4-04: ningún token, contraseña ni cabecera de credenciales llega a los logs |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | OBS-W4-04 (logs que incluían tokens). Helper centralizado `src/common/helpers/log-redaction.helper.ts`, usado por el interceptor de observabilidad, nestjs-pino, rate-limit, Sentry y los mensajes de error. |
| Precondiciones | Ninguna (funciones puras). |
| Pasos | Reproducir las llamadas del test indicado en «Automatizado en»; el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios y servicios creados por API en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | Las claves sensibles (password, *token*, secret, authorization, cookie, otp…) salen como `***REDACTED***` a cualquier profundidad; los JWT/Bearer embebidos y los parámetros sensibles de la query string también; `code`/`errorCode` no se tapan. Desde S2-A09 también email, nombre y apellido, latitud/longitud e IP dentro de bodies y query strings, y los correos en texto libre quedan como `j***@dominio`. |
| Automatizado en | `src/common/helpers/log-redaction.helper.spec.ts` (suite completa) |


### CP-BE-SEC-IP-001 — Resuelve la IP del cliente solo con un token de cliente con `tekoapp:ip.forward`

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-IP-001 |
| Título | Resuelve la IP del cliente solo con un token de cliente con `tekoapp:ip.forward` |
| Tipo / Nivel | unitaria |
| Prioridad | P0 |
| Trazabilidad | openspec/decisions.md, "Borde de la API" (2026-12-23) |
| Precondiciones | ninguna (dependencias simuladas) |
| Pasos | Los del test indicado en «Automatizado en»; el código es el procedimiento de referencia. |
| Datos de prueba | Datos generados por el propio test, sin secretos reales. |
| Resultado esperado | Resuelve la IP del cliente solo con un token de cliente con `tekoapp:ip.forward` |
| Automatizado en | `src/common/helpers/client-ip.helper.spec.ts` |

### CP-BE-SEC-DOCS-001 — Documentación solo en local y test salvo flag

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-DOCS-001 |
| Título | Documentación solo en local y test salvo flag |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Borde de la API" (2026-12-23) |
| Precondiciones | ninguna (dependencias simuladas) |
| Pasos | Los del test indicado en «Automatizado en»; el código es el procedimiento de referencia. |
| Datos de prueba | Datos generados por el propio test, sin secretos reales. |
| Resultado esperado | Sin `SWAGGER_ENABLED`, Swagger y Compodoc solo se prenden con NODE_ENV local o test; develop, qa y production quedan apagados. `SWAGGER_ENABLED` explícito manda en cualquier ambiente. |
| Automatizado en | `src/core/config/swagger.config.spec.ts` |

### CP-BE-SEC-UPL-001 — Aplica el tope de tamaño por contexto y tipo

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-UPL-001 |
| Título | Aplica el tope de tamaño por contexto y tipo |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Borde de la API" (2026-12-23) |
| Precondiciones | ninguna (dependencias simuladas) |
| Pasos | Los del test indicado en «Automatizado en»; el código es el procedimiento de referencia. |
| Datos de prueba | Datos generados por el propio test, sin secretos reales. |
| Resultado esperado | Aplica el tope de tamaño por contexto y tipo |
| Automatizado en | `src/common/uploads/upload-limits.spec.ts` |

### CP-BE-SEC-GW-001 — No arranca con la pasarela fake en production

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-GW-001 |
| Título | No arranca con la pasarela fake en production |
| Tipo / Nivel | unitaria |
| Prioridad | P0 |
| Trazabilidad | openspec/decisions.md, "Borde de la API" (2026-12-23) |
| Precondiciones | ninguna (dependencias simuladas) |
| Pasos | Los del test indicado en «Automatizado en»; el código es el procedimiento de referencia. |
| Datos de prueba | Datos generados por el propio test, sin secretos reales. |
| Resultado esperado | No arranca con la pasarela fake en production |
| Automatizado en | `src/modules/payment-gateway/services/payment-gateway.registry.spec.ts` |

### CP-BE-SEC-BORDE-001 — Healthcheck público mínimo y detalle con sesión

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-BORDE-001 |
| Título | Healthcheck público mínimo y detalle con sesión |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Borde de la API" (2026-12-23) |
| Precondiciones | stack e2e arriba con seed |
| Pasos | Los del test indicado en «Automatizado en»; el código es el procedimiento de referencia. |
| Datos de prueba | Datos generados por el propio test, sin secretos reales. |
| Resultado esperado | Healthcheck público mínimo y detalle con sesión |
| Automatizado en | `test/e2e-real/borde-limites.e2e-real-spec.ts` |

### CP-BE-SEC-BORDE-002 — Rechaza canal email de un usuario común (403)

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-BORDE-002 |
| Título | Rechaza canal email de un usuario común (403) |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Borde de la API" (2026-12-23) |
| Precondiciones | stack e2e arriba con seed |
| Pasos | Los del test indicado en «Automatizado en»; el código es el procedimiento de referencia. |
| Datos de prueba | Datos generados por el propio test, sin secretos reales. |
| Resultado esperado | Rechaza canal email de un usuario común (403) |
| Automatizado en | `test/e2e-real/borde-limites.e2e-real-spec.ts` |

### CP-BE-SEC-BORDE-003 — La IP reenviada solo cuenta con un token de cliente con `tekoapp:ip.forward`

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-BORDE-003 |
| Título | La IP reenviada solo cuenta con un token de cliente con `tekoapp:ip.forward` |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Borde de la API" (2026-12-23) |
| Precondiciones | stack e2e arriba con seed |
| Pasos | Los del test indicado en «Automatizado en»; el código es el procedimiento de referencia. |
| Datos de prueba | Datos generados por el propio test, sin secretos reales. |
| Resultado esperado | La IP reenviada solo cuenta con un token de cliente con `tekoapp:ip.forward` |
| Automatizado en | `test/e2e-real/borde-limites.e2e-real-spec.ts` |

### CP-BE-SEC-BORDE-004 — Superar el cupo de correos de una dirección sigue respondiendo 202

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-BORDE-004 |
| Título | Superar el cupo de correos de una dirección sigue respondiendo 202 |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Borde de la API" (2026-12-23) |
| Precondiciones | stack e2e arriba con seed |
| Pasos | Los del test indicado en «Automatizado en»; el código es el procedimiento de referencia. |
| Datos de prueba | Datos generados por el propio test, sin secretos reales. |
| Resultado esperado | Superar el cupo de correos de una dirección sigue respondiendo 202 |
| Automatizado en | `test/e2e-real/borde-limites.e2e-real-spec.ts` |

### CP-BE-UPL-019 — Rechaza asignarse el avatar subido por otro (403)

| Campo | Contenido |
|---|---|
| ID | CP-BE-UPL-019 |
| Título | Rechaza asignarse el avatar subido por otro (403) |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | openspec/decisions.md, "Borde de la API" (2026-12-23) |
| Precondiciones | stack e2e arriba con seed |
| Pasos | Los del test indicado en «Automatizado en»; el código es el procedimiento de referencia. |
| Datos de prueba | Datos generados por el propio test, sin secretos reales. |
| Resultado esperado | Rechaza asignarse el avatar subido por otro (403) |
| Automatizado en | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` |

### CP-BE-UPL-020 — Rechaza un avatar sobre el tope (413)

| Campo | Contenido |
|---|---|
| ID | CP-BE-UPL-020 |
| Título | Rechaza un avatar sobre el tope (413) |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Borde de la API" (2026-12-23) |
| Precondiciones | stack e2e arriba con seed |
| Pasos | Los del test indicado en «Automatizado en»; el código es el procedimiento de referencia. |
| Datos de prueba | Datos generados por el propio test, sin secretos reales. |
| Resultado esperado | Rechaza un avatar sobre el tope (413) |
| Automatizado en | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` |

## Límites por dominio (2026-12-29)

| ID | Título | Prio | Resultado esperado | Automatizado en |
|---|---|---|---|---|
| CP-BE-SEC-BORDE-005 | Límites de pagos, subidas y búsqueda | P1 | 429 al pasar el cupo | `test/e2e-real/borde-limites.e2e-real-spec.ts` |
| CP-BE-SEC-BORDE-006 | Enrutado de los limitadores | P1 | corren sobre las URL con `/v1` | `src/app.module.spec.ts` |
