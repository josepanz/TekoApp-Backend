# Informe de ejecución QA — E2E real (smoke) — fix/s2-owasp-remaining

| Campo | Valor |
|---|---|
| Fecha y hora | 2027-01-02 10:32 |
| Repo | TekoApp-Backend |
| Rama | `fix/s2-owasp-remaining` |
| Commit | `5a12223` (roadmap e informes sin commitear al correr; código idéntico) |
| Entorno | compose e2e (docker-compose.e2e.yml, .env.e2e), Node v22.16.0, Docker 29.6.2, build dfc4efb |
| Comando | `pnpm test:e2e:real error-contract ratings-tips-disputas pagos-promos uploads-presigned idor-dominios marketplace onboarding-profesional ubicacion-almacenamiento admin-lecturas smoke --json --outputFile=coverage/jest-e2e.json` |
| Ejecutor | ejecución local automatizada |

## 1. Resumen

| Suites | Casos | Pasaron | Fallaron | Omitidos | Duración |
|---|---|---|---|---|---|
| 10 (0 con fallo) | 257 | 257 | 0 | 0 | 4 min 12 s |

## 2. Resultados por caso

| Caso CP | Suite | Caso (it) | Estado |
|---|---|---|---|
| CP-BE-ADM-040 | `test/e2e-real/admin-lecturas.e2e-real-spec.ts` | Lecturas de staff (e2e real) el detalle de un pago trae partes, saldo reembolsable y reembolsos | passed |
| CP-BE-ADM-041 | `test/e2e-real/admin-lecturas.e2e-real-spec.ts` | Lecturas de staff (e2e real) un pago inexistente responde 404 y las rutas literales siguen resolviendo | passed |
| CP-BE-ADM-042 | `test/e2e-real/admin-lecturas.e2e-real-spec.ts` | Lecturas de staff (e2e real) el staff ve el detalle de una categoría oculta | passed |
| CP-BE-ADM-043 | `test/e2e-real/admin-lecturas.e2e-real-spec.ts` | Lecturas de staff (e2e real) un cliente no accede a ninguno de los dos detalles | passed |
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
| CP-BE-ONB-001 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals un usuario registrado se postula y queda PENDING, no disponible | passed |
| CP-BE-ONB-002 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals DEF-BE-015: la doble postulación (USER_ALREADY_PROFESSIONAL) debe responder 409 | passed |
| CP-BE-ONB-003 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals una categoría inexistente se rechaza con 400 y mensaje claro | passed |
| CP-BE-ONB-004 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals body inválido (sin categoryId, tarifa negativa, descripción vacía) -> 400 con detalle por campo | passed |
| CP-BE-ONB-005 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals sin JWT -> 401 | passed |
| CP-BE-ONB-006 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals un usuario sin perfil profesional recibe 404 en GET /professionals/me | passed |
| CP-BE-ONB-034 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Visibilidad pública de postulantes DEF-BE-023: un cliente no puede ver el perfil de un postulante PENDING (por id ni por referenceId) | passed |
| CP-BE-ONB-035 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Visibilidad pública: listados de postulantes DEF-BE-023: el listado, la búsqueda por skills y los cercanos no devuelven postulantes PENDING a un cliente | passed |
| CP-BE-ONB-036 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Visibilidad pública: listados de postulantes DEF-BE-023: admin ve al postulante PENDING (lista, id, referenceId, services, stats) y el propio profesional se ve a sí mismo | passed |
| CP-BE-ONB-037 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Visibilidad pública: listados de postulantes DEF-BE-023: un profesional APPROVED sí es visible para el cliente; REJECTED y SUSPENDED dejan de serlo (id, referenceId y listado) | passed |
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
| CP-BE-ONB-022 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales admin verifica: APPROVED + VERIFIED; admin rechaza: REJECTED; id inexistente 404; sin JWT 401 | passed |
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
| CP-BE-AUTH-001 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real healthcheck (version-neutral): Postgres, Mongo y Redis reales en up | passed |
| CP-BE-AUTH-002 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real GET /auth/public-key devuelve el PEM publico generado para el E2E | passed |
| CP-BE-AUTH-003 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real cliente sin identificar o desconocido -> 401 | passed |
| CP-BE-AUTH-004 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real nonce + RSA -> login admin -> /auth/scope | passed |
| CP-BE-AUTH-005 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real endpoint protegido sin token -> 401 | passed |
| CP-BE-AUTH-006 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real usuario sin permiso -> 403 en endpoint de staff | passed |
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

Ninguno abierto. En la primera corrida fallaron 8 casos de `uploads-presigned` e `idor-dominios`: el nuevo nombre de
objeto tenía 32 hex y los adjuntos de servicio/bitácora y el avatar validan 16 hex (`storage-access-db.service.ts`,
`avatar-key.const.ts`). Corregido en la misma rama (commit `5a12223`: 16 hex con 64 bits de crypto); esta corrida
es posterior al arreglo.

## 4. Desvíos y observaciones

- Alcance: solo las suites que tocan los cambios de la rama (contrato de error y cabeceras, propinas, pagos y
  export, subidas y claves S3, rechazo de ofertas, documentos y portfolio, almacenamiento, lecturas de staff, smoke).
