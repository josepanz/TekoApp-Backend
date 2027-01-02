# CP-LOC — Blindaje de /locations (Backend)

Aplica a REST `/locations/*`, al gateway WS `/locations` y a la bitácora del servicio. CP-BE-LOC-001..007 son unitarios con mocks (sin infraestructura); CP-BE-LOC-008..030 y CP-BE-LOG-001..006 son e2e reales de la ola W4 (WebSocket con clientes socket.io reales, latencia emisión->recepción < 2 s medida en cada corrida). DEF asociados: DEF-BE-073..075 (corregidos).

### CP-BE-LOC-001 — Exige JWT en todos los endpoints de /locations

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-001 |
| Título | Exige JWT en todos los endpoints de /locations |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | Blindaje de /locations (commit f9b53da); M8 del plan maestro (ubicación sin guard) |
| Precondiciones | Jest; el controller se instancia con servicio mockeado. |
| Pasos | 1. Leer la metadata `GUARDS_METADATA` de `LocationsController`.<br>2. Comprobar que incluye `JwtAuthGuard` a nivel de clase. |
| Datos de prueba | — |
| Resultado esperado | Todo endpoint del controller hereda `JwtAuthGuard` (sin token → 401 en runtime). |
| Automatizado en | `src/api/locations/controllers/locations.controller.spec.ts` — `JwtAuthGuard esta aplicado a nivel de clase (todos los endpoints exigen JWT)` |

### CP-BE-LOC-002 — Ofusca de forma determinista por profesional y día

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-002 |
| Título | Ofusca de forma determinista por profesional y día |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | Blindaje de /locations (commit f9b53da); M8 del plan maestro (ubicación sin guard) |
| Precondiciones | Función pura `obfuscateCoordinates`. |
| Pasos | 1. Ofuscar (lat,lng) del profesional 7 con secreto `s` a distintas horas del mismo día.<br>2. Mover la coordenada dentro de la misma celda y ofuscar.<br>3. Variar profesional, día y secreto. |
| Datos de prueba | LAT -25.286712, LNG -57.647031, día 2026-10-12 |
| Resultado esperado | Mismo pin en el mismo día aunque cambie la hora; mismo pin dentro de la misma celda (no promediable); cambia entre profesionales, días y secretos. |
| Automatizado en | `src/api/locations/helpers/location-obfuscation.helper.spec.ts` — `es determinista por profesional y dia (mismo resultado aunque cambie la hora)`; `no se puede promediar: movimientos dentro de la misma celda dan el mismo pin`; `cambia entre profesionales, dias y secretos` |

### CP-BE-LOC-003 — Acota el desplazamiento y nunca devuelve la coordenada exacta en nearby

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-003 |
| Título | Acota el desplazamiento y nunca devuelve la coordenada exacta en nearby |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | Blindaje de /locations (commit f9b53da); M8 del plan maestro (ubicación sin guard) |
| Precondiciones | Helper y `LocationsService` con repositorio mockeado. |
| Pasos | 1. Ofuscar y medir la distancia al punto real (haversine).<br>2. Llamar `findNearbyProfessionals` y revisar posición y distancia devueltas. |
| Datos de prueba | Mismos que CP-BE-LOC-002 |
| Resultado esperado | Desplazamiento < ~330 m y distinto del exacto; nearby entrega posición aproximada y distancia recalculada, nunca la exacta. |
| Automatizado en | `src/api/locations/helpers/location-obfuscation.helper.spec.ts` — `el desplazamiento esta acotado (< ~330 m) y nunca devuelve la coordenada exacta`; `src/api/locations/services/locations.service.spec.ts` — `debe devolver posición aproximada (nunca la exacta) y distancia recalculada` |

### CP-BE-LOC-004 — Permite coordenada exacta solo al propio profesional, a un admin o a un cliente con servicio activo

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-004 |
| Título | Permite coordenada exacta solo al propio profesional, a un admin o a un cliente con servicio activo |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | Blindaje de /locations (commit f9b53da); M8 del plan maestro (ubicación sin guard) |
| Precondiciones | Servicio con permisos y repositorios mockeados. |
| Pasos | 1. Pedir `canViewExactLocation` como el propio profesional.<br>2. Como admin con permisos conocidos (HTTP) y con consulta a DB (WS).<br>3. Como cliente con servicio activo con ese profesional.<br>4. Como otro profesional o cliente sin vínculo. |
| Datos de prueba | professionalId 7; permisos `['admin:all']` |
| Resultado esperado | Reglas (i) propio, (ii) admin, (iii) servicio activo → `true`; sin vínculo → `false`. |
| Automatizado en | `src/api/locations/services/locations.service.spec.ts` — `(i) permite al propio profesional`; `(ii) permite a un admin con permisos ya conocidos (HTTP)`; `(ii) consulta la DB por admin cuando no hay permisos conocidos (WS)`; `(iii) permite a un cliente con servicio activo con ese profesional`; `deniega a otro profesional o cliente sin vinculo` |

