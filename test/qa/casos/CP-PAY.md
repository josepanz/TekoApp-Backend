# CP-PAY — M6 Pagos, promos, propinas y disputas (Backend)

Especificación según `openspec/ecosystem/qa-doc-standard.md` §2. Casos CP-BE-PAY-001..068 de la ola W3 (Tier 5 del plan e2e) más la ampliación del 2026-11-20 (DEF-BE-049/050/051 corregidos). Los marcados `(corregido)` tuvieron un `it.failing` que pasó a `it` al cerrarse el defecto. El flujo de la pasarela (checkout, callback, estado, conciliación, reembolsos GATEWAY/MANUAL) está en `CP-GW.md`.

## Pasarela en e2e (leer primero)

- **Hay una capa de pasarela agnóstica** (`src/modules/payment-gateway`): interfaz `PaymentGatewayProvider` con `capabilities`, `DinelcoProvider` (real, sin llamarse en tests) y `FakeProvider` (e2e y desarrollo local, nunca en producción). Ver `CP-GW.md`.
- **Los pagos de estos casos se confirman por el camino real**: `POST /payments/:id/checkout-session` -> "Aprobar" en el iframe fake -> callback verificado con `getSession` -> `COMPLETED` (helper `gatewayDecide` de `test/e2e-real/helpers/w3.ts`). Ya **no se escribe COMPLETED por DB**.
- El provider fake replica las capacidades de Dinelco (reversa total única en 24 h): el primer reembolso total sale por la pasarela (`GATEWAY`) y los parciales quedan como reembolso manual (`MANUAL`, `PENDING_MANUAL`); las reglas de negocio (parciales consecutivos, nunca superar el total, concurrencia x20) se mantienen.
- No se llama a ninguna red externa. Las claves `sk_test_*` del stack e2e siguen siendo stubs que ningún código usa.

## Decisiones, reglas vigentes y notas

- **Pago:** solo de un servicio COMPLETED, por su dueño, con el profesional asignado (DEF-BE-034/036); un segundo intento -> 400 (`ALREADY_EXISTS_FOR_SERVICE`), también en paralelo (DEF-BE-035).
- **Reembolso:** exige `payments.audit:read` o `admin:all`; el staff puede reembolsar el pago de cualquier cliente (DEF-BE-038). Las pruebas de parciales usan un pago cuyo pagador es el admin sobre un servicio del propio admin. Reembolso por encima del saldo -> 400 (no 409); el `refundedAmount` queda en `refundDetails`.
- **Propinas:** PERCENTAGE (calcula el monto server-side sobre `amount`, no sobre el total) y FREE se prueban. **FIXED no tiene UI** pero la API lo acepta igual (CP-BE-PAY-040); se documenta, no se bloquea.
- **Comisiones y tasas (DEF-BE-051):** convención única de **puntos porcentuales** (5 = 5 %, 3.5 = 3,5 %) en `PlatformCommissionConfig.percentage`, `PaymentProviderConfig.feePercentage` y `TaxConfig.rate`; el cálculo divide por 100 (100.000 con 5 -> 5.000). Evidencia: `prisma/seed.ts` (percentage 5), `prisma/seed-dummy.ts` (3.5, 4.0, 2.8), columnas `Decimal(6,4)`; la UI admin de Web no gestiona esos valores. No hay migración de datos: los datos existentes ya estaban en puntos porcentuales.
- **Pago creado inmutable (DEF-BE-050):** `PUT /payments/:id` con `amount`, `fee`, `platformFee`, `tax`, `totalAmount` o `currencyCode` -> 409 `PAYMENT_AMOUNT_IMMUTABLE`; la corrección es reembolso + pago nuevo.
- **Promos (DEF-BE-049):** persisten y se aplican en `validate` y `apply`: `applicableCategories` (slugs de Category; slug inexistente -> 400 `PROMOTION_UNKNOWN_CATEGORY`), `applicableServices` (referenceId), `isFirstTimeOnly`, `isClientOnly`/`isProfessionalOnly` (en `allowedUserTypes` CLIENT/PROFESSIONAL; ambas a la vez -> 400). Interpretación **más restrictiva**: CLIENT = usuario sin perfil de profesional en cualquier estado; PROFESSIONAL = perfil APPROVED (PENDING/REJECTED/SUSPENDED no es ninguno de los dos); primera compra = ningún pago PAID/COMPLETED/REFUNDED/PARTIAL_REFUNDED ni uso previo de promociones; categorías/servicios exigen un `serviceId` real (en `validate` es un campo nuevo opcional) y, si hay ambas listas, se cumplen las dos; categoría = slug exacto, sin subcategorías. Sin país: sigue sin existir. Redondeo: PERCENTAGE se redondea a 2 decimales, FIXED_AMOUNT y FREE_SERVICE no; no hay una regla de moneda sin decimales para PYG (decisión de producto, abierta). `maxUsagePerUser` por defecto 1.
- **Disputas:** `NO_REFUND` deja la disputa en REJECTED (improcedente); `OTHER_REMEDY` y los reembolsos, en RESOLVED. Resolver con un reembolso inválido deja la disputa sin resolver (atomicidad).

## Defectos cerrados en esta ampliación

- **DEF-BE-049 (corregido):** las reglas de promo que el DTO aceptaba se descartaban en silencio; ahora se persisten (migración aditiva `20261120210000_add_promotion_scope_rules`) y se aplican. CP-BE-PAY-038, 055..059.
- **DEF-BE-050 (corregido):** editar el monto de un pago creado dejaba el total desfasado; ahora 409 `PAYMENT_AMOUNT_IMMUTABLE`. CP-BE-PAY-053 (era `it.failing`).
- **DEF-BE-051 (corregido, crítico):** la comisión se calculaba como `amount * percentage` con `percentage = 5` (500 %); ahora divide por 100. CP-BE-PAY-054.


## Ampliación 2026-11-21 — defectos de la ola W3b (Web) corregidos

