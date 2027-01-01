# CP-GW — Pasarela de pagos agnóstica (Backend)

Especificación según `openspec/ecosystem/qa-doc-standard.md` §2. Casos CP-BE-GW-001..032 (unitarios, sin red) y CP-BE-GW-040..057 (e2e real con el provider fake). Origen: `openspec/ecosystem/dinelco-checkout-spec.md` (documentación pública de Dinelco Checkout v2, leída el 2026-11-20).

## Alcance y decisiones

- **Capa agnóstica** (`src/modules/payment-gateway/`): interfaz `PaymentGatewayProvider` (`createEmbeddedSession`, `getSession`, `refund`, `capabilities`, `clientConfig`). El provider activo sale de `PAYMENT_GATEWAY_PROVIDER=dinelco|fake`; sin valor, el checkout responde 503 `PAYMENT_GATEWAY_NOT_CONFIGURED`. `fake` no arranca con `NODE_ENV=production` y sus rutas devuelven 404 fuera de `fake` o en producción.
- **DinelcoProvider:** `POST /checkout-session`, `GET /checkout-session/{id}`, `POST /payment/reversal`; Bearer y, solo si `DINELCO_MERCHANT_CODE` y `DINELCO_BRANCH_CODE` están definidos, `x-merchant = base64(JSON {riCode, sucCode})`. Capacidades: `{fullRefund: true, partialRefund: false, refundWindowHours: 24, multipleRefunds: false}`. Timeout configurable (`PAYMENT_GATEWAY_TIMEOUT_MS`, 10 s), logs sin Bearer ni integrityToken, errores mapeados al envelope (`PAYMENT_GATEWAY_UNAUTHORIZED` 502, `_NOT_FOUND` 404, `_REJECTED_REQUEST` 502, `_TIMEOUT` 504, `_UNAVAILABLE` 502, `_NOT_CONFIGURED` 503). Los tests unitarios mockean `HttpService`: no se llama a Dinelco real.
- **FakeProvider:** estado en memoria del proceso; iframe de prueba en `GET|POST /payment-gateway/fake/embed` (campo `JWT`) con botones Aprobar/Rechazar que emiten el mismo `postMessage` (`payment.success` + `receiptData` / `payment.failed` + `data`, `timestamp`) y disparan el callback en proceso. Por defecto imita a Dinelco; `PAYMENT_GATEWAY_FAKE_PROFILE=permissive` habilita parciales y múltiples.
- **Confirmación real en el backend:** el callback (público, sin firma) solo ubica el pago; el estado sale de `getSession`, se valida monto y moneda, es idempotente (`updateMany` condicional) y siempre responde 200 `{received: true}`. `GET /payments/:id/status` (polling) verifica contra la pasarela con throttle de 3 s, de modo que en dev sin URL pública igual se confirma. Conciliación: job cada 10 min (`PAYMENT_RECONCILE_ENABLED`) y `POST /admin/payments/reconcile` (admin).
- **Reembolsos agnósticos:** `gateway.refund` (`method: GATEWAY`) si el provider puede (ventana, tipo y primer reembolso); si no, `MANUAL` en `PENDING_MANUAL` con `reason` (`PROVIDER_NO_PARTIAL`, `PROVIDER_NO_MULTIPLE`, `OUTSIDE_REFUND_WINDOW`, `PROVIDER_NO_FULL_REFUND`, `NOT_PROCESSED_BY_GATEWAY`, `MISSING_GATEWAY_REFERENCE`); staff lo confirma con nota (`POST /admin/payments/:id/refunds/:refundId/confirm`). Si la pasarela falla tras reservar el monto, se revierte la reserva y el error llega al cliente.
- **Smoke manual** contra el sandbox real: `pnpm dinelco:smoke` (fuera de la suite; muestra solo sessionId y vencimiento). Ver el informe e2e.

## Casos unitarios