- Sin flakies ni omitidos.
- El cupo global por usuario (`USER_GLOBAL_RATE_LIMIT`) corre con `RATE_LIMIT_MULTIPLIER=1000` del stack e2e; su
  rechazo se cubre en unitarias (`user-global-rate-limit.interceptor.spec.ts`).

## 5. Evidencia

- Salida JSON de jest en `coverage/jest-e2e.json` (ignorado por git).
- Logs de la corrida en `test/qa/informes/artefactos/2027-01-02_e2e_s2-owasp-remaining/logs/` (ignorado por git; ver sección 7).

## 6. Veredicto

**APROBADO.** 257/257 en verde. Los errores de los logs están explicados en la sección 7: ninguno es un defecto.

## 7. Logs de servicios

Carpeta de artefactos (gitignoreada): `test/qa/informes/artefactos/2027-01-02_e2e_s2-owasp-remaining/logs/`. `app` es el stdout de la app in-process de jest (pino) y `app-stderr` su stderr; el resto es `docker compose -f docker-compose.e2e.yml logs` por contenedor.

| Servicio | Archivo | Líneas | ERROR/FATAL | 5xx | No manejados | WARN |
|---|---|---|---|---|---|---|
| app | `app.log` | 464911 | 1 (0 fatal) | 1 | 0 | 491 |
| app-stderr | `app-stderr.log` | 32870 | 2 (0 fatal) | 0 | 0 | 0 |
| guardian-postgres | `guardian-postgres.log` | 61 | 1 (1 fatal) | 0 | 0 | 1 |
| guardian | `guardian.log` | 10 | 0 (0 fatal) | 0 | 0 | 0 |
| mailhog | `mailhog.log` | 384347 | 0 (0 fatal) | 0 | 0 | 0 |
| minio | `minio.log` | 24 | 0 (0 fatal) | 0 | 0 | 0 |
| mongo | `mongo.log` | 6284 | 0 (0 fatal) | 0 | 0 | 3 |
| postgres | `postgres.log` | 214 | 52 (1 fatal) | 0 | 0 | 0 |
| redis | `redis.log` | 37 | 0 (0 fatal) | 0 | 0 | 1 |

**Atención: 1 respuesta(s) 5xx y 0 error(es) no manejado(s) en los logs. Con tests en verde igual impiden el veredicto APROBADO hasta explicarlos (caso negativo esperado, con su CP) o registrarlos como DEF.**

### Primeras 10 líneas de error por servicio

#### app

```text
ERROR: Error | GET /tekoapp-backend/api/healthcheck - (503 - SERVICE_UNAVAILABLE) | Trace ID: 89c4d914-edcc-49bc-b7f0-cd5bb7450644
```

#### app-stderr

```text
ERROR: [Nest] 21208  - 02/01/2027, 10:29:46 a. m.   ERROR [Testing] Health Check has failed! {"postgres_database":{"status":"up"},"mongodb_database":{"status":"up"},"redis":{"status":"up"},"storage_disk":{"status":"up"},"memory_heap":{"message":"Used heap exceeded the set threshold","status":"down"}...
ERROR: [Nest] 21208  - 02/01/2027, 10:29:47 a. m.   ERROR [Testing] Health Check has failed! {"postgres_database":{"status":"up"},"mongodb_database":{"status":"up"},"redis":{"status":"up"},"storage_disk":{"status":"up"},"memory_heap":{"message":"Used heap exceeded the set threshold","status":"down"}...
```

#### guardian-postgres

```text
FATAL: .2027-01-02 13:18:23.756 UTC [86] FATAL:  the database system is shutting down
```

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
FATAL: 2027-01-02 13:18:27.204 UTC [82] FATAL:  database "tekoapp_e2e" does not exist
ERROR: 2027-01-02 13:21:27.905 UTC [359] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 13:21:28.543 UTC [360] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 13:21:29.105 UTC [359] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 13:21:29.703 UTC [359] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 13:21:30.315 UTC [359] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 13:21:30.879 UTC [509] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 13:21:31.460 UTC [360] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 13:21:32.067 UTC [359] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2027-01-02 13:21:32.628 UTC [509] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
```

#### redis

Ninguna.

### Revisión

Sin defectos: el único 5xx y los errores se explican abajo.

- `app` 503 en `GET /healthcheck` y `app-stderr` "Health Check has failed": es la llamada de calentamiento de
  CP del smoke de healthcheck (`smoke.e2e-real-spec.ts:42`, sin `expect`); el indicador `memory_heap` del proceso de
  jest (10 suites in-process) superó el umbral. La consulta verificada (`/admin/healthcheck/details`) respondió 200 con
  Postgres, Mongo y Redis `up`. Ajeno a los cambios.
- `postgres`: 51 `duplicate key` (`tips_payment_id_key`, `ratings_user_id_professional_id_service_id…`,
  `rating_reports_rating_id_reporter_id_key`) son los casos negativos de doble propina, doble calificación y doble
  reporte (la API los traduce a 400/409); el `FATAL database "tekoapp_e2e" does not exist` es del arranque del
  contenedor antes de `prisma migrate deploy`.
- `guardian-postgres` FATAL "shutting down": apagado de una corrida previa del contenedor.
