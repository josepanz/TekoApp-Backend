# CP-IDOR — Acceso por dueño por dominio (Backend)

Casos de la matriz endpoint × rol × dueño de la Fase S (S2, A01 / API1 / API5) para los dominios que no tenían cobertura e2e propia: servicios, profesionales, promociones, fotos adjuntas y notificaciones. El resto de los dominios ya tiene sus casos en CP-MKT, CP-BUD, CP-CTR, CP-PAY, CP-TIP, CP-DIS, CP-RR, CP-RAT, CP-UPL, CP-LOC, CP-CMP y CP-SES.

### CP-BE-IDOR-001 — my-services con rol profesional no devuelve servicios a quien no tiene perfil profesional

| Campo | Contenido |
|---|---|
| ID | CP-BE-IDOR-001 |
| Título | my-services con rol profesional no devuelve servicios a quien no tiene perfil profesional |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | Roadmap Fase S, S2 A01 / API1 / API5 (matriz endpoint × rol × dueño) |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes y profesionales aprobados creados por API. |
| Pasos | GET /services/my-services?role=professional (con y sin status) con un cliente sin perfil profesional y sin token. |
| Datos de prueba | Usuarios, servicios, promociones y tokens creados en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | 200 con lista vacía; sin token 401. |
| Automatizado en | `test/e2e-real/idor-dominios.e2e-real-spec.ts` — `my-services con rol profesional no devuelve servicios a quien no tiene perfil profesional` |

### CP-BE-IDOR-002 — el detalle de un servicio PENDING muestra a cada profesional solo su oferta; el cliente dueño ve todas

| Campo | Contenido |
|---|---|
| ID | CP-BE-IDOR-002 |
| Título | el detalle de un servicio PENDING muestra a cada profesional solo su oferta; el cliente dueño ve todas |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | Roadmap Fase S, S2 A01 / API1 / API5 (matriz endpoint × rol × dueño) |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes y profesionales aprobados creados por API. |
| Pasos | Dos profesionales ofertan sobre un servicio PENDING; cada uno, el cliente dueño, otro cliente y una llamada sin token piden GET /services/:referenceId. |
| Datos de prueba | Usuarios, servicios, promociones y tokens creados en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | Cada profesional ve solo su oferta en requests; el dueño ve ambas; otro cliente 403; sin token 401. |
| Automatizado en | `test/e2e-real/idor-dominios.e2e-real-spec.ts` — `el detalle de un servicio PENDING muestra a cada profesional solo su oferta; el cliente dueño ve todas` |

### CP-BE-IDOR-003 — una solicitud no acepta como foto un archivo de otro usuario ni una key con carpetas; la subida propia sí

| Campo | Contenido |
|---|---|
| ID | CP-BE-IDOR-003 |
| Título | una solicitud no acepta como foto un archivo de otro usuario ni una key con carpetas; la subida propia sí |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | Roadmap Fase S, S2 A01 / API1 / API5 (matriz endpoint × rol × dueño) |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes y profesionales aprobados creados por API. |
| Pasos | Cliente A publica con su foto; cliente B intenta publicar con esa key y con keys con carpetas; luego con una subida propia. |
| Datos de prueba | Usuarios, servicios, promociones y tokens creados en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | 400 para keys ajenas o con carpetas, sin acceso de B a la foto de A (403); 201 con la subida propia. |
| Automatizado en | `test/e2e-real/idor-dominios.e2e-real-spec.ts` — `una solicitud no acepta como foto un archivo de otro usuario ni una key con carpetas; la subida propia sí` |

### CP-BE-IDOR-004 — la bitácora no acepta fotos de la solicitud de otro cliente ni keys con carpetas; la subida propia sí

| Campo | Contenido |
|---|---|
| ID | CP-BE-IDOR-004 |
| Título | la bitácora no acepta fotos de la solicitud de otro cliente ni keys con carpetas; la subida propia sí |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | Roadmap Fase S, S2 A01 / API1 / API5 (matriz endpoint × rol × dueño) |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes y profesionales aprobados creados por API. |
| Pasos | El profesional asignado a un servicio de cliente B agrega una entrada con la foto de una solicitud de cliente A y con una key con carpetas; luego con una subida propia. |
| Datos de prueba | Usuarios, servicios, promociones y tokens creados en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | 400 en los dos primeros intentos; 201 con la subida propia. |
| Automatizado en | `test/e2e-real/idor-dominios.e2e-real-spec.ts` — `la bitácora no acepta fotos de la solicitud de otro cliente ni keys con carpetas; la subida propia sí` |

### CP-BE-IDOR-005 — los servicios y estadísticas de un profesional solo los ven él y gestión; otro cliente u otro profesional 404; sin token 401