### CP-BE-LOC-005 — Responde 403 si no se cumple ninguna regla de coordenada exacta

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-005 |
| Título | Responde 403 si no se cumple ninguna regla de coordenada exacta |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | Blindaje de /locations (commit f9b53da); M8 del plan maestro (ubicación sin guard) |
| Precondiciones | Servicio y controller con mocks. |
| Pasos | 1. Llamar `assertCanViewExactLocation` sin vínculo.<br>2. Llamar `getProfessionalLocation` en el controller con requester no autorizado. |
| Datos de prueba | professionalId 7, permisos `[]` |
| Resultado esperado | `ForbiddenException` (403) y no se lee la coordenada exacta. |
| Automatizado en | `src/api/locations/services/locations.service.spec.ts` — `assert lanza ForbiddenException (403) si no cumple ninguna rama`; `src/api/locations/controllers/locations.controller.spec.ts` — `debe propagar el 403 y no leer la coordenada si el requester no esta autorizado` |

### CP-BE-LOC-006 — Subscribe hace join solo con la regla cumplida y exige WsJwtGuard

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-006 |
| Título | Subscribe hace join solo con la regla cumplida y exige WsJwtGuard |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | Blindaje de /locations (commit f9b53da); M8 del plan maestro (ubicación sin guard) |
| Precondiciones | Gateway con servicio y socket mockeados. |
| Pasos | 1. Suscribirse a `professionalId: '5'` con la regla cumplida.<br>2. Suscribirse sin cumplirla.<br>3. Suscribirse con id no numérico.<br>4. Leer la metadata de guards de subscribe y unsubscribe. |
| Datos de prueba | Usuario `user-ref-1`; ids `'5'` y `'abc'` |
| Resultado esperado | Con regla: `join('professional:5')` y `subscriptionConfirmed`; sin regla: `subscriptionError` y NO join; id inválido: sin consultar permisos ni join; ambos handlers con `WsJwtGuard`. |
| Automatizado en | `src/api/locations/gateway/locations.gateway.spec.ts` — `hace join y confirma cuando la regla de ubicacion exacta se cumple (propio/admin/servicio activo)`; `emite error y NO hace join si no cumple la regla`; `rechaza un professionalId no numerico sin consultar permisos`; `subscribe y unsubscribe tienen WsJwtGuard` |

### CP-BE-LOC-007 — Difunde locationUpdated aproximada al canal global y exactLocationUpdated solo a la sala

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-007 |
| Título | Difunde locationUpdated aproximada al canal global y exactLocationUpdated solo a la sala |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | Blindaje de /locations (commit f9b53da); M8 del plan maestro (ubicación sin guard) |
| Precondiciones | Gateway con servicio mockeado; socket con `professionalId` resuelto en la conexión. |
| Pasos | 1. Emitir `updateLocation` con un professionalId distinto en el payload.<br>2. Repetir con el profesional fuera de línea.<br>3. Repetir con un socket sin professionalId resuelto. |
| Datos de prueba | Profesional 42; exacta (-25.3,-57.6), aproximada (-25.31,-57.61) |
| Resultado esperado | Se usa el id de la conexión; el canal global `locationUpdated` lleva solo la aproximada; la sala del profesional recibe `exactLocationUpdated`; offline no difunde globalmente; sin id propio → `success:false`. |
| Automatizado en | `src/api/locations/gateway/locations.gateway.spec.ts` — `nunca confía en un professionalId mandado por el cliente — usa el resuelto en la conexión`; `no difunde por el canal global si el profesional no esta en linea`; `debe rechazar la actualización si el socket no resolvió un professionalId propio` |