- **DEF-BE-058 (crítico, corregido):** `POST /payments` ya no confía en el `amount` del cliente. Decisión: el campo `amount` **se conserva como opcional y deprecado** (Web y Mobile lo siguen mandando; quitarlo daría 400 `forbidNonWhitelisted` a los clientes viejos) y funciona como verificación: **el monto sale del servidor** = `service.finalAmount` ?? precio de la oferta aceptada ?? `service.fixedPrice` ?? `service.totalAmount`, menos el descuento de la promoción; si el cliente manda un `amount` distinto -> **409 `PAYMENT_AMOUNT_MISMATCH`** con `details.expectedAmount`. Sin ningún monto acordado -> 409 `SERVICE_AMOUNT_UNKNOWN`; descuento que deja el monto en 0 -> 409 `PAYMENT_AMOUNT_NOT_PAYABLE`. La promoción se indica con el nuevo campo opcional `promotionCode`: el servidor toma lo que registró `POST /promotions/apply` para ese usuario, servicio y código (y exige que se haya aplicado sobre el precio vigente); si no hubo aplicación -> 409 `PAYMENT_PROMOTION_NOT_APPLICABLE`. La comisión (`/ PERCENT_DIVISOR`) y el monto inmutable (`PAYMENT_AMOUNT_IMMUTABLE`) no cambian. CP-BE-PAY-060..064.
- **DEF-BE-055 (alto, corregido):** un pago FAILED o CANCELLED ya no bloquea crear uno nuevo para el servicio; PENDING, PROCESSING, PAID, COMPLETED, REFUNDED y PARTIAL_REFUNDED siguen bloqueando (400 `ALREADY_EXISTS_FOR_SERVICE`). El chequeo, dentro y fuera de la transacción, ignora solo FAILED/CANCELLED y sigue bajo el advisory lock por servicio. CP-BE-PAY-065/066.
- **DEF-BE-057 (corregido):** `details` de `POST/PUT /payments/methods` se valida (`PaymentMethodDetailsDto`, lista cerrada: last4 de 4 dígitos, marca, mes 1-12, año 2000-2100, titular, banco, email del wallet…); PAN completo, CVV/CVC y cualquier otra clave -> 400. Decisión: un vencimiento pasado se sigue aceptando al guardar (el pago lo rechaza con `PAYMENT_METHOD_EXPIRED`, CP-BE-PAY-015). CP-BE-PAY-067 y CP-BE-PAY-U01..U04.
- **DEF-BE-060 (corregido):** `GET /admin/payments/refunds/pending-manual` declara `PendingManualRefundResponseDTO[]`. CP-BE-PAY-068.
- DEF-BE-053/054/056 están en `CP-BUD.md` (BUD-018/019) y `CP-CTR.md` (CTR-013).
- **Impacto en los e2e existentes:** `completedService` (helper `w3.ts`) crea el servicio con `fixedPrice` (default 100.000) porque el monto ya no lo pone el cliente; `completedPayment`/`pending` lo ajustan al monto que piden.

### CP-BE-PAY-001 — Alta, listado y detalle del método: pertenece al usuario y no se mezcla con otro usuario

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-001 |
| Título | Alta, listado y detalle del método: pertenece al usuario y no se mezcla con otro usuario |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Alta, listado y detalle del método.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Pertenece al usuario y no se mezcla con otro usuario |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `alta, listado y detalle del método: pertenece al usuario y no se mezcla con otro usuario` |

### CP-BE-PAY-002 — Validación del alta: sin nombre, tipo o proveedor inválidos -> 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-002 |
| Título | Validación del alta: sin nombre, tipo o proveedor inválidos -> 400 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Validación del alta.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Sin nombre, tipo o proveedor inválidos -> 400 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `validación del alta: sin nombre, tipo o proveedor inválidos -> 400` |

### CP-BE-PAY-003 — Cambiar el default deja un único default; el listado lo devuelve primero

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-003 |
| Título | Cambiar el default deja un único default; el listado lo devuelve primero |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Cambiar el default deja un único default; el listado lo devuelve primero |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `cambiar el default deja un único default; el listado lo devuelve primero` |

### CP-BE-PAY-004 — Baja de un método: 204 y deja de listarse; no se puede borrar el último activo (400); ajeno -> 404

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-004 |
| Título | Baja de un método: 204 y deja de listarse; no se puede borrar el último activo (400); ajeno -> 404 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-044 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Baja de un método.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 204 y deja de listarse; no se puede borrar el último activo (400); ajeno -> 404 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-044: baja de un método: 204 y deja de listarse; no se puede borrar el último activo (400); ajeno -> 404` |

### CP-BE-PAY-005 — Un usuario no puede editar el método de otro (404) y la edición de nombre se refleja

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-005 |
| Título | Un usuario no puede editar el método de otro (404) y la edición de nombre se refleja |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Un usuario no puede editar el método de otro (404) y la edición de nombre se refleja |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `un usuario no puede editar el método de otro (404) y la edición de nombre se refleja` |

### CP-BE-PAY-006 — Dos altas simultáneas con isDefault=true dejan un único default (x20)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-006 |
| Título | Dos altas simultáneas con isDefault=true dejan un único default (x20) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-033 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Dos altas simultáneas con isDefault=true dejan un único default (x20) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-033: dos altas simultáneas con isDefault=true dejan un único default (x20)` |

### CP-BE-PAY-007 — Dos "set default" simultáneos sobre métodos distintos dejan un único default (x20)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-007 |
| Título | Dos "set default" simultáneos sobre métodos distintos dejan un único default (x20) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-045 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Dos "set default" simultáneos sobre métodos distintos dejan un único default (x20) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-045: dos "set default" simultáneos sobre métodos distintos dejan un único default (x20)` |

### CP-BE-PAY-008 — Dos altas simultáneas dejan ambos métodos activos; dos bajas simultáneas nunca dejan 0 activos (x20)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-008 |
| Título | Dos altas simultáneas dejan ambos métodos activos; dos bajas simultáneas nunca dejan 0 activos (x20) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-044 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Dos altas simultáneas dejan ambos métodos activos; dos bajas simultáneas nunca dejan 0 activos (x20) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-044: dos altas simultáneas dejan ambos métodos activos; dos bajas simultáneas nunca dejan 0 activos (x20)` |

### CP-BE-PAY-009 — Pagar un servicio COMPLETED: 201 PENDING con montos coherentes (total = amount + fees + impuesto)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-009 |
| Título | Pagar un servicio COMPLETED: 201 PENDING con montos coherentes (total = amount + fees + impuesto) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Pagar un servicio COMPLETED.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 201 PENDING con montos coherentes (total = amount + fees + impuesto) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `pagar un servicio COMPLETED: 201 PENDING con montos coherentes (total = amount + fees + impuesto)` |