| ID | Título | Automatizado en |
|---|---|---|
| CP-BE-GW-001 | capabilities: reversa total única en 24 h, sin parciales | `src/modules/payment-gateway/providers/dinelco.provider.spec.ts` |
| CP-BE-GW-002 | createEmbeddedSession: POST /checkout-session con el body de la spec, Bearer y timeout; sin x-merchant si no hay códigos | `src/modules/payment-gateway/providers/dinelco.provider.spec.ts` |
| CP-BE-GW-003 | x-merchant = base64(JSON {riCode, sucCode}) solo si ambos códigos están definidos | `src/modules/payment-gateway/providers/dinelco.provider.spec.ts` |
| CP-BE-GW-004 | getSession: GET /checkout-session/{id} y mapeo APPROVED con operationNumber, monto y moneda | `src/modules/payment-gateway/providers/dinelco.provider.spec.ts` |
| CP-BE-GW-005 | mapDinelcoStatus: APPROVED/REJECTED/VOIDED; PROCESSING y desconocidos -> PROCESSING | `src/modules/payment-gateway/providers/dinelco.provider.spec.ts` |
| CP-BE-GW-006 | refund: POST /payment/reversal con operationNumber y clientReferenceId | `src/modules/payment-gateway/providers/dinelco.provider.spec.ts` |
| CP-BE-GW-007 | errores: 401 -> UNAUTHORIZED, 404 -> NOT_FOUND, 400 -> REJECTED_REQUEST con providerCode, timeout -> TIMEOUT, red -> UNAVAILABLE | `src/modules/payment-gateway/providers/dinelco.provider.spec.ts` |
| CP-BE-GW-008 | sin configuración (apiKey o baseUrl) -> 503 PAYMENT_GATEWAY_NOT_CONFIGURED y no llama a la red | `src/modules/payment-gateway/providers/dinelco.provider.spec.ts` |
| CP-BE-GW-009 | el mensaje de error y los logs no contienen la API key | `src/modules/payment-gateway/providers/dinelco.provider.spec.ts` |
| CP-BE-GW-010 | reembolso total, primero y dentro de la ventana -> GATEWAY | `src/modules/payments-db/helpers/refund-plan.helper.spec.ts` |
| CP-BE-GW-011 | parcial en un provider sin parciales -> MANUAL PROVIDER_NO_PARTIAL | `src/modules/payments-db/helpers/refund-plan.helper.spec.ts` |
| CP-BE-GW-012 | segundo reembolso en un provider sin múltiples -> MANUAL PROVIDER_NO_MULTIPLE (aunque complete el total) | `src/modules/payments-db/helpers/refund-plan.helper.spec.ts` |
| CP-BE-GW-013 | fuera de la ventana de 24 h -> MANUAL OUTSIDE_REFUND_WINDOW | `src/modules/payments-db/helpers/refund-plan.helper.spec.ts` |
| CP-BE-GW-014 | provider permisivo: parciales consecutivos sin ventana -> GATEWAY | `src/modules/payments-db/helpers/refund-plan.helper.spec.ts` |
| CP-BE-GW-015 | provider sin reembolso total -> MANUAL PROVIDER_NO_FULL_REFUND | `src/modules/payments-db/helpers/refund-plan.helper.spec.ts` |
| CP-BE-GW-016 | pago que no pasó por una pasarela, o sin número de operación -> MANUAL | `src/modules/payments-db/helpers/refund-plan.helper.spec.ts` |
| CP-BE-GW-020 | crea la sesión con monto entero, referencia y callback del provider; guarda sessionId y provider; devuelve token y config | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |
| CP-BE-GW-021 | pago ajeno -> 403; no PENDING -> 409 PAYMENT_NOT_PENDING; inexistente -> 404; moneda != PYG -> 400 | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |
| CP-BE-GW-022 | APPROVED verificado contra getSession -> finaliza el pago como COMPLETED con el operationNumber | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |
| CP-BE-GW-023 | no confía en el body: aunque diga APPROVED, si la pasarela dice PROCESSING no cambia nada | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |
| CP-BE-GW-024 | monto o moneda distintos al pago -> NO confirma | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |
| CP-BE-GW-025 | REJECTED de la última sesión -> FAILED; un REJECTED de una sesión vieja no falla el pago si la nueva sigue en proceso | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |
| CP-BE-GW-026 | un APPROVED en una sesión anterior también cuenta | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |
| CP-BE-GW-027 | idempotente: con el pago ya COMPLETED no consulta ni finaliza; si finalize devuelve false no repite efectos | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |
| CP-BE-GW-028 | pago inexistente, de otro provider, provider desconocido o body vacío -> se ignora sin lanzar | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |
| CP-BE-GW-029 | si la pasarela falla al verificar, el callback no lanza (queda para la conciliación) | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |
| CP-BE-GW-030 | devuelve el estado a dueño o staff y 403 al resto | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |
| CP-BE-GW-031 | un PENDING con sesión se verifica contra la pasarela al consultar el estado (con throttle) | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |
| CP-BE-GW-032 | reconcilePending cuenta completados, fallidos, sin cambio y errores | `src/api/payments/services/payment-gateway-flow.service.spec.ts` |