### CP-BE-LOC-031 — Unitarios de la ola W4 en el gateway y el guard del WebSocket

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-031 |
| Título | Gateway y WsJwtGuard: solo tokens de acceso de cuentas activas, payload validado y revocación de la sala exacta |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-073 (token de acceso y cuenta activa), DEF-BE-074 (validación del payload WS), DEF-BE-075 (revocación de suscriptores) |
| Precondiciones | Jest; JwtService, LocationsService y socket mockeados. |
| Pasos | 1. Conectar con refresh/temp token y con cuenta inactiva.<br>2. Emitir updateLocation con payloads inválidos.<br>3. Emitir con un suscriptor que dejó de estar autorizado. |
| Datos de prueba | Payloads `{latitude: 999}`, `{latitude: 'abc'}`, `{}`; sockets mock en la sala `professional:42`. |
| Resultado esperado | Desconexión, `locationUpdateError` sin persistir ni difundir, y el suscriptor revocado sale de la sala (`subscriptionRevoked`). |
| Automatizado en | `src/api/locations/gateway/locations.gateway.spec.ts`, `src/modules/auth/guards/ws-jwt.guard.spec.ts`, `src/modules/professional-position-db/services/professional-position-db.service.spec.ts` — `DEF-BE-073`, `DEF-BE-074`, `DEF-BE-075` |

## Ola W4: e2e real de locations, WebSocket y bitácora

CP-BE-LOC-008 — sin token -> 401 en TODOS los endpoints de locations

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-008 |
| Título | sin token -> 401 en TODOS los endpoints de locations |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | sin token -> 401 en TODOS los endpoints de locations |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `sin token -> 401 en TODOS los endpoints de locations` |

### CP-BE-LOC-009 — un cliente sin perfil profesional no puede actualizar su ubicación ni cambiar el estado online (404)

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-009 |
| Título | un cliente sin perfil profesional no puede actualizar su ubicación ni cambiar el estado online (404) |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | un cliente sin perfil profesional no puede actualizar su ubicación ni cambiar el estado online (404) |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `un cliente sin perfil profesional no puede actualizar su ubicación ni cambiar el estado online (404)` |

### CP-BE-LOC-010 — validación de update: latitud/longitud fuera de rango o no numéricas y datos negativos -> 400 con el campo

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-010 |
| Título | validación de update: latitud/longitud fuera de rango o no numéricas y datos negativos -> 400 con el campo |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | validación de update: latitud/longitud fuera de rango o no numéricas y datos negativos -> 400 con el campo |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `validación de update: latitud/longitud fuera de rango o no numéricas y datos negativos -> 400 con el campo` |

### CP-BE-LOC-011 — nearby, area y distance validan sus parámetros (400) y online-count responde un entero

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-011 |
| Título | nearby, area y distance validan sus parámetros (400) y online-count responde un entero |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | nearby, area y distance validan sus parámetros (400) y online-count responde un entero |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `nearby, area y distance validan sus parámetros (400) y online-count responde un entero` |

### CP-BE-LOC-012 — el profesional actualiza su ubicación (200) y nearby/area la devuelven APROXIMADA, nunca la exacta

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-012 |
| Título | el profesional actualiza su ubicación (200) y nearby/area la devuelven APROXIMADA, nunca la exacta |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | el profesional actualiza su ubicación (200) y nearby/area la devuelven APROXIMADA, nunca la exacta |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `el profesional actualiza su ubicación (200) y nearby/area la devuelven APROXIMADA, nunca la exacta` |

### CP-BE-LOC-013 — un profesional que se pone offline desaparece de nearby

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-013 |
| Título | un profesional que se pone offline desaparece de nearby |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | un profesional que se pone offline desaparece de nearby |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `un profesional que se pone offline desaparece de nearby` |

### CP-BE-LOC-014 — coordenada exacta: el propio profesional y el admin 200; un desconocido, otro profesional y un cliente sin servicio 403; id que no es UUID 400; inexistente 404

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-014 |
| Título | coordenada exacta: el propio profesional y el admin 200; un desconocido, otro profesional y un cliente sin servicio 403; id que no es UUID 400; inexistente 404 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | coordenada exacta: el propio profesional y el admin 200; un desconocido, otro profesional y un cliente sin servicio 403; id que no es UUID 400; inexistente 404 |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `coordenada exacta: el propio profesional y el admin 200; un desconocido, otro profesional y un cliente sin servicio 403; id que no es UUID 400; inexistente 404` |

### CP-BE-LOC-015 — la coordenada exacta la ve el cliente con servicio ACCEPTED/IN_PROGRESS y deja de verla al completarse

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-015 |
| Título | la coordenada exacta la ve el cliente con servicio ACCEPTED/IN_PROGRESS y deja de verla al completarse |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | la coordenada exacta la ve el cliente con servicio ACCEPTED/IN_PROGRESS y deja de verla al completarse |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `la coordenada exacta la ve el cliente con servicio ACCEPTED/IN_PROGRESS y deja de verla al completarse` |

### CP-BE-LOC-016 — sin token el servidor cierra el socket y no recibe difusiones

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-016 |
| Título | sin token el servidor cierra el socket y no recibe difusiones |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | sin token el servidor cierra el socket y no recibe difusiones |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `sin token el servidor cierra el socket y no recibe difusiones` |