### CP-BE-PAY-010 — Pagar un servicio PENDING (no completado) -> 409 y no se crea el pago

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-010 |
| Título | Pagar un servicio PENDING (no completado) -> 409 y no se crea el pago |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-034 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Pagar un servicio PENDING (no completado).<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 409 y no se crea el pago |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-034: pagar un servicio PENDING (no completado) -> 409 y no se crea el pago` |

### CP-BE-PAY-011 — Validación: monto 0/negativo, UUID inválido, servicio o profesional inexistente -> 400/404

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-011 |
| Título | Validación: monto 0/negativo, UUID inválido, servicio o profesional inexistente -> 400/404 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Validación.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Monto 0/negativo, UUID inválido, servicio o profesional inexistente -> 400/404 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `validación: monto 0/negativo, UUID inválido, servicio o profesional inexistente -> 400/404` |

### CP-BE-PAY-012 — Doble submit secuencial del mismo pago -> el segundo se rechaza (400) y queda un solo pago

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-012 |
| Título | Doble submit secuencial del mismo pago -> el segundo se rechaza (400) y queda un solo pago |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Doble submit secuencial del mismo pago.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El segundo se rechaza (400) y queda un solo pago |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `doble submit secuencial del mismo pago -> el segundo se rechaza (400) y queda un solo pago` |

### CP-BE-PAY-013 — Doble submit simultáneo del mismo pago (no existe idempotency key) crea un solo cargo (x20)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-013 |
| Título | Doble submit simultáneo del mismo pago (no existe idempotency key) crea un solo cargo (x20) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-035 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Doble submit simultáneo del mismo pago (no existe idempotency key) crea un solo cargo (x20) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-035: doble submit simultáneo del mismo pago (no existe idempotency key) crea un solo cargo (x20)` |

### CP-BE-PAY-014 — Nadie puede pagar el servicio de otro ni con un profesional que no lo prestó (403/400)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-014 |
| Título | Nadie puede pagar el servicio de otro ni con un profesional que no lo prestó (403/400) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-036 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Nadie puede pagar el servicio de otro ni con un profesional que no lo prestó (403/400) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-036: nadie puede pagar el servicio de otro ni con un profesional que no lo prestó (403/400)` |

### CP-BE-PAY-015 — Método guardado vencido -> 400 PAYMENT_METHOD_EXPIRED; tarjeta suelta vencida también; sin sesión -> 401

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-015 |
| Título | Método guardado vencido -> 400 PAYMENT_METHOD_EXPIRED; tarjeta suelta vencida también; sin sesión -> 401 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-048 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Método guardado vencido.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 400 PAYMENT_METHOD_EXPIRED; tarjeta suelta vencida también; sin sesión -> 401 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-048: método guardado vencido -> 400 PAYMENT_METHOD_EXPIRED; tarjeta suelta vencida también; sin sesión -> 401` |

### CP-BE-PAY-016 — Cancelar: el dueño cancela un PENDING (200 CANCELLED); otro usuario 403; ya cancelado -> 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-016 |
| Título | Cancelar: el dueño cancela un PENDING (200 CANCELLED); otro usuario 403; ya cancelado -> 400 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Cancelar.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El dueño cancela un PENDING (200 CANCELLED); otro usuario 403; ya cancelado -> 400 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `cancelar: el dueño cancela un PENDING (200 CANCELLED); otro usuario 403; ya cancelado -> 400` |

### CP-BE-PAY-017 — GET /payments/:id: el dueño y admin lo ven; otro usuario 403/404; sin JWT 401; inexistente 404

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-017 |
| Título | GET /payments/:id: el dueño y admin lo ven; otro usuario 403/404; sin JWT 401; inexistente 404 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | GET /payments/:id.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El dueño y admin lo ven; otro usuario 403/404; sin JWT 401; inexistente 404 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `GET /payments/:id: el dueño y admin lo ven; otro usuario 403/404; sin JWT 401; inexistente 404` |

### CP-BE-PAY-018 — /payments/me solo devuelve lo propio; GET /admin/payments, summary, trends y export exigen permiso de auditoría

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-018 |
| Título | /payments/me solo devuelve lo propio; GET /admin/payments, summary, trends y export exigen permiso de auditoría |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | /payments/me solo devuelve lo propio; GET /admin/payments, summary, trends y export exigen permiso de auditoría |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `/payments/me solo devuelve lo propio; GET /admin/payments, summary, trends y export exigen permiso de auditoría` |

### CP-BE-PAY-019 — PUT /payments/:id por un usuario que no es el dueño -> 403 y el pago no cambia

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-019 |
| Título | PUT /payments/:id por un usuario que no es el dueño -> 403 y el pago no cambia |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-037 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | PUT /payments/:id por un usuario que no es el dueño.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 403 y el pago no cambia |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-037: PUT /payments/:id por un usuario que no es el dueño -> 403 y el pago no cambia` |

### CP-BE-PAY-053 — DEF-BE-050: editar amount, fee, total o moneda de un pago -> 409 PAYMENT_AMOUNT_IMMUTABLE

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-053 |
| Título | DEF-BE-050: editar amount, fee, total o moneda de un pago -> 409 PAYMENT_AMOUNT_IMMUTABLE |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-050 (corregido; antes `it.failing`) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Crear un pago PENDING.<br>PUT /payments/:id con `amount`, con `totalAmount`, con `fee/platformFee/tax` y con `currencyCode`.<br>Verificar que el pago no cambió.<br>PUT con solo `description`. |
| Datos de prueba | amount 100000 -> intento 50000 |
| Resultado esperado | 409 con `errorCode: PAYMENT_AMOUNT_IMMUTABLE` en cada intento; monto y total intactos; `description` se edita (200). |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-050: editar amount, fee, total o moneda ...` |