| Campo | Contenido |
|---|---|
| ID | CP-BE-IDOR-005 |
| Título | los servicios y estadísticas de un profesional solo los ven él y gestión; otro cliente u otro profesional 404; sin token 401 |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | Roadmap Fase S, S2 A01 / API1 / API5 (matriz endpoint × rol × dueño) |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes y profesionales aprobados creados por API. |
| Pasos | GET /professionals/:id/services y /stats con el propio profesional, admin, otro cliente, otro profesional y sin token. |
| Datos de prueba | Usuarios, servicios, promociones y tokens creados en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | 200 para el dueño y admin; 404 sin datos para terceros; 401 sin token; las reseñas públicas siguen en 200. |
| Automatizado en | `test/e2e-real/idor-dominios.e2e-real-spec.ts` — `los servicios y estadísticas de un profesional solo los ven él y gestión; otro cliente u otro profesional 404; sin token 401` |

### CP-BE-IDOR-006 — validar o aplicar una promoción sobre la solicitud de otro cliente no la aplica ni registra uso

| Campo | Contenido |
|---|---|
| ID | CP-BE-IDOR-006 |
| Título | validar o aplicar una promoción sobre la solicitud de otro cliente no la aplica ni registra uso |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | Roadmap Fase S, S2 A01 / API1 / API5 (matriz endpoint × rol × dueño) |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes y profesionales aprobados creados por API. |
| Pasos | Cliente B valida y aplica una promoción con el serviceId de cliente A; luego la aplica cliente A; y una llamada sin token. |
| Datos de prueba | Usuarios, servicios, promociones y tokens creados en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | isValid/success false para B sin registrar PromotionUsage; success true para A; 401 sin token. |
| Automatizado en | `test/e2e-real/idor-dominios.e2e-real-spec.ts` — `validar o aplicar una promoción sobre la solicitud de otro cliente no la aplica ni registra uso` |

### CP-BE-IDOR-007 — no marca como leída ni borra la notificación de otro usuario; sin token 401

| Campo | Contenido |
|---|---|
| ID | CP-BE-IDOR-007 |
| Título | no marca como leída ni borra la notificación de otro usuario; sin token 401 |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | Roadmap Fase S, S2 A01 / API1 / API5 (matriz endpoint × rol × dueño) |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes y profesionales aprobados creados por API. |
| Pasos | Cliente A crea un aviso in-app; cliente B y un profesional llaman PUT /notifications/:id/read y DELETE /notifications/:id; luego sin token. |
| Datos de prueba | Usuarios, servicios, promociones y tokens creados en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | Sin efecto sobre el aviso de A (sigue en su bandeja y sin leer); la respuesta no incluye datos del aviso; 401 sin token. |
| Automatizado en | `test/e2e-real/idor-dominios.e2e-real-spec.ts` — `no marca como leída ni borra la notificación de otro usuario; sin token 401` |

### CP-BE-IDOR-008 — no borra el token de dispositivo de otro usuario; el dueño sí

| Campo | Contenido |
|---|---|
| ID | CP-BE-IDOR-008 |
| Título | no borra el token de dispositivo de otro usuario; el dueño sí |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | Roadmap Fase S, S2 A01 / API1 / API5 (matriz endpoint × rol × dueño) |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes y profesionales aprobados creados por API. |
| Pasos | Cliente A registra un token FCM; cliente B y un profesional lo intentan borrar por referenceId; sin token; luego el dueño. |
| Datos de prueba | Usuarios, servicios, promociones y tokens creados en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | 204 sin efecto para terceros (la fila sigue), 401 sin token; el dueño lo borra. |
| Automatizado en | `test/e2e-real/idor-dominios.e2e-real-spec.ts` — `no borra el token de dispositivo de otro usuario; el dueño sí` |

### CP-BE-IDOR-009 — el marketplace devuelve del cliente solo el nombre, la dirección reducida y coordenadas aproximadas; el dueño y el asignado ven todo

| Campo | Contenido |
|---|---|
| ID | CP-BE-IDOR-009 |
| Título | el marketplace devuelve del cliente solo el nombre, la dirección reducida y coordenadas aproximadas; el dueño y el asignado ven todo |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | Roadmap Fase S, S2 API3 (respuestas con campos explícitos), hallazgo H-05 de la matriz |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes y profesionales aprobados creados por API. |
| Pasos | Cliente A crea una solicitud con dirección "calle número, barrio, ciudad". Profesional B la consulta en GET /services/nearby, GET /services y GET /services/:id; admin en /services/nearby; el dueño en el detalle; profesional A la acepta y la consulta; profesional B vuelve a pedir el detalle. |
| Datos de prueba | Usuarios, servicios y tokens creados en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | Para B: `users` solo con id, referenceId, nombre y apellido; sin email, teléfono, documento ni `lastLogin`; `address` = "barrio, ciudad"; coordenadas desplazadas a menos de 0.0031° e `isLocationApproximate` true. Dueño, admin y asignado: dirección y coordenadas exactas (y contacto del cliente). B tras la asignación: 403. |
| Automatizado en | `test/e2e-real/idor-dominios.e2e-real-spec.ts` — `el marketplace devuelve del cliente solo el nombre, la dirección reducida y coordenadas aproximadas; el dueño y el asignado ven todo` |