## Casos e2e (provider fake)

### CP-BE-GW-040 — checkout-session: el dueño obtiene {integrityToken, sessionId, expirationDate, checkoutFormAction, checkoutOrigin} y se guarda sessionId + provider

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-040 |
| Título | checkout-session: el dueño obtiene {integrityToken, sessionId, expirationDate, checkoutFormAction, checkoutOrigin} y se guarda sessionId + provider |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | checkout-session: el dueño obtiene {integrityToken, sessionId, expirationDate, checkoutFormAction, checkoutOrigin} y se guarda sessionId + provider |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `checkout-session: el dueño obtiene {integrityToken, sessionId, expirationDate, checkoutFormAction, checkoutOrigin} y se guarda sessionId + provider` |

### CP-BE-GW-041 — checkout-session: pago ajeno 403, inexistente 404, sin sesión 401, no PENDING 409 PAYMENT_NOT_PENDING

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-041 |
| Título | checkout-session: pago ajeno 403, inexistente 404, sin sesión 401, no PENDING 409 PAYMENT_NOT_PENDING |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | checkout-session: pago ajeno 403, inexistente 404, sin sesión 401, no PENDING 409 PAYMENT_NOT_PENDING |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `checkout-session: pago ajeno 403, inexistente 404, sin sesión 401, no PENDING 409 PAYMENT_NOT_PENDING` |

### CP-BE-GW-042 — página embed fake: HTML con Aprobar/Rechazar, embebible por el frontend (sin X-Frame-Options, frame-ancestors del targetOrigin); GET y POST de form; token inválido 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-042 |
| Título | página embed fake: HTML con Aprobar/Rechazar, embebible por el frontend (sin X-Frame-Options, frame-ancestors del targetOrigin); GET y POST de form; token inválido 400 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | página embed fake: HTML con Aprobar/Rechazar, embebible por el frontend (sin X-Frame-Options, frame-ancestors del targetOrigin); GET y POST de form; token inválido 400 |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `página embed fake: HTML con Aprobar/Rechazar, embebible por el frontend (sin X-Frame-Options, frame-ancestors del targetOrigin); GET y POST de form; token inválido 400` |

### CP-BE-GW-043 — flujo completo: Aprobar -> postMessage payment.success con receiptData -> callback verificado -> COMPLETED; propina y reembolso habilitados; comprobante por email

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-043 |
| Título | flujo completo: Aprobar -> postMessage payment.success con receiptData -> callback verificado -> COMPLETED; propina y reembolso habilitados; comprobante por email |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | flujo completo: Aprobar -> postMessage payment.success con receiptData -> callback verificado -> COMPLETED; propina y reembolso habilitados; comprobante por email |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `flujo completo: Aprobar -> postMessage payment.success con receiptData -> callback verificado -> COMPLETED; propina y reembolso habilitados; comprobante por email` |