### CP-BE-LOC-017 — token basura

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-017 |
| Título | token basura |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | token basura |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `token basura` |

### CP-BE-LOC-018 — un token válido de profesional mantiene la conexión (por auth.token y por cabecera Authorization)

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-018 |
| Título | un token válido de profesional mantiene la conexión (por auth.token y por cabecera Authorization) |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | un token válido de profesional mantiene la conexión (por auth.token y por cabecera Authorization) |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `un token válido de profesional mantiene la conexión (por auth.token y por cabecera Authorization)` |

### CP-BE-LOC-019 — DEF-BE-073: un refresh token o un token temporal NO sirven para abrir el WebSocket

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-019 |
| Título | DEF-BE-073: un refresh token o un token temporal NO sirven para abrir el WebSocket |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-073: un refresh token o un token temporal NO sirven para abrir el WebSocket |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `DEF-BE-073: un refresh token o un token temporal NO sirven para abrir el WebSocket` |

### CP-BE-LOC-020 — DEF-BE-073: un token válido de una cuenta bloqueada no abre el WebSocket

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-020 |
| Título | DEF-BE-073: un token válido de una cuenta bloqueada no abre el WebSocket |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-073: un token válido de una cuenta bloqueada no abre el WebSocket |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `DEF-BE-073: un token válido de una cuenta bloqueada no abre el WebSocket` |

### CP-BE-LOC-021 — un cliente sin servicio recibe locationUpdated (aproximada) < 2 s y NUNCA exactLocationUpdated

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-021 |
| Título | un cliente sin servicio recibe locationUpdated (aproximada) < 2 s y NUNCA exactLocationUpdated |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | un cliente sin servicio recibe locationUpdated (aproximada) < 2 s y NUNCA exactLocationUpdated |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `un cliente sin servicio recibe locationUpdated (aproximada) < 2 s y NUNCA exactLocationUpdated` |

### CP-BE-LOC-022 — un usuario sin el servicio asignado no puede suscribirse a la sala y no recibe la exacta

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-022 |
| Título | un usuario sin el servicio asignado no puede suscribirse a la sala y no recibe la exacta |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | un usuario sin el servicio asignado no puede suscribirse a la sala y no recibe la exacta |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `un usuario sin el servicio asignado no puede suscribirse a la sala y no recibe la exacta` |

### CP-BE-LOC-023 — el cliente con servicio ACCEPTED se suscribe, recibe la exacta < 2 s y deja de recibirla al desuscribirse

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-023 |
| Título | el cliente con servicio ACCEPTED se suscribe, recibe la exacta < 2 s y deja de recibirla al desuscribirse |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | el cliente con servicio ACCEPTED se suscribe, recibe la exacta < 2 s y deja de recibirla al desuscribirse |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `el cliente con servicio ACCEPTED se suscribe, recibe la exacta < 2 s y deja de recibirla al desuscribirse` |

### CP-BE-LOC-024 — el admin puede suscribirse a la sala de cualquier profesional

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-024 |
| Título | el admin puede suscribirse a la sala de cualquier profesional |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | el admin puede suscribirse a la sala de cualquier profesional |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `el admin puede suscribirse a la sala de cualquier profesional` |

### CP-BE-LOC-025 — subscribe con professionalReferenceId inválido, inexistente o numérico -> subscriptionError (OBS-BE-W4-04: solo se acepta el referenceId público)

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-025 |
| Título | subscribe con professionalReferenceId inválido, inexistente o numérico -> subscriptionError (OBS-BE-W4-04: solo se acepta el referenceId público) |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | subscribe con professionalReferenceId inválido, inexistente o numérico -> subscriptionError (OBS-BE-W4-04: solo se acepta el referenceId público) |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `subscribe con professionalReferenceId inválido, inexistente o numérico -> subscriptionError (OBS-BE-W4-04: solo se acepta el referenceId público)` |

### CP-BE-LOC-025b — OBS-W4-02: un updateLocation emitido en el mismo instante de conectar ya se procesa con el profesional resuelto

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-025b |
| Título | OBS-W4-02: un updateLocation emitido en el mismo instante de conectar ya se procesa con el profesional resuelto |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | OBS-W4-02 (carrera de autenticación del WebSocket); el middleware del handshake autentica antes de aceptar eventos. |
| Precondiciones | Stack e2e; la app escucha en puerto efímero; cliente socket.io real. |
| Pasos | Reproducir las llamadas del test indicado en «Automatizado en»; el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios y servicios creados por API en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | El `updateLocation` emitido en el evento `connect` recibe `locationUpdateConfirmed` (nunca `locationUpdateError`). |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `OBS-W4-02: un updateLocation emitido en el mismo instante de conectar ya se procesa con el profesional resuelto` |