### CP-BE-IDOR-010 — el perfil y los listados de profesionales no exponen contacto, documento ni ubicación exacta; el propio profesional y admin sí

| Campo | Contenido |
|---|---|
| ID | CP-BE-IDOR-010 |
| Título | el perfil y los listados de profesionales no exponen contacto, documento ni ubicación exacta; el propio profesional y admin sí |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | Roadmap Fase S, S2 API3 (respuestas con campos explícitos), hallazgo H-02 de la matriz |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes y profesionales aprobados creados por API. |
| Pasos | Profesional B fija una skill única, se marca disponible y registra una ubicación exacta. Un cliente sin servicios con él consulta GET /professionals/:id, GET /professionals (filtro por zona), /nearby y /search/skills; profesional A consulta /reference/:ref; un cliente con un servicio en curso con B pide su perfil; B pide /me; admin pide el perfil; y una llamada sin token. |
| Datos de prueba | Usuarios, servicios y tokens creados en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | Terceros: sin `userId`; `user` solo con referenceId, nombre, apellido y avatarUrl; sin email, teléfono, documento ni campos internos; coordenadas aproximadas (`isLocationApproximate` true). Cliente con servicio en curso: contacto y ubicación exacta. Propio profesional y admin: contacto y ubicación exacta, nunca el documento. Sin token 401. |
| Automatizado en | `test/e2e-real/idor-dominios.e2e-real-spec.ts` — `el perfil y los listados de profesionales no exponen contacto, documento ni ubicación exacta; el propio profesional y admin sí` |

### CP-BE-IDOR-011 — ni el profesional asignado ni el cliente modifican los montos acordados después de aceptar (409 SERVICE_PRICE_LOCKED)

| Campo | Contenido |
|---|---|
| ID | CP-BE-IDOR-011 |
| Título | ni el profesional asignado ni el cliente modifican los montos acordados después de aceptar (409 SERVICE_PRICE_LOCKED) |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | Matriz S2, hallazgo H-06 |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes y profesionales aprobados creados por API. |
| Pasos | Cliente A publica un servicio con `fixedPrice` 150000; profesional A lo acepta. Profesional A hace PUT /services/:id con `fixedPrice` 9999999 y con `hourlyRate` 9999999; cliente A con `fixedPrice` 1000. Cliente A reenvía `fixedPrice` 150000 junto con una nota. Se inicia y completa. |
| Datos de prueba | Usuarios, servicios y tokens creados en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | 409 `SERVICE_PRICE_LOCKED` en los tres intentos; el reenvío del mismo monto 200; el servicio termina con `fixedPrice` 150000. |
| Automatizado en | `test/e2e-real/idor-dominios.e2e-real-spec.ts` — `ni el profesional asignado ni el cliente modifican los montos acordados después de aceptar (409 SERVICE_PRICE_LOCKED)` |

### CP-BE-IDOR-012 — el filtro por zona responde igual para bordes dentro de la misma celda de la grilla

| Campo | Contenido |
|---|---|
| ID | CP-BE-IDOR-012 |
| Título | el filtro por zona responde igual para bordes dentro de la misma celda de la grilla |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | Matriz S2, S2-API3 (filtros por distancia sobre la coordenada exacta) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`). Usuarios y datos se crean por API en cada corrida. |
| Pasos | 1. Profesional B se marca disponible y registra la posición -25.2875, -57.6123 (a 0.0005° del borde de su celda de 0.002°).<br>2. Un cliente lista `/professionals` y `/professionals/nearby` con radio 1 km y el borde inferior del rectángulo 0.0003° por encima y por debajo de la posición.<br>3. Repite con el borde 0.003° por encima (fuera de la celda). |
| Datos de prueba | Radio 1 km; desplazamientos ±0.0003° y 0.003° |
| Resultado esperado | Con ambos bordes dentro de la celda el profesional aparece igual; con el borde fuera de la celda no aparece. |
| Automatizado en | `test/e2e-real/idor-dominios.e2e-real-spec.ts` — `el filtro por zona responde igual para bordes dentro de la misma celda de la grilla` |

### Pendientes (`it.todo`)

- Ninguno (H-06 pasó a CP-BE-IDOR-011).