### CP-BE-GW-044 — Rechazar -> payment.failed -> FAILED con failureReason; el pago ya no admite otra sesión

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-044 |
| Título | Rechazar -> payment.failed -> FAILED con failureReason; el pago ya no admite otra sesión |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | Rechazar -> payment.failed -> FAILED con failureReason; el pago ya no admite otra sesión |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `Rechazar -> payment.failed -> FAILED con failureReason; el pago ya no admite otra sesión` |

### CP-BE-GW-045 — callback duplicado (x20 en paralelo): el pago se confirma una sola vez y nada cambia después

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-045 |
| Título | callback duplicado (x20 en paralelo): el pago se confirma una sola vez y nada cambia después |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | callback duplicado (x20 en paralelo): el pago se confirma una sola vez y nada cambia después |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `callback duplicado (x20 en paralelo): el pago se confirma una sola vez y nada cambia después` |

### CP-BE-GW-046 — callback con monto distinto al del pago: responde 200 pero NO confirma (queda PENDING)

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-046 |
| Título | callback con monto distinto al del pago: responde 200 pero NO confirma (queda PENDING) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | callback con monto distinto al del pago: responde 200 pero NO confirma (queda PENDING) |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `callback con monto distinto al del pago: responde 200 pero NO confirma (queda PENDING)` |

### CP-BE-GW-047 — callback de un pago inexistente, ajeno a la pasarela, de provider desconocido o sin referencia: 200 sin efectos y sin JWT

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-047 |
| Título | callback de un pago inexistente, ajeno a la pasarela, de provider desconocido o sin referencia: 200 sin efectos y sin JWT |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | callback de un pago inexistente, ajeno a la pasarela, de provider desconocido o sin referencia: 200 sin efectos y sin JWT |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `callback de un pago inexistente, ajeno a la pasarela, de provider desconocido o sin referencia: 200 sin efectos y sin JWT` |

### CP-BE-GW-048 — un callback que afirma APPROVED para un pago cuya sesión sigue en proceso no lo confirma (el body no es confiable)

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-048 |
| Título | un callback que afirma APPROVED para un pago cuya sesión sigue en proceso no lo confirma (el body no es confiable) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | un callback que afirma APPROVED para un pago cuya sesión sigue en proceso no lo confirma (el body no es confiable) |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `un callback que afirma APPROVED para un pago cuya sesión sigue en proceso no lo confirma (el body no es confiable)` |

### CP-BE-GW-049 — GET /payments/:id/status: dueño y staff; ajeno 403; inexistente 404; sin sesión 401

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-049 |
| Título | GET /payments/:id/status: dueño y staff; ajeno 403; inexistente 404; sin sesión 401 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | GET /payments/:id/status: dueño y staff; ajeno 403; inexistente 404; sin sesión 401 |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `GET /payments/:id/status: dueño y staff; ajeno 403; inexistente 404; sin sesión 401` |

### CP-BE-GW-050 — el polling de status verifica contra la pasarela aunque el callback nunca llegue (dev sin URL pública)

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-050 |
| Título | el polling de status verifica contra la pasarela aunque el callback nunca llegue (dev sin URL pública) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | el polling de status verifica contra la pasarela aunque el callback nunca llegue (dev sin URL pública) |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `el polling de status verifica contra la pasarela aunque el callback nunca llegue (dev sin URL pública)` |

### CP-BE-GW-051 — conciliación: POST /admin/payments/reconcile confirma los PENDING con sesión cuyo callback se perdió; solo admin

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-051 |
| Título | conciliación: POST /admin/payments/reconcile confirma los PENDING con sesión cuyo callback se perdió; solo admin |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | conciliación: POST /admin/payments/reconcile confirma los PENDING con sesión cuyo callback se perdió; solo admin |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `conciliación: POST /admin/payments/reconcile confirma los PENDING con sesión cuyo callback se perdió; solo admin` |

