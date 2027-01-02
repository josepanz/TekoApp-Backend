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

### Pendientes (`it.todo`)

- El marketplace de servicios devuelve del cliente solo nombre y avatar (DTO de respuesta, S2-API3).
- El profesional asignado no modifica los montos acordados del servicio (reglas de edición por rol).
- El perfil y los listados de profesionales no exponen contacto, documento ni ubicación exacta (DTO de respuesta, S2-API3).