### CP-BE-PAY-020 — Reembolsos parciales consecutivos hasta el total: PARTIAL_REFUNDED y al agotar REFUNDED; uno más -> 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-020 |
| Título | Reembolsos parciales consecutivos hasta el total: PARTIAL_REFUNDED y al agotar REFUNDED; uno más -> 400 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Reembolsos parciales consecutivos hasta el total.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | PARTIAL_REFUNDED y al agotar REFUNDED; uno más -> 400 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `reembolsos parciales consecutivos hasta el total: PARTIAL_REFUNDED y al agotar REFUNDED; uno más -> 400` |

### CP-BE-PAY-021 — Un reembolso por encima del total (o del saldo) -> 400 y no se modifica nada

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-021 |
| Título | Un reembolso por encima del total (o del saldo) -> 400 y no se modifica nada |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Un reembolso por encima del total (o del saldo).<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 400 y no se modifica nada |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `un reembolso por encima del total (o del saldo) -> 400 y no se modifica nada` |

### CP-BE-PAY-022 — Reembolso con monto inválido (0, negativo) o motivo inválido -> 400; pago PENDING no reembolsable -> 400; inexistente 404

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-022 |
| Título | Reembolso con monto inválido (0, negativo) o motivo inválido -> 400; pago PENDING no reembolsable -> 400; inexistente 404 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Reembolso con monto inválido (0, negativo) o motivo inválido.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 400; pago PENDING no reembolsable -> 400; inexistente 404 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `reembolso con monto inválido (0, negativo) o motivo inválido -> 400; pago PENDING no reembolsable -> 400; inexistente 404` |

### CP-BE-PAY-023 — Un cliente sin permiso de auditoría no puede reembolsar (403), ni siquiera su propio pago

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-023 |
| Título | Un cliente sin permiso de auditoría no puede reembolsar (403), ni siquiera su propio pago |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Un cliente sin permiso de auditoría no puede reembolsar (403), ni siquiera su propio pago |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `un cliente sin permiso de auditoría no puede reembolsar (403), ni siquiera su propio pago` |

### CP-BE-PAY-024 — El staff (payments.audit:read) puede reembolsar el pago de un cliente

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-024 |
| Título | El staff (payments.audit:read) puede reembolsar el pago de un cliente |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-038 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El staff (payments.audit:read) puede reembolsar el pago de un cliente |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-038: el staff (payments.audit:read) puede reembolsar el pago de un cliente` |

### CP-BE-PAY-025 — Reembolsos concurrentes que juntos superan el total: nunca se reembolsa de más (x20)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-025 |
| Título | Reembolsos concurrentes que juntos superan el total: nunca se reembolsa de más (x20) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Reembolsos concurrentes que juntos superan el total.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Nunca se reembolsa de más (x20) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `reembolsos concurrentes que juntos superan el total: nunca se reembolsa de más (x20)` |

### CP-BE-PAY-026 — Reembolsos concurrentes que suman exactamente el total terminan REFUNDED con el total exacto (x20)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-026 |
| Título | Reembolsos concurrentes que suman exactamente el total terminan REFUNDED con el total exacto (x20) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Reembolsos concurrentes que suman exactamente el total terminan REFUNDED con el total exacto (x20) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `reembolsos concurrentes que suman exactamente el total terminan REFUNDED con el total exacto (x20)` |

### CP-BE-PAY-027 — Promo válida: validar da el descuento correcto y aplicar registra el uso (currentUsage + 1) y deja el monto final

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-027 |
| Título | Promo válida: validar da el descuento correcto y aplicar registra el uso (currentUsage + 1) y deja el monto final |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Promo válida.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Validar da el descuento correcto y aplicar registra el uso (currentUsage + 1) y deja el monto final |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `promo válida: validar da el descuento correcto y aplicar registra el uso (currentUsage + 1) y deja el monto final` |

### CP-BE-PAY-028 — Promo vencida, futura, inactiva o inexistente: validar -> isValid=false y aplicar -> success=false sin consumir cupo

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-028 |
| Título | Promo vencida, futura, inactiva o inexistente: validar -> isValid=false y aplicar -> success=false sin consumir cupo |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Promo vencida, futura, inactiva o inexistente.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Validar -> isValid=false y aplicar -> success=false sin consumir cupo |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `promo vencida, futura, inactiva o inexistente: validar -> isValid=false y aplicar -> success=false sin consumir cupo` |

### CP-BE-PAY-029 — Promo sin cupo (maxUsage agotado) no es válida; con monto mínimo no alcanzado tampoco

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-029 |
| Título | Promo sin cupo (maxUsage agotado) no es válida; con monto mínimo no alcanzado tampoco |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Promo sin cupo (maxUsage agotado) no es válida; con monto mínimo no alcanzado tampoco |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `promo sin cupo (maxUsage agotado) no es válida; con monto mínimo no alcanzado tampoco` |

### CP-BE-PAY-030 — Promo restringida a otro usuario o a otro tipo de usuario no es válida

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-030 |
| Título | Promo restringida a otro usuario o a otro tipo de usuario no es válida |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Promo restringida a otro usuario o a otro tipo de usuario no es válida |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `promo restringida a otro usuario o a otro tipo de usuario no es válida` |

### CP-BE-PAY-031 — La misma promo dos veces por el mismo usuario (maxUsagePerUser=1): la segunda no aplica

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-031 |
| Título | La misma promo dos veces por el mismo usuario (maxUsagePerUser=1): la segunda no aplica |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | La misma promo dos veces por el mismo usuario (maxUsagePerUser=1).<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | La segunda no aplica |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `la misma promo dos veces por el mismo usuario (maxUsagePerUser=1): la segunda no aplica` |

### CP-BE-PAY-032 — La misma promo aplicada dos veces en paralelo por el mismo usuario se consume una sola vez (x20)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-032 |
| Título | La misma promo aplicada dos veces en paralelo por el mismo usuario se consume una sola vez (x20) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-039 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | La misma promo aplicada dos veces en paralelo por el mismo usuario se consume una sola vez (x20) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-039: la misma promo aplicada dos veces en paralelo por el mismo usuario se consume una sola vez (x20)` |

### CP-BE-PAY-033 — Cupo global de 1 con dos usuarios en paralelo: exactamente uno gana y currentUsage nunca pasa de maxUsage (x20)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-033 |
| Título | Cupo global de 1 con dos usuarios en paralelo: exactamente uno gana y currentUsage nunca pasa de maxUsage (x20) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Cupo global de 1 con dos usuarios en paralelo.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Exactamente uno gana y currentUsage nunca pasa de maxUsage (x20) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `cupo global de 1 con dos usuarios en paralelo: exactamente uno gana y currentUsage nunca pasa de maxUsage (x20)` |