### CP-BE-LOC-025c — OBS-W4-02: un handshake sin token o con token inválido se rechaza antes de conectar (connect_error)

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-025c |
| Título | OBS-W4-02: un handshake sin token o con token inválido se rechaza antes de conectar (connect_error) |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | OBS-W4-02; DEF-BE-073. |
| Precondiciones | Stack e2e; cliente socket.io real. |
| Pasos | Reproducir las llamadas del test indicado en «Automatizado en»; el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios y servicios creados por API en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | El cliente recibe `connect_error` con mensaje `unauthorized` y nunca llega a conectarse. |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `OBS-W4-02: un handshake sin token o con token inválido se rechaza antes de conectar (connect_error)` |

### CP-BE-LOC-026 — un cliente (sin perfil profesional) no puede emitir updateLocation: recibe locationUpdateError y nadie recibe difusión

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-026 |
| Título | un cliente (sin perfil profesional) no puede emitir updateLocation: recibe locationUpdateError y nadie recibe difusión |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | un cliente (sin perfil profesional) no puede emitir updateLocation: recibe locationUpdateError y nadie recibe difusión |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `un cliente (sin perfil profesional) no puede emitir updateLocation: recibe locationUpdateError y nadie recibe difusión` |

### CP-BE-LOC-027 — un professionalId enviado en el payload se ignora: solo se actualiza el profesional del JWT

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-027 |
| Título | un professionalId enviado en el payload se ignora: solo se actualiza el profesional del JWT |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | un professionalId enviado en el payload se ignora: solo se actualiza el profesional del JWT |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `un professionalId enviado en el payload se ignora: solo se actualiza el profesional del JWT` |

### CP-BE-LOC-028 — DEF-BE-074: updateLocation por WebSocket valida el payload (latitud fuera de rango o no numérica no se guarda ni se difunde)

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-028 |
| Título | DEF-BE-074: updateLocation por WebSocket valida el payload (latitud fuera de rango o no numérica no se guarda ni se difunde) |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-074: updateLocation por WebSocket valida el payload (latitud fuera de rango o no numérica no se guarda ni se difunde) |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `DEF-BE-074: updateLocation por WebSocket valida el payload (latitud fuera de rango o no numérica no se guarda ni se difunde)` |

### CP-BE-LOC-029 — un profesional offline no difunde la posición global pero sí la exacta a su sala

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-029 |
| Título | un profesional offline no difunde la posición global pero sí la exacta a su sala |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | un profesional offline no difunde la posición global pero sí la exacta a su sala |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `un profesional offline no difunde la posición global pero sí la exacta a su sala` |

### CP-BE-LOC-030 — DEF-BE-075: al completarse el servicio el cliente deja de recibir la ubicación exacta aunque siga suscripto

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-030 |
| Título | DEF-BE-075: al completarse el servicio el cliente deja de recibir la ubicación exacta aunque siga suscripto |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-075: al completarse el servicio el cliente deja de recibir la ubicación exacta aunque siga suscripto |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `DEF-BE-075: al completarse el servicio el cliente deja de recibir la ubicación exacta aunque siga suscripto` |

### CP-BE-LOG-001 — una entrada de texto no exige consentimiento; con foto y sin IMAGE_USAGE_CONSENT -> 403 CONSENT_REQUIRED; con consentimiento -> 201

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOG-001 |
| Título | una entrada de texto no exige consentimiento; con foto y sin IMAGE_USAGE_CONSENT -> 403 CONSENT_REQUIRED; con consentimiento -> 201 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | una entrada de texto no exige consentimiento; con foto y sin IMAGE_USAGE_CONSENT -> 403 CONSENT_REQUIRED; con consentimiento -> 201 |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `una entrada de texto no exige consentimiento; con foto y sin IMAGE_USAGE_CONSENT -> 403 CONSENT_REQUIRED; con consentimiento -> 201` |

### CP-BE-LOG-002 — IDOR: ni otro cliente, ni otro profesional, ni el cliente dueño crean entradas; leen solo las partes y el admin

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOG-002 |
| Título | IDOR: ni otro cliente, ni otro profesional, ni el cliente dueño crean entradas; leen solo las partes y el admin |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | IDOR: ni otro cliente, ni otro profesional, ni el cliente dueño crean entradas; leen solo las partes y el admin |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `IDOR: ni otro cliente, ni otro profesional, ni el cliente dueño crean entradas; leen solo las partes y el admin` |