### CP-BE-GW-052 — reembolso total primero y dentro de la ventana -> method GATEWAY COMPLETED; un segundo reembolso ya no hay saldo (400)

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-052 |
| Título | reembolso total primero y dentro de la ventana -> method GATEWAY COMPLETED; un segundo reembolso ya no hay saldo (400) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | reembolso total primero y dentro de la ventana -> method GATEWAY COMPLETED; un segundo reembolso ya no hay saldo (400) |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `reembolso total primero y dentro de la ventana -> method GATEWAY COMPLETED; un segundo reembolso ya no hay saldo (400)` |

### CP-BE-GW-053 — reembolso parcial -> MANUAL PROVIDER_NO_PARTIAL (PENDING_MANUAL); el siguiente -> PROVIDER_NO_MULTIPLE; nunca se supera el total

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-053 |
| Título | reembolso parcial -> MANUAL PROVIDER_NO_PARTIAL (PENDING_MANUAL); el siguiente -> PROVIDER_NO_MULTIPLE; nunca se supera el total |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | reembolso parcial -> MANUAL PROVIDER_NO_PARTIAL (PENDING_MANUAL); el siguiente -> PROVIDER_NO_MULTIPLE; nunca se supera el total |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `reembolso parcial -> MANUAL PROVIDER_NO_PARTIAL (PENDING_MANUAL); el siguiente -> PROVIDER_NO_MULTIPLE; nunca se supera el total` |

### CP-BE-GW-054 — reembolso total fuera de la ventana de 24 h -> MANUAL OUTSIDE_REFUND_WINDOW

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-054 |
| Título | reembolso total fuera de la ventana de 24 h -> MANUAL OUTSIDE_REFUND_WINDOW |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | reembolso total fuera de la ventana de 24 h -> MANUAL OUTSIDE_REFUND_WINDOW |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `reembolso total fuera de la ventana de 24 h -> MANUAL OUTSIDE_REFUND_WINDOW` |

### CP-BE-GW-055 — confirmación manual: staff con nota -> COMPLETED con autor y fecha; doble confirmación 409; nota corta 400; sin permiso 403; aparece en la cola mientras está pendiente

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-055 |
| Título | confirmación manual: staff con nota -> COMPLETED con autor y fecha; doble confirmación 409; nota corta 400; sin permiso 403; aparece en la cola mientras está pendiente |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | confirmación manual: staff con nota -> COMPLETED con autor y fecha; doble confirmación 409; nota corta 400; sin permiso 403; aparece en la cola mientras está pendiente |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `confirmación manual: staff con nota -> COMPLETED con autor y fecha; doble confirmación 409; nota corta 400; sin permiso 403; aparece en la cola mientras está pendiente` |

### CP-BE-GW-056 — reembolsos concurrentes sobre un pago con pasarela: nunca se reembolsa de más (x20)

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-056 |
| Título | reembolsos concurrentes sobre un pago con pasarela: nunca se reembolsa de más (x20) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | reembolsos concurrentes sobre un pago con pasarela: nunca se reembolsa de más (x20) |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `reembolsos concurrentes sobre un pago con pasarela: nunca se reembolsa de más (x20)` |

### CP-BE-GW-057 — pasarela no configurada -> 503 PAYMENT_GATEWAY_NOT_CONFIGURED; con otro provider las rutas fake no existen (404)

| Campo | Contenido |
|---|---|
| ID | CP-BE-GW-057 |
| Título | pasarela no configurada -> 503 PAYMENT_GATEWAY_NOT_CONFIGURED; con otro provider las rutas fake no existen (404) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | openspec/ecosystem/dinelco-checkout-spec.md; pasarela agnóstica |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API (ver el título).<br>Verificar el estado resultante por la API y por DB. |
| Datos de prueba | usuarios, profesional y servicios creados por API; montos en PYG; provider fake |
| Resultado esperado | pasarela no configurada -> 503 PAYMENT_GATEWAY_NOT_CONFIGURED; con otro provider las rutas fake no existen (404) |
| Automatizado en | `test/e2e-real/pasarela.e2e-real-spec.ts` — `pasarela no configurada -> 503 PAYMENT_GATEWAY_NOT_CONFIGURED; con otro provider las rutas fake no existen (404)` |