### CP-BE-PAY-034 — Redondeo: porcentaje con decimales se redondea a 2 decimales; el monto fijo no supera el monto y FREE_SERVICE da 100%

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-034 |
| Título | Redondeo: porcentaje con decimales se redondea a 2 decimales; el monto fijo no supera el monto y FREE_SERVICE da 100% |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Redondeo.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Porcentaje con decimales se redondea a 2 decimales; el monto fijo no supera el monto y FREE_SERVICE da 100% |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `redondeo: porcentaje con decimales se redondea a 2 decimales; el monto fijo no supera el monto y FREE_SERVICE da 100%` |

### CP-BE-PAY-035 — El listado público /promotions/active solo trae promos vigentes (no vencidas ni inactivas)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-035 |
| Título | El listado público /promotions/active solo trae promos vigentes (no vencidas ni inactivas) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El listado público /promotions/active solo trae promos vigentes (no vencidas ni inactivas) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `el listado público /promotions/active solo trae promos vigentes (no vencidas ni inactivas)` |

### CP-BE-PAY-036 — Un usuario común no puede crear, editar ni desactivar promociones (403)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-036 |
| Título | Un usuario común no puede crear, editar ni desactivar promociones (403) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-040 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Un usuario común no puede crear, editar ni desactivar promociones (403) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-040: un usuario común no puede crear, editar ni desactivar promociones (403)` |

### CP-BE-PAY-037 — El staff puede crear una promoción por API (el DTO y el modelo coinciden)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-037 |
| Título | El staff puede crear una promoción por API (el DTO y el modelo coinciden) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-041 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El staff puede crear una promoción por API (el DTO y el modelo coinciden) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-041: el staff puede crear una promoción por API (el DTO y el modelo coinciden)` |

### CP-BE-PAY-038 — DEF-BE-049: las reglas del DTO se persisten y GET /promotions/:id las devuelve

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-038 |
| Título | DEF-BE-049: las reglas del DTO se persisten y GET /promotions/:id las devuelve |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-049 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Crear por API (staff) una promo con categorías, servicios, primera compra y solo clientes.<br>Leerla con GET /promotions/:id. |
| Datos de prueba | categoría `Plomeria` (se normaliza a `plomeria`), un UUID de servicio |
| Resultado esperado | Las 5 reglas quedan guardadas y se devuelven (`isClientOnly: true`, `allowedUserTypes: [CLIENT]`). |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-049: las reglas del DTO se persisten y GET /promotions/:id las devuelve ...` |

### CP-BE-PAY-039 — Propina PERCENTAGE: el monto se calcula server-side sobre el amount y queda en el pago

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-039 |
| Título | Propina PERCENTAGE: el monto se calcula server-side sobre el amount y queda en el pago |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Propina PERCENTAGE.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El monto se calcula server-side sobre el amount y queda en el pago |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `propina PERCENTAGE: el monto se calcula server-side sobre el amount y queda en el pago` |

### CP-BE-PAY-040 — Propina FREE con monto libre: 201; FIXED sin UI también se acepta por API (se documenta); duplicada -> 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-040 |
| Título | Propina FREE con monto libre: 201; FIXED sin UI también se acepta por API (se documenta); duplicada -> 400 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Propina FREE con monto libre.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 201; FIXED sin UI también se acepta por API (se documenta); duplicada -> 400 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `propina FREE con monto libre: 201; FIXED sin UI también se acepta por API (se documenta); duplicada -> 400` |

### CP-BE-PAY-041 — Validación de propina: porcentaje 0 o >100, monto 0, modo inválido -> 400; pago PENDING no elegible -> 400; ajeno -> 403

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-041 |
| Título | Validación de propina: porcentaje 0 o >100, monto 0, modo inválido -> 400; pago PENDING no elegible -> 400; ajeno -> 403 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Validación de propina.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Porcentaje 0 o >100, monto 0, modo inválido -> 400; pago PENDING no elegible -> 400; ajeno -> 403 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `validación de propina: porcentaje 0 o >100, monto 0, modo inválido -> 400; pago PENDING no elegible -> 400; ajeno -> 403` |

### CP-BE-PAY-042 — Dos propinas simultáneas sobre el mismo pago: una 201 y la otra 4xx (nunca 500) (x20)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-042 |
| Título | Dos propinas simultáneas sobre el mismo pago: una 201 y la otra 4xx (nunca 500) (x20) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-042 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Dos propinas simultáneas sobre el mismo pago.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Una 201 y la otra 4xx (nunca 500) (x20) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-042: dos propinas simultáneas sobre el mismo pago: una 201 y la otra 4xx (nunca 500) (x20)` |