### CP-BE-LOG-003 — servicio inexistente 404; id no UUID 400; profesional sin asignar 403; servicio completado 409 al crear

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOG-003 |
| Título | servicio inexistente 404; id no UUID 400; profesional sin asignar 403; servicio completado 409 al crear |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | servicio inexistente 404; id no UUID 400; profesional sin asignar 403; servicio completado 409 al crear |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `servicio inexistente 404; id no UUID 400; profesional sin asignar 403; servicio completado 409 al crear` |

### CP-BE-LOG-004 — validación: sin nota ni foto 400; nota > 2000 caracteres 400; demasiadas fotos 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOG-004 |
| Título | validación: sin nota ni foto 400; nota > 2000 caracteres 400; demasiadas fotos 400 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | validación: sin nota ni foto 400; nota > 2000 caracteres 400; demasiadas fotos 400 |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `validación: sin nota ni foto 400; nota > 2000 caracteres 400; demasiadas fotos 400` |

### CP-BE-LOG-005 — borrar una entrada: solo su autor (otro 403); desconocida 404; después ya no se lista

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOG-005 |
| Título | borrar una entrada: solo su autor (otro 403); desconocida 404; después ya no se lista |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | borrar una entrada: solo su autor (otro 403); desconocida 404; después ya no se lista |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `borrar una entrada: solo su autor (otro 403); desconocida 404; después ya no se lista` |

### CP-BE-LOG-006 — el consentimiento de fotos de OTRO profesional no habilita al primero

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOG-006 |
| Título | el consentimiento de fotos de OTRO profesional no habilita al primero |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M8 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (auth de WebSockets); DEF-BE-073..075 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. La app escucha en un puerto efímero (app.listen(0)) y los sockets son clientes socket.io reales. Profesionales, clientes y servicios se crean por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | el consentimiento de fotos de OTRO profesional no habilita al primero |
| Automatizado en | `test/e2e-real/locations-ws-bitacora.e2e-real-spec.ts` — `el consentimiento de fotos de OTRO profesional no habilita al primero` |

### CP-BE-LOC-031 — Emite un ticket de realtime de un solo uso

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-031 |
| Título | Emite un ticket de realtime de un solo uso |
| Tipo / Nivel | unitaria + e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md (contrato del socket de ubicación) |
| Precondiciones | Access token válido. |
| Pasos | 1. `POST /v1/realtime/ticket`.<br>2. Conectar el socket con `auth.ticket`. |
| Datos de prueba | Usuarios creados por API o mocks; sin datos reales. |
| Resultado esperado | 201 con `{ticket, expiresIn: 60}` y conexión aceptada; sin token 401; más de 20 por minuto 429. |
| Automatizado en | `realtime-ticket.service.spec.ts`, `realtime.controller.spec.ts`, `test/e2e-real/realtime-socket.e2e-real-spec.ts` |

### CP-BE-LOC-032 — Rechaza un ticket reutilizado, inventado o vencido

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-032 |
| Título | Rechaza un ticket reutilizado, inventado o vencido |
| Tipo / Nivel | unitaria + e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md (contrato del socket de ubicación) |
| Precondiciones | Ticket ya consumido. |
| Pasos | 1. Conectar con el mismo ticket dos veces. |
| Datos de prueba | Usuarios creados por API o mocks; sin datos reales. |
| Resultado esperado | Segunda conexión `connect_error: unauthorized`, aunque venga también un token. |
| Automatizado en | `locations.gateway.spec.ts`, `realtime-socket.e2e-real-spec.ts` |

### CP-BE-LOC-033 — Cierra el socket al vencer la sesión

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-033 |
| Título | Cierra el socket al vencer la sesión |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md (contrato del socket de ubicación) |
| Precondiciones | Temporizadores falsos. |
| Pasos | 1. Conectar con `accessExp` próximo.<br>2. Avanzar el reloj. |
| Datos de prueba | Usuarios creados por API o mocks; sin datos reales. |
| Resultado esperado | Emite `sessionExpired {}` y desconecta; el guard rechaza mensajes de sesiones vencidas. |
| Automatizado en | `locations.gateway.spec.ts`, `ws-jwt.guard.spec.ts` |

