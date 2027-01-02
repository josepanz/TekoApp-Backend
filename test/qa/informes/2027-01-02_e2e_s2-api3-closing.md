# Informe de ejecución QA — E2E real (smoke) — fix/s2-api3-closing

| Campo | Valor |
|---|---|
| Fecha y hora | 2027-01-02 09:32 |
| Repo | TekoApp-Backend |
| Rama | `fix/s2-api3-closing` |
| Commit | `a16fa06` (árbol con cambios sin commitear) |
| Entorno | compose e2e (docker-compose.e2e.yml, .env.e2e), Node v22.16.0, Docker 29.6.2, build dfc4efb |
| Comando | `pnpm test:e2e:real ratings-tips-disputas cumplimiento presupuesto-contrato idor-dominios marketplace locations-ws-bitacora ubicacion-almacenamiento --json` |
| Ejecutor | ejecución local automatizada |

## 1. Resumen

| Suites | Casos | Pasaron | Fallaron | Omitidos | Duración |
|---|---|---|---|---|---|
| 7 (0 con fallo) | 194 | 194 | 0 | 0 | 2 min 28 s |

## 2. Resultados por caso

| Caso CP | Suite | Caso (it) | Estado |
|---|---|---|---|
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
| CP-BE-MKT-039 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Alcance de /locations según el estado del servicio DEF-BE-030: un profesional suspendido a mitad de servicio sigue visible (id y referenceId) para su cliente con servicio ACCEPTED/IN_PROGRESS; terceros y quien perdio el vinculo reciben 404 | passed |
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
| CP-BE-RAT-001 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) DEF-BE-063/071: una calificación anónima no expone la identidad del autor a un tercero en NINGÚN endpoint | passed |
| CP-BE-RAT-002 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) DEF-BE-063/071: tampoco se la expone al propio profesional calificado ni a otro profesional | passed |
| CP-BE-RAT-003 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) DEF-BE-063: la fila anónima no filtra al autor en createdBy | passed |
| CP-BE-RAT-003 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) DEF-BE-071: la reseña anónima del perfil público no filtra el userId del autor | passed |
| CP-BE-RAT-004 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) el autor SÍ ve su propia identidad, y el admin (ratings.audit:read) ve todo | passed |
| CP-BE-RAT-005 | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` | M7 Ratings, propinas y disputas (e2e real) Anonimato de la calificación (CLIENT_TO_PROFESSIONAL, isAnonymous) DEF-BE-066: listar por usuario (GET /ratings/user/:userId) no permite des-anonimizar por filtro | passed |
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
| CP-BE-LOC-044 | `test/e2e-real/ubicacion-almacenamiento.e2e-real-spec.ts` | Almacenamiento de ubicación (e2e real) nearby y area devuelven la posición aproximada del último ping, nunca la exacta | passed |
| CP-BE-LOC-045 | `test/e2e-real/ubicacion-almacenamiento.e2e-real-spec.ts` | Almacenamiento de ubicación (e2e real) la exacta sale de Redis (último ping) aunque Postgres siga con la primera | passed |
| CP-BE-LOC-046 | `test/e2e-real/ubicacion-almacenamiento.e2e-real-spec.ts` | Almacenamiento de ubicación (e2e real) el histórico es time-series con retención de 90 días y muestrea los pings | passed |
| CP-BE-LOC-047 | `test/e2e-real/ubicacion-almacenamiento.e2e-real-spec.ts` | Almacenamiento de ubicación (e2e real) al borrar la cuenta no queda posición en Redis ni puntos en el histórico | passed |

### Casos fallidos u omitidos

Ninguno.

## 3. Defectos encontrados

Ninguno. Casos nuevos: CP-BE-RAT-025 (reporte único por usuario y motivo solo para moderación, H-11), CP-BE-CMP-036 (disclosure de IA con campos públicos), CP-BE-BUD-028 (catálogo de materiales con lista cerrada) y CP-BE-IDOR-012 (filtro por zona alineado a la grilla).

## 4. Desvíos y observaciones

Solo se corrieron las suites tocadas o vecinas del cambio (ratings, cumplimiento, presupuestos y contratos, IDOR, marketplace, ubicación). En una corrida previa del mismo stack CP-BE-RAT-025 falló por un motivo de reporte de menos de 10 caracteres (validación del DTO, error del test); se corrigió el dato y esta corrida quedó en verde. Sin flakies ni omitidos.

## 5. Evidencia

- Salida JSON de jest en `coverage/jest-e2e.json` (ignorado por git).
- Logs de la corrida en `test/qa/informes/artefactos/2027-01-02_e2e_s2-api3-closing/logs/` (ignorado por git; ver sección 7).

## 6. Veredicto

APROBADO: 194 casos en verde, sin respuestas 5xx ni errores no manejados en los logs.

## 7. Logs de servicios

Carpeta de artefactos (gitignoreada): `test/qa/informes/artefactos/2027-01-02_e2e_s2-api3-closing/logs/`. `app` es el stdout de la app in-process de jest (pino) y `app-stderr` su stderr; el resto es `docker compose -f docker-compose.e2e.yml logs` por contenedor.

| Servicio | Archivo | Líneas | ERROR/FATAL | 5xx | No manejados | WARN |
|---|---|---|---|---|---|---|
| app | `app.log` | 240848 | 0 (0 fatal) | 0 | 0 | 377 |
| app-stderr | `app-stderr.log` | 16849 | 0 (0 fatal) | 0 | 0 | 0 |
| guardian-postgres | `guardian-postgres.log` | 60 | 0 (0 fatal) | 0 | 0 | 1 |
| guardian | `guardian.log` | 10 | 0 (0 fatal) | 0 | 0 | 0 |
| mailhog | `mailhog.log` | 138230 | 0 (0 fatal) | 0 | 0 | 0 |
| minio | `minio.log` | 24 | 0 (0 fatal) | 0 | 0 | 0 |
| mongo | `mongo.log` | 3457 | 0 (0 fatal) | 0 | 0 | 3 |
| postgres | `postgres.log` | 262 | 68 (0 fatal) | 0 | 0 | 0 |
| redis | `redis.log` | 22 | 0 (0 fatal) | 0 | 0 | 1 |

Sin respuestas 5xx ni errores no manejados en los logs (68 línea(s) ERROR/FATAL en total, ver abajo).

### Primeras 10 líneas de error por servicio

#### app

Ninguna.

#### app-stderr

Ninguna.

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
ERROR: 2027-01-02 12:26:33.114 UTC [430] ERROR:  duplicate key value violates unique constraint "ratings_user_id_professional_id_service_id_type_key"
ERROR: 2027-01-02 12:26:33.114 UTC [445] ERROR:  duplicate key value violates unique constraint "ratings_user_id_professional_id_service_id_type_key"
ERROR: 2027-01-02 12:26:33.116 UTC [429] ERROR:  duplicate key value violates unique constraint "ratings_user_id_professional_id_service_id_type_key"
ERROR: 2027-01-02 12:26:33.119 UTC [428] ERROR:  duplicate key value violates unique constraint "ratings_user_id_professional_id_service_id_type_key"
ERROR: 2027-01-02 12:26:33.120 UTC [442] ERROR:  duplicate key value violates unique constraint "ratings_user_id_professional_id_service_id_type_key"
ERROR: 2027-01-02 12:26:33.121 UTC [441] ERROR:  duplicate key value violates unique constraint "ratings_user_id_professional_id_service_id_type_key"
ERROR: 2027-01-02 12:26:33.121 UTC [440] ERROR:  duplicate key value violates unique constraint "ratings_user_id_professional_id_service_id_type_key"
ERROR: 2027-01-02 12:26:33.121 UTC [443] ERROR:  duplicate key value violates unique constraint "ratings_user_id_professional_id_service_id_type_key"
ERROR: 2027-01-02 12:26:33.208 UTC [446] ERROR:  duplicate key value violates unique constraint "ratings_user_id_professional_id_service_id_type_key"
ERROR: 2027-01-02 12:27:30.274 UTC [584] ERROR:  duplicate key value violates unique constraint "contracts_budget_option_id_key"
```

#### redis

Ninguna.

### Revisión

Sin 5xx ni errores no manejados. Las 68 líneas ERROR de Postgres son violaciones de clave única esperadas, acumuladas en las tres corridas sobre el mismo stack: `ratings_user_id_professional_id_service_id_type_key` (doble calificación, CP-BE-RAT), `contracts_budget_option_id_key` (contrato duplicado y carreras, CP-BE-CTR) y `rating_reports_rating_id_reporter_id_key` (reporte repetido, CP-BE-RAT-025); todas se responden como 409.