### CP-BE-PAY-043 — GET /payments/:id/tip de un pago ajeno -> 403/404

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-043 |
| Título | GET /payments/:id/tip de un pago ajeno -> 403/404 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-043 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | GET /payments/:id/tip de un pago ajeno.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 403/404 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-043: GET /payments/:id/tip de un pago ajeno -> 403/404` |

### CP-BE-PAY-044 — GET /tips/config devuelve la configuración con porcentajes sugeridos

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-044 |
| Título | GET /tips/config devuelve la configuración con porcentajes sugeridos |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | GET /tips/config devuelve la configuración con porcentajes sugeridos |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `GET /tips/config devuelve la configuración con porcentajes sugeridos` |

### CP-BE-PAY-045 — Abrir una disputa: el cliente (y el profesional) del pago; queda OPEN; un tercero 403; pago PENDING 400; duplicada 409

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-045 |
| Título | Abrir una disputa: el cliente (y el profesional) del pago; queda OPEN; un tercero 403; pago PENDING 400; duplicada 409 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Abrir una disputa.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El cliente (y el profesional) del pago; queda OPEN; un tercero 403; pago PENDING 400; duplicada 409 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `abrir una disputa: el cliente (y el profesional) del pago; queda OPEN; un tercero 403; pago PENDING 400; duplicada 409` |

### CP-BE-PAY-046 — IDOR: listar disputas del pago solo para las partes y staff; un tercero 403; el pro de otro pago 403

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-046 |
| Título | IDOR: listar disputas del pago solo para las partes y staff; un tercero 403; el pro de otro pago 403 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | IDOR.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Listar disputas del pago solo para las partes y staff; un tercero 403; el pro de otro pago 403 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `IDOR: listar disputas del pago solo para las partes y staff; un tercero 403; el pro de otro pago 403` |

### CP-BE-PAY-047 — Transiciones: OPEN -> claim (UNDER_REVIEW) -> resolve NO_REFUND (REJECTED, improcedente); doble claim/resolve 409; retirar tras claim: ver DEF-BE-046

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-047 |
| Título | Transiciones: OPEN -> claim (UNDER_REVIEW) -> resolve NO_REFUND (REJECTED, improcedente); doble claim/resolve 409; retirar tras claim: ver DEF-BE-046 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-046 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Transiciones.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | OPEN -> claim (UNDER_REVIEW) -> resolve NO_REFUND (REJECTED, improcedente); doble claim/resolve 409; retirar tras claim: ver DEF-BE-046 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `transiciones: OPEN -> claim (UNDER_REVIEW) -> resolve NO_REFUND (REJECTED, improcedente); doble claim/resolve 409; retirar tras claim: ver DEF-BE-046` |

### CP-BE-PAY-048 — Retirar: solo quien la abrió (otro 403); OPEN -> WITHDRAWN; la disputa de otro pago por la URL -> 404; permite abrir otra

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-048 |
| Título | Retirar: solo quien la abrió (otro 403); OPEN -> WITHDRAWN; la disputa de otro pago por la URL -> 404; permite abrir otra |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-046 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Retirar.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Solo quien la abrió (otro 403); OPEN -> WITHDRAWN; la disputa de otro pago por la URL -> 404; permite abrir otra |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-046: retirar: solo quien la abrió (otro 403); OPEN -> WITHDRAWN; la disputa de otro pago por la URL -> 404; permite abrir otra` |

### CP-BE-PAY-049 — Resolver con reembolso: FULL/PARTIAL exigen refundAmount (400); PARTIAL mueve el pago a PARTIAL_REFUNDED con trazabilidad

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-049 |
| Título | Resolver con reembolso: FULL/PARTIAL exigen refundAmount (400); PARTIAL mueve el pago a PARTIAL_REFUNDED con trazabilidad |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Resolver con reembolso.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | FULL/PARTIAL exigen refundAmount (400); PARTIAL mueve el pago a PARTIAL_REFUNDED con trazabilidad |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `resolver con reembolso: FULL/PARTIAL exigen refundAmount (400); PARTIAL mueve el pago a PARTIAL_REFUNDED con trazabilidad` |

### CP-BE-PAY-050 — Resolver con un reembolso mayor al saldo falla (400) y la disputa NO queda resuelta (atomicidad)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-050 |
| Título | Resolver con un reembolso mayor al saldo falla (400) y la disputa NO queda resuelta (atomicidad) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Resolver con un reembolso mayor al saldo falla (400) y la disputa NO queda resuelta (atomicidad) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `resolver con un reembolso mayor al saldo falla (400) y la disputa NO queda resuelta (atomicidad)` |

### CP-BE-PAY-051 — Dos disputas abiertas en paralelo sobre el mismo pago: una 201 y una 409 (x20)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-051 |
| Título | Dos disputas abiertas en paralelo sobre el mismo pago: una 201 y una 409 (x20) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-047 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Dos disputas abiertas en paralelo sobre el mismo pago.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Una 201 y una 409 (x20) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-047: dos disputas abiertas en paralelo sobre el mismo pago: una 201 y una 409 (x20)` |

### CP-BE-PAY-052 — La cola de staff /admin/disputes lista con paginación y filtra por estado; un cliente común 403

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-052 |
| Título | La cola de staff /admin/disputes lista con paginación y filtra por estado; un cliente común 403 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | La cola de staff /admin/disputes lista con paginación y filtra por estado; un cliente común 403 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `la cola de staff /admin/disputes lista con paginación y filtra por estado; un cliente común 403` |

### CP-BE-PAY-054 — DEF-BE-051: la comisión de plataforma (seed 5 = 5 %) sobre 100.000 es 5.000

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-054 |
| Título | DEF-BE-051: la comisión de plataforma (seed 5 = 5 %) sobre 100.000 es 5.000 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-051 (corregido); CP-WEB-PAY-112 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Crear un pago de 100.000 con la comisión por defecto del seed (percentage = 5).<br>Leer `platformFee` y `totalAmount`. |
| Datos de prueba | amount 100000, PlatformCommissionConfig.percentage = 5 |
| Resultado esperado | `platformFee = 5000`; `totalAmount = amount + fee + 5000 + tax`. |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-051: la comisión de plataforma ...`; unitarias `src/modules/payments-db/services/fee-calculator.service.spec.ts` |

### CP-BE-PAY-055 — DEF-BE-049: categoría inexistente o isClientOnly + isProfessionalOnly -> 400 y no se crea la promo

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-055 |
| Título | DEF-BE-049: categoría inexistente o isClientOnly + isProfessionalOnly -> 400 y no se crea la promo |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-049 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | POST /admin/promotions con `applicableCategories: [no-existe-xyz]`.<br>POST con `isClientOnly` e `isProfessionalOnly` en true. |
| Datos de prueba | códigos únicos por corrida |
| Resultado esperado | 400 (con `errorCode: PROMOTION_UNKNOWN_CATEGORY` en el primero); la promo no existe en DB. |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-049: una categoría inexistente o isClientOnly + isProfessionalOnly ...` |

### CP-BE-PAY-056 — DEF-BE-049: promo de categoría: sin serviceId, de otra categoría o del servicio correcto

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-056 |
| Título | DEF-BE-049: promo de categoría: sin serviceId, de otra categoría o del servicio correcto |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-049 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Crear dos promos (categoría plomeria y una categoría nueva).<br>validate sin serviceId, con servicio de plomería para la otra categoría y para la correcta.<br>apply con la categoría incorrecta y luego la correcta. |
| Datos de prueba | servicio COMPLETED de plomería; monto 100000, 10 % |
| Resultado esperado | Inválida sin serviceId y con otra categoría (apply: `success false`, `currentUsage` sin cambio); válida con la correcta (descuento 10000, final 90000). |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-049: promo de categoría ...` |