### CP-BE-LOC-034 — Identifica al profesional solo por referenceId en los eventos

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-034 |
| Título | Identifica al profesional solo por referenceId en los eventos |
| Tipo / Nivel | unitaria + e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md (contrato del socket de ubicación) |
| Precondiciones | Profesional aprobado. |
| Pasos | 1. Emitir `updateLocation` y leer los eventos. |
| Datos de prueba | Usuarios creados por API o mocks; sin datos reales. |
| Resultado esperado | Payloads con `professionalReferenceId`, sin id numérico ni la entidad. |
| Automatizado en | `locations.gateway.spec.ts`, `realtime-socket.e2e-real-spec.ts` |

### CP-BE-LOC-035 — Limita el ritmo de `updateLocation`

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-035 |
| Título | Limita el ritmo de `updateLocation` |
| Tipo / Nivel | unitaria + e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md (contrato del socket de ubicación) |
| Precondiciones | Valores por defecto. |
| Pasos | 1. Enviar dos ubicaciones seguidas. |
| Datos de prueba | Usuarios creados por API o mocks; sin datos reales. |
| Resultado esperado | La segunda recibe `locationUpdateError` `THROTTLED` con `retryAfterMs`. |
| Automatizado en | `locations.gateway.spec.ts`, `realtime-socket.e2e-real-spec.ts` |

### CP-BE-LOC-036 — Limita la difusión aproximada por profesional

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-036 |
| Título | Limita la difusión aproximada por profesional |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md (contrato del socket de ubicación) |
| Precondiciones | Temporizadores falsos. |
| Pasos | 1. Enviar varias ubicaciones dentro de 15 s. |
| Datos de prueba | Usuarios creados por API o mocks; sin datos reales. |
| Resultado esperado | Un solo `locationUpdated` por intervalo; la sala exacta recibe todas. |
| Automatizado en | `locations.gateway.spec.ts` |

### CP-BE-LOC-037 — Revalida suscriptores con cache y desconecta cuentas inactivas

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-037 |
| Título | Revalida suscriptores con cache y desconecta cuentas inactivas |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md (contrato del socket de ubicación) |
| Precondiciones | Suscriptores mockeados. |
| Pasos | 1. Enviar ubicaciones dentro y fuera de la ventana de 30 s. |
| Datos de prueba | Usuarios creados por API o mocks; sin datos reales. |
| Resultado esperado | Una consulta por suscriptor por ventana; sin permiso sale de la sala; cuenta inactiva se desconecta. |
| Automatizado en | `locations.gateway.spec.ts` |
## Almacenamiento de ubicación

### CP-BE-LOC-040 — Guarda la posición viva y la da por vencida sin señal

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-040 |
| Título | Guarda la posición viva y la da por vencida sin señal |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Almacenamiento de ubicación" |
| Precondiciones | Jest con clientes mockeados. |
| Pasos | Guardar, leer dentro y fuera del TTL, buscar por radio y área. |
| Datos de prueba | Coordenadas ficticias; sin datos reales. |
| Resultado esperado | Coordenada exacta mientras hay señal; vencida no se publica. |
| Automatizado en | `src/modules/live-position-db/services/live-position-db.service.spec.ts` |

### CP-BE-LOC-041 — Degrada sin lanzar cuando Redis falla

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-041 |
| Título | Degrada sin lanzar cuando Redis falla |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Almacenamiento de ubicación" |
| Precondiciones | Jest con clientes mockeados. |
| Pasos | Hacer fallar escritura y búsqueda. |
| Datos de prueba | Coordenadas ficticias; sin datos reales. |
| Resultado esperado | El ping no falla; la búsqueda devuelve null y se usa Postgres. |
| Automatizado en | `src/modules/live-position-db/services/live-position-db.service.spec.ts` |

### CP-BE-LOC-042 — Crea el histórico time-series con retención

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-042 |
| Título | Crea el histórico time-series con retención |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Almacenamiento de ubicación" |
| Precondiciones | Jest con clientes mockeados. |
| Pasos | Preparar la colección ausente, al día y con otra retención. |
| Datos de prueba | Coordenadas ficticias; sin datos reales. |
| Resultado esperado | Se crea, no se toca o se ajusta con collMod. |
| Automatizado en | `src/modules/location-history-db/services/location-history-db.service.spec.ts` |

### CP-BE-LOC-043 — Muestrea, escribe en lotes y purga

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-043 |
| Título | Muestrea, escribe en lotes y purga |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Almacenamiento de ubicación" |
| Precondiciones | Jest con clientes mockeados. |
| Pasos | Registrar varios puntos, vaciar y purgar un profesional. |
| Datos de prueba | Coordenadas ficticias; sin datos reales. |
| Resultado esperado | Un punto cada 30 s por profesional; errores de Mongo no se propagan. |
| Automatizado en | `src/modules/location-history-db/services/location-history-db.service.spec.ts` |

