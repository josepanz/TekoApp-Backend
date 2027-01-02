# Informe de ejecución QA — E2E real (smoke) — feat/budget-item-selection

| Campo | Valor |
|---|---|
| Fecha y hora | 2027-01-02 00:03 |
| Repo | TekoApp-Backend |
| Rama | `feat/budget-item-selection` |
| Commit | `b654659` (árbol con cambios sin commitear) |
| Entorno | compose e2e (docker-compose.e2e.yml, .env.e2e), Node v22.16.0, Docker 29.6.2, build dfc4efb |
| Comando | `pnpm test:e2e:real presupuesto-variantes idor-dominios presupuesto-contrato marketplace pagos-promos --json` |
| Ejecutor | ejecución local automatizada |

## 1. Resumen

| Suites | Casos | Pasaron | Fallaron | Omitidos | Duración |
|---|---|---|---|---|---|
| 5 (0 con fallo) | 159 | 159 | 0 | 0 | 3 min 12 s |

## 2. Resultados por caso

| Caso CP | Suite | Caso (it) | Estado |
|---|---|---|---|
| CP-BE-IDOR-001 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Servicios my-services con rol profesional no devuelve servicios a quien no tiene perfil profesional | passed |
| CP-BE-IDOR-002 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Servicios el detalle de un servicio PENDING muestra a cada profesional solo su oferta; el cliente dueño ve todas | passed |
| CP-BE-IDOR-003 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Servicios una solicitud no acepta como foto un archivo de otro usuario ni una key con carpetas; la subida propia sí | passed |
| CP-BE-IDOR-004 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Servicios la bitácora no acepta fotos de la solicitud de otro cliente ni keys con carpetas; la subida propia sí | passed |
| CP-BE-IDOR-009 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Servicios el marketplace devuelve del cliente solo el nombre, la dirección reducida y coordenadas aproximadas; el dueño y el asignado ven todo | passed |
| CP-BE-IDOR-011 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Servicios ni el profesional asignado ni el cliente modifican los montos acordados después de aceptar (409 SERVICE_PRICE_LOCKED) | passed |
| CP-BE-IDOR-005 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Profesionales los servicios y estadísticas de un profesional solo los ven él y gestión; otro cliente u otro profesional 404; sin token 401 | passed |
| CP-BE-IDOR-010 | `test/e2e-real/idor-dominios.e2e-real-spec.ts` | Acceso por dueño en servicios, profesionales, promociones y notificaciones (e2e real) Profesionales el perfil y los listados de profesionales no exponen contacto, documento ni ubicación exacta; el propio profesional y admin sí | passed |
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
| CP-BE-BUD-001 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Catálogo de materiales el catálogo de materiales lista ítems y requiere sesión | passed |
| CP-BE-BUD-002 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Catálogo de materiales admin da de alta un ítem de catálogo, un cliente común no puede (403) y el ítem aparece en el listado | passed |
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

### Casos fallidos u omitidos

Ninguno.

## 3. Defectos encontrados

Ninguno. La corrida verifica la corrección de H-06 (matriz S2): precio bloqueado después de aceptar y presupuesto con ítems a elección.

## 4. Desvíos y observaciones

Suites corridas: solo las tocadas por H-06 (`presupuesto-variantes` nueva, `idor-dominios` con el `it.todo` de H-06 convertido en CP-BE-IDOR-011) y las que ejercitan el código modificado (`presupuesto-contrato`, `marketplace`, `pagos-promos`). Sin flakies ni omitidos. Stack e2e levantado desde cero con la migración `20270101150000_budget_item_selection` aplicada por `prisma migrate deploy` y bajado al terminar.

## 5. Evidencia

- Salida JSON de jest en `coverage/jest-e2e.json` (ignorado por git).
- Logs de la corrida en `test/qa/informes/artefactos/2027-01-02_e2e_budget-item-selection/logs/` (ignorado por git; ver sección 7).

## 6. Veredicto

APROBADO: 159/159 casos en verde, sin 5xx ni errores no manejados. Las 80 líneas ERROR de Postgres se explican en la sección 7.

## 7. Logs de servicios

Carpeta de artefactos (gitignoreada): `test/qa/informes/artefactos/2027-01-02_e2e_budget-item-selection/logs/`. `app` es el stdout de la app in-process de jest (pino) y `app-stderr` su stderr; el resto es `docker compose -f docker-compose.e2e.yml logs` por contenedor.

| Servicio | Archivo | Líneas | ERROR/FATAL | 5xx | No manejados | WARN |
|---|---|---|---|---|---|---|
| app | `app.log` | 440908 | 0 (0 fatal) | 0 | 0 | 451 |
| app-stderr | `app-stderr.log` | 0 | 0 (0 fatal) | 0 | 0 | 0 |
| guardian-postgres | `guardian-postgres.log` | 60 | 0 (0 fatal) | 0 | 0 | 1 |
| guardian | `guardian.log` | 10 | 0 (0 fatal) | 0 | 0 | 0 |
| mailhog | `mailhog.log` | 292963 | 0 (0 fatal) | 0 | 0 | 0 |
| minio | `minio.log` | 24 | 0 (0 fatal) | 0 | 0 | 0 |
| mongo | `mongo.log` | 3784 | 0 (0 fatal) | 0 | 0 | 3 |
| postgres | `postgres.log` | 298 | 80 (0 fatal) | 0 | 0 | 0 |
| redis | `redis.log` | 32 | 0 (0 fatal) | 0 | 0 | 1 |

Sin respuestas 5xx ni errores no manejados en los logs (80 línea(s) ERROR/FATAL en total, ver abajo).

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
ERROR: 2027-01-02 02:56:15.105 UTC [221] ERROR:  duplicate key value violates unique constraint "contracts_budget_option_id_key"
ERROR: 2027-01-02 02:56:15.336 UTC [221] ERROR:  duplicate key value violates unique constraint "contracts_budget_option_id_key"
ERROR: 2027-01-02 02:56:15.469 UTC [213] ERROR:  duplicate key value violates unique constraint "contracts_budget_option_id_key"
ERROR: 2027-01-02 02:56:15.606 UTC [240] ERROR:  duplicate key value violates unique constraint "contracts_budget_option_id_key"
ERROR: 2027-01-02 02:56:15.736 UTC [213] ERROR:  duplicate key value violates unique constraint "contracts_budget_option_id_key"
ERROR: 2027-01-02 02:56:15.863 UTC [240] ERROR:  duplicate key value violates unique constraint "contracts_budget_option_id_key"
ERROR: 2027-01-02 02:56:15.996 UTC [221] ERROR:  duplicate key value violates unique constraint "contracts_budget_option_id_key"
ERROR: 2027-01-02 02:56:16.128 UTC [221] ERROR:  duplicate key value violates unique constraint "contracts_budget_option_id_key"
ERROR: 2027-01-02 02:56:16.264 UTC [240] ERROR:  duplicate key value violates unique constraint "contracts_budget_option_id_key"
ERROR: 2027-01-02 02:56:16.404 UTC [213] ERROR:  duplicate key value violates unique constraint "contracts_budget_option_id_key"
```

#### redis

Ninguna.

### Revisión

Las 80 líneas ERROR de Postgres son `duplicate key` sobre `contracts_budget_option_id_key` (40) y `tips_payment_id_key` (40): las generan a propósito los casos de concurrencia x20 de `presupuesto-contrato` (generar contrato) y `pagos-promos` (propina), que verifican que la carrera se resuelve devolviendo el registro existente. No hubo 5xx ni errores no manejados.