### CP-BE-PAY-057 — DEF-BE-049: promo de servicios específicos solo aplica a esos servicios

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-057 |
| Título | DEF-BE-049: promo de servicios específicos solo aplica a esos servicios |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-049 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Crear una promo con `applicableServices: [servicio A]`.<br>validate y apply con el servicio B y con el A. |
| Datos de prueba | dos servicios COMPLETED del mismo cliente |
| Resultado esperado | B: inválida y apply `success false`; A: válida. |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-049: promo de servicios específicos ...` |

### CP-BE-PAY-058 — DEF-BE-049: isClientOnly excluye al profesional aprobado; isProfessionalOnly lo exige

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-058 |
| Título | DEF-BE-049: isClientOnly excluye al profesional aprobado; isProfessionalOnly lo exige |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-049 (interpretación restrictiva documentada arriba) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Crear una promo solo clientes y otra solo profesionales.<br>validate con un cliente y con un profesional APPROVED. |
| Datos de prueba | cliente nuevo y profesional aprobado |
| Resultado esperado | Solo-clientes: válida para el cliente, inválida para el profesional. Solo-profesionales: al revés. |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-049: isClientOnly excluye al profesional aprobado ...` |

### CP-BE-PAY-059 — DEF-BE-049: isFirstTimeOnly deja de valer tras un pago completado

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-059 |
| Título | DEF-BE-049: isFirstTimeOnly deja de valer tras un pago completado |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-049 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesional, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Crear una promo de primera compra.<br>validate con un usuario sin compras (válida).<br>Completar un pago de ese usuario por la pasarela fake.<br>validate de nuevo; validate con otro usuario nuevo. |
| Datos de prueba | dos clientes nuevos |
| Resultado esperado | Válida antes del pago; inválida después; válida para el otro usuario. |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-049: isFirstTimeOnly vale para quien no compró ...` |

### CP-BE-PAY-060 — DEF-BE-058: un amount distinto al del servicio -> 409 PAYMENT_AMOUNT_MISMATCH

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-060 |
| Título | DEF-BE-058: un amount distinto al del servicio -> 409 PAYMENT_AMOUNT_MISMATCH |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-058 (crítico, informe W3b 2026-11-21) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Crear un servicio COMPLETED de Gs. 270.000.<br>POST /payments con `amount: 1000`.<br>GET /payments/me. |
| Datos de prueba | cliente nuevo, servicio con `fixedPrice` 270000, amount 1000 |
| Resultado esperado | 409 con `errorCode: PAYMENT_AMOUNT_MISMATCH` y `details.expectedAmount = 270000`; no se crea ningún pago. |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-058: un amount distinto al del servicio -> 409 PAYMENT_AMOUNT_MISMATCH con expectedAmount y no se crea el pago` |

### CP-BE-PAY-061 — DEF-BE-058: sin amount (o con el correcto) el servidor cobra el precio acordado y respeta la comisión

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-061 |
| Título | DEF-BE-058: sin amount (o con el correcto) el servidor cobra el precio acordado y respeta la comisión |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-058; DEF-BE-051 (comisión = % / 100) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Servicio de Gs. 200.000.<br>POST /payments sin `amount`.<br>Otro servicio igual: POST con `amount: 200000`. |
| Datos de prueba | dos clientes nuevos |
| Resultado esperado | 201 con `amount = 200000`, `platformFee = 10000` (5 %) y `totalAmount = amount + fee + platformFee + tax`; el amount correcto también se acepta. |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-058: sin amount (o con el correcto) el servidor cobra el precio acordado y respeta la comisión (5 %)` |

### CP-BE-PAY-062 — DEF-BE-058: con promotionCode aplicado el servidor descuenta y el amount sin descuento se rechaza

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-062 |
| Título | DEF-BE-058: con promotionCode aplicado el servidor descuenta y el amount sin descuento se rechaza |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-058; DEF-BE-050 (monto inmutable) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Servicio de Gs. 100.000 y promo PERCENTAGE 20 %.<br>POST /promotions/apply con el serviceId.<br>POST /payments con `amount: 100000` + `promotionCode`.<br>POST /payments con `amount: 80000` + `promotionCode`.<br>PUT /payments/:id con `amount: 1000`. |
| Datos de prueba | cliente nuevo; promo sembrada por DB |
| Resultado esperado | 409 PAYMENT_AMOUNT_MISMATCH (expectedAmount 80000); luego 201 con `amount = 80000`; el PUT -> 409 PAYMENT_AMOUNT_IMMUTABLE. |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-058: con promotionCode aplicado el servidor descuenta; el amount sin descuento se rechaza y el pago queda inmutable` |

### CP-BE-PAY-063 — DEF-BE-058: promotionCode no aplicado a ese servicio (o aplicado por otro usuario) -> 409 PAYMENT_PROMOTION_NOT_APPLICABLE

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-063 |
| Título | DEF-BE-058: promotionCode no aplicado a ese servicio (o aplicado por otro usuario) -> 409 PAYMENT_PROMOTION_NOT_APPLICABLE |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-058 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | POST /payments con `promotionCode` sin haber aplicado la promo al servicio.<br>Otro usuario aplica la promo a su propio servicio; el primero reintenta. |
| Datos de prueba | dos clientes nuevos; promo 50 % |
| Resultado esperado | 409 PAYMENT_PROMOTION_NOT_APPLICABLE en ambos intentos; no se crea pago. |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-058: promotionCode sin haberse aplicado a ese servicio (o aplicado por otro usuario) -> 409 PAYMENT_PROMOTION_NOT_APPLICABLE` |

### CP-BE-PAY-064 — DEF-BE-058: un servicio sin ningún monto acordado -> 409 SERVICE_AMOUNT_UNKNOWN

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-064 |
| Título | DEF-BE-058: un servicio sin ningún monto acordado -> 409 SERVICE_AMOUNT_UNKNOWN |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-058 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Servicio COMPLETED al que se le borran `fixedPrice`, `finalAmount` y `totalAmount` por DB.<br>POST /payments. |
| Datos de prueba | cliente nuevo |
| Resultado esperado | 409 `SERVICE_AMOUNT_UNKNOWN`; no se cobra un monto inventado. |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-058: un servicio sin ningún monto acordado -> 409 SERVICE_AMOUNT_UNKNOWN` |