### CP-BE-LOC-044 — nearby y area publican la posición aproximada

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-044 |
| Título | nearby y area publican la posición aproximada |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Almacenamiento de ubicación" |
| Precondiciones | Stack e2e local; fixture admin. |
| Pasos | Enviar pings y consultar nearby y area. |
| Datos de prueba | Coordenadas ficticias; sin datos reales. |
| Resultado esperado | El profesional aparece con posición aproximada, nunca la exacta. |
| Automatizado en | `test/e2e-real/ubicacion-almacenamiento.e2e-real-spec.ts` |

### CP-BE-LOC-045 — La coordenada exacta sale de la posición viva

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-045 |
| Título | La coordenada exacta sale de la posición viva |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Almacenamiento de ubicación" |
| Precondiciones | Stack e2e local; fixture admin. |
| Pasos | Enviar dos pings seguidos y leer la exacta y Postgres. |
| Datos de prueba | Coordenadas ficticias; sin datos reales. |
| Resultado esperado | La exacta es la del segundo; Postgres conserva la del primero. |
| Automatizado en | `test/e2e-real/ubicacion-almacenamiento.e2e-real-spec.ts` |

### CP-BE-LOC-046 — El histórico es time-series de 90 días

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-046 |
| Título | El histórico es time-series de 90 días |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Almacenamiento de ubicación" |
| Precondiciones | Stack e2e local; fixture admin. |
| Pasos | Vaciar el buffer y leer la metadata de la colección. |
| Datos de prueba | Coordenadas ficticias; sin datos reales. |
| Resultado esperado | type timeseries, expireAfterSeconds 90 días, un punto. |
| Automatizado en | `test/e2e-real/ubicacion-almacenamiento.e2e-real-spec.ts` |

### CP-BE-LOC-047 — La baja de cuenta purga posición e histórico

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-047 |
| Título | La baja de cuenta purga posición e histórico |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Almacenamiento de ubicación" |
| Precondiciones | Stack e2e local; fixture admin. |
| Pasos | Pedir la baja, vencer la gracia y correr el job. |
| Datos de prueba | Coordenadas ficticias; sin datos reales. |
| Resultado esperado | Sin posición en Redis ni puntos en location_pings. |
| Automatizado en | `test/e2e-real/ubicacion-almacenamiento.e2e-real-spec.ts` |

### CP-BE-LOC-048 — Los booleanos de la búsqueda cercana distinguen verdadero de falso

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-048 |
| Título | Los booleanos de la búsqueda cercana distinguen verdadero de falso |
| Tipo / Nivel | unitaria |
| Prioridad | P2 |
| Datos de prueba | `true`, `1`, `false`, `0`, `si` |
| Resultado esperado | `true`/`1` y `false`/`0` se interpretan; otro valor es inválido; sin enviar queda en `true`. |
| Automatizado en | `src/api/locations/dtos/request/find-nearby-query.dto.spec.ts` |

### CP-BE-LOC-049 — Alinea los filtros geográficos a la grilla de ofuscación y mide la distancia al centro de la celda

| Campo | Contenido |
|---|---|
| ID | CP-BE-LOC-049 |
| Título | Alinea los filtros geográficos a la grilla de ofuscación y mide la distancia al centro de la celda |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | Matriz S2, S2-API3 (filtros por distancia sobre la coordenada exacta) |
| Precondiciones | Funciones puras de `location-obfuscation.helper.ts`; mocks en los servicios. |
| Pasos | 1. Alinear un rectángulo de radio 5 km.<br>2. Mover los bordes dentro de una celda.<br>3. Evaluar dos puntos de la misma celda.<br>4. Medir la distancia desde un origen a dos puntos de la misma celda.<br>5. `/locations/area` con bordes alineados. |
| Datos de prueba | LAT -25.286712, LNG -57.647031; rectángulo -25.29/-25.28, -57.64/-57.63 |
| Resultado esperado | Bordes sobre múltiplos de 0.002° que cubren lo pedido; el rectángulo no cambia dentro de la celda; los puntos de una celda entran o salen juntos; misma distancia para toda la celda; `/locations/area` consulta con `gte`/`lt` alineados. |
| Automatizado en | `src/api/locations/helpers/location-obfuscation.helper.spec.ts` — `filtros geográficos alineados a la grilla (CP-BE-LOC-049)`; `src/api/locations/services/locations.service.spec.ts` — `getProfessionalsByArea`; `src/modules/professionals-db/services/professionals-db.service.spec.ts` — `debe aplicar el filtro geográfico con bordes alineados a la grilla de ofuscación` |