### CP-BE-PAY-065 — DEF-BE-055: tras un pago FAILED o CANCELLED se puede crear uno nuevo; con PENDING/COMPLETED sigue el 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-065 |
| Título | DEF-BE-055: tras un pago FAILED o CANCELLED se puede crear uno nuevo; con PENDING/COMPLETED sigue el 400 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-055 (alto) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Crear pago (PENDING); un segundo POST -> 400.<br>Rechazar en la pasarela fake (FAILED) y crear otro (201).<br>Cancelarlo (CANCELLED) y crear otro (201).<br>Aprobarlo (COMPLETED) y un POST más -> 400. |
| Datos de prueba | cliente nuevo, servicio de Gs. 100.000 |
| Resultado esperado | Bloquean PENDING/COMPLETED (400); FAILED y CANCELLED no. `GET /payments/me` lista CANCELLED, COMPLETED y FAILED. |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-055: tras un pago FAILED o CANCELLED se puede crear uno nuevo; con PENDING/COMPLETED sigue el 400` |

### CP-BE-PAY-066 — DEF-BE-055: dos reintentos simultáneos tras un FAILED crean exactamente un pago nuevo (x20)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-066 |
| Título | DEF-BE-055: dos reintentos simultáneos tras un FAILED crean exactamente un pago nuevo (x20) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-055; DEF-BE-035 (advisory lock por servicio) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Pago rechazado (FAILED).<br>Dos POST /payments en paralelo.<br>Repetir 20 veces con clientes nuevos. |
| Datos de prueba | 20 clientes y servicios nuevos |
| Resultado esperado | Siempre un 201 y un 400; en DB quedan exactamente 2 pagos del servicio (1 FAILED + 1 PENDING). |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-055: dos reintentos simultáneos tras un pago FAILED crean exactamente un pago nuevo (x20)` |

### CP-BE-PAY-067 — DEF-BE-057: details del método de pago inválidos -> 400; sin PAN completo ni CVV

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-067 |
| Título | DEF-BE-057: details del método de pago inválidos -> 400; sin PAN completo ni CVV |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-057 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | POST /payments/methods con `{cardLast4:"42", cardExpMonth:13, cardExpYear:2001}`; con PAN de 16 dígitos en cardLast4; con `cardNumber`; con `cvv`.<br>Alta válida con last4/brand/vencimiento. |
| Datos de prueba | cliente nuevo |
| Resultado esperado | 400 en los cuatro inválidos (lista cerrada de campos, `forbidNonWhitelisted`); 201 en el válido. Un vencimiento ya pasado se acepta al guardar (el pago lo rechaza con PAYMENT_METHOD_EXPIRED, CP-BE-PAY-015). |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-057: details de un método de pago inválidos -> 400; PAN completo y CVV no se aceptan; last4/brand/vencimiento sí` |

### CP-BE-PAY-068 — DEF-BE-060: el OpenAPI documenta el schema de la cola de reembolsos manuales pendientes

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-068 |
| Título | DEF-BE-060: el OpenAPI documenta el schema de la cola de reembolsos manuales pendientes |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-060 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Generar el documento OpenAPI con `SwaggerModule.createDocument`.<br>Leer `GET /admin/payments/refunds/pending-manual`.responses.200.<br>Llamar al endpoint como admin. |
| Datos de prueba | admin fixture |
| Resultado esperado | 200 con `content.application/json.schema` = arreglo de `PendingManualRefundResponseDTO`; el endpoint devuelve un arreglo. |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-060: el OpenAPI documenta el schema de la cola de reembolsos manuales pendientes` |

### CP-BE-PAY-U01..U04 (unitarios) — DEF-BE-057: validación de `details` (PaymentMethodDetailsDto)

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-U01..U04 (unitarios) |
| Título | DEF-BE-057: validación de `details` (PaymentMethodDetailsDto) |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-057 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | ValidationPipe con las opciones globales sobre `CreatePaymentMethodRequestDTO`. |
| Datos de prueba | cardLast4 de 2 dígitos, PAN, mes 13/0/1.5, año de 2 dígitos, accountLast4, walletEmail; claves cardNumber/pan/cvv/cvc |
| Resultado esperado | 400 para cada inválido y campo no permitido; válido pasa. |
| Automatizado en | `src/api/payments/dtos/request/payment-method-details.dto.spec.ts` — `CreatePaymentMethodRequestDTO.details (DEF-BE-057)` |

## Cobros del profesional (2026-12-29)

E2E en `test/e2e-real/cobros-profesional.e2e-real-spec.ts`; unitarios en `payments.service.spec.ts`,
`payment-db.service.spec.ts` y `payment-gateway-flow.service.spec.ts`. Prioridad P0.
Precondiciones: dos profesionales aprobados y un pago `COMPLETED` de un cliente al primero.

| ID | Título | Pasos | Resultado esperado |
|---|---|---|---|
| CP-BE-PAY-069 | El profesional ve su cobro sin datos del pagador | `GET /payments/received`, detalle y `?status=FAILED` | 200 con el cobro; sin `userId`, `users`, email ni teléfono; lista vacía |
| CP-BE-PAY-070 | Aísla los cobros | otro profesional, cliente, sin JWT, id no UUID, `GET /payments/:id` del profesional | 404; 403; 401; 400; 403 |
| CP-BE-PAY-071 | Avisa el pago a las dos partes | pagar y leer `/notifications` de ambos | `payment_received` y `payment_collected` con `data.referenceId` del pago |

## Avisos y cierre de reembolsos (2026-12-29)

Unitarios en `payments.service.spec.ts`. Prioridad P0.

| ID | Título | Pasos | Resultado esperado |
|---|---|---|---|
| CP-BE-PAY-072 | No informa éxito si la transacción ya se cerró | la pasarela reembolsa y `complete` devuelve `false` | 409 `REFUND_TRANSACTION_ALREADY_CLOSED`, log con referencias, sin aviso |
| CP-BE-PAY-073 | El aviso refleja el estado del reembolso | reembolso manual pendiente y luego confirmación | "Reembolso en proceso" y después "Reembolso procesado", ambos `payment_refunded` |
