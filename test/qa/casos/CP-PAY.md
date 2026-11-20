# CP-PAY — M6 Pagos, promos, propinas y disputas (Backend)

Especificación según `C:\workspace\QA-DOC-STANDARD.md` §2. Casos CP-BE-PAY-001..053 de la ola W3 (Tier 5 del plan e2e). Los marcados `(corregido)` tuvieron un `it.failing` que pasó a `it` al cerrarse el defecto; los `(ABIERTO, it.failing)` siguen abiertos con su propuesta (ver abajo).

## Límite de Stripe / pasarela en e2e (leer primero)

- **No hay provider de pasarela en el backend:** el SDK de Stripe está en `package.json` pero no se importa en `src/`; el webhook `POST /payments/webhooks/:provider` fue removido (2026-09-04) y la pasarela definida para Paraguay (Dinelco Checkout) está pendiente (`openspec/changes/0014-dinelco-checkout-integration.md`). `PaymentStatus.COMPLETED` **no tiene ningún escritor** en el código. No se llama a ninguna red externa.
- **Qué se cubre:** todo lo que está detrás del "provider": alta y cálculo de montos (fee del proveedor, comisión de plataforma, impuesto), validaciones, cancelación, vencimiento de medios, listados, reembolsos, propinas, disputas y promos.
- **Qué NO se puede probar hoy:** el cobro real, la transición PENDING -> COMPLETED/FAILED por callback de la pasarela, y la idempotencia por *idempotency key* (el DTO no tiene ese campo). La confirmación se simula escribiendo COMPLETED directo en la DB e2e (helper `markCompleted`), y la idempotencia se cubrió como "un solo pago por (usuario, servicio)" (CP-BE-PAY-012/013).
- Las claves `sk_test_*` del stack e2e son stubs que ningún código usa.

## Decisiones, reglas vigentes y notas

- **Pago:** solo de un servicio COMPLETED, por su dueño, con el profesional asignado (DEF-BE-034/036); un segundo intento -> 400 (`ALREADY_EXISTS_FOR_SERVICE`), también en paralelo (DEF-BE-035).
- **Reembolso:** exige `payments.audit:read` o `admin:all`; el staff puede reembolsar el pago de cualquier cliente (DEF-BE-038). Las pruebas de parciales usan un pago cuyo pagador es el admin sobre un servicio del propio admin. Reembolso por encima del saldo -> 400 (no 409); el `refundedAmount` queda en `refundDetails`.
- **Propinas:** PERCENTAGE (calcula el monto server-side sobre `amount`, no sobre el total) y FREE se prueban. **FIXED no tiene UI** pero la API lo acepta igual (CP-BE-PAY-040); se documenta, no se bloquea.
- **Promos:** el modelo `Promotion` **no tiene país ni categoría** (CP-BE-PAY-038 lo documenta): "promo de otro país/categoría" no se puede expresar ni restringir hoy. Redondeo: PERCENTAGE se redondea a 2 decimales, FIXED_AMOUNT y FREE_SERVICE no; no hay una regla de moneda sin decimales para PYG (decisión de producto, abierta). `maxUsagePerUser` por defecto 1.
- **Disputas:** `NO_REFUND` deja la disputa en REJECTED (improcedente); `OTHER_REMEDY` y los reembolsos, en RESOLVED. Resolver con un reembolso inválido deja la disputa sin resolver (atomicidad).

## Defectos abiertos y propuesta

- **DEF-BE-049 (abierto, medio):** `CreatePromotionRequestDTO` acepta `applicableCategories`, `applicableServices`, `isFirstTimeOnly`, `isProfessionalOnly` e `isClientOnly`, pero `Promotion` no tiene columnas para ellos: se descartan en silencio y una promo pensada como "solo clientes" o "solo primera compra" queda abierta a todos. Propuesta: migración que agregue `allowedUserTypes`/`isFirstTimeOnly`/categorías/país (producto define las reglas) o rechazar con 400 los campos no soportados (hoy Web los manda siempre, habría que coordinar).
- **DEF-BE-050 (abierto, medio, it.failing CP-BE-PAY-053):** `PUT /payments/:id` cambia `amount` sin recalcular `fee`, `platformFee`, `tax` ni `totalAmount` (el total queda desfasado). Regla de dinero: propuesta de recalcular con `FeeCalculatorService` y `TaxService` igual que `createPayment`, o prohibir editar montos y obligar a cancelar y recrear.


### CP-BE-PAY-001 — Alta, listado y detalle del método: pertenece al usuario y no se mezcla con otro usuario

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-001 |
| Título | Alta, listado y detalle del método: pertenece al usuario y no se mezcla con otro usuario |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | GET /payments/:id.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El dueño y admin lo ven; otro usuario 403/404; sin JWT 401; inexistente 404 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `GET /payments/:id: el dueño y admin lo ven; otro usuario 403/404; sin JWT 401; inexistente 404` |

### CP-BE-PAY-018 — /payments/me solo devuelve lo propio; GET /payments (global), summary, trends y export exigen permiso de auditoría

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-018 |
| Título | /payments/me solo devuelve lo propio; GET /payments (global), summary, trends y export exigen permiso de auditoría |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | /payments/me solo devuelve lo propio; GET /payments (global), summary, trends y export exigen permiso de auditoría |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `/payments/me solo devuelve lo propio; GET /payments (global), summary, trends y export exigen permiso de auditoría` |

### CP-BE-PAY-019 — PUT /payments/:id por un usuario que no es el dueño -> 403 y el pago no cambia

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-019 |
| Título | PUT /payments/:id por un usuario que no es el dueño -> 403 y el pago no cambia |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-037 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | PUT /payments/:id por un usuario que no es el dueño.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 403 y el pago no cambia |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-037: PUT /payments/:id por un usuario que no es el dueño -> 403 y el pago no cambia` |

### CP-BE-PAY-053 — Editar el monto de un pago PENDING recalcula fee, comisión, impuesto y total

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-053 |
| Título | Editar el monto de un pago PENDING recalcula fee, comisión, impuesto y total |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales); DEF-BE-050 (ABIERTO, it.failing) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Editar el monto de un pago PENDING recalcula fee, comisión, impuesto y total |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-050 (abierto): editar el monto de un pago PENDING recalcula fee, comisión, impuesto y total` |

### CP-BE-PAY-020 — Reembolsos parciales consecutivos hasta el total: PARTIAL_REFUNDED y al agotar REFUNDED; uno más -> 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-020 |
| Título | Reembolsos parciales consecutivos hasta el total: PARTIAL_REFUNDED y al agotar REFUNDED; uno más -> 400 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El staff puede crear una promoción por API (el DTO y el modelo coinciden) |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `DEF-BE-041: el staff puede crear una promoción por API (el DTO y el modelo coinciden)` |

### CP-BE-PAY-038 — LÍMITE: el modelo Promotion no tiene país ni categoría; una promo "de otra categoría" no se puede expresar ni restringir hoy

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-038 |
| Título | LÍMITE: el modelo Promotion no tiene país ni categoría; una promo "de otra categoría" no se puede expresar ni restringir hoy |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | LÍMITE.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El modelo Promotion no tiene país ni categoría; una promo "de otra categoría" no se puede expresar ni restringir hoy |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `LÍMITE: el modelo Promotion no tiene país ni categoría; una promo "de otra categoría" no se puede expresar ni restringir hoy` |

### CP-BE-PAY-039 — Propina PERCENTAGE: el monto se calcula server-side sobre el amount y queda en el pago

| Campo | Contenido |
|---|---|
| ID | CP-BE-PAY-039 |
| Título | Propina PERCENTAGE: el monto se calcula server-side sobre el amount y queda en el pago |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M6 del plan maestro (§3); openspec/specs/e2e-test-plan.md Tier 5; PRs #24-#27 (payment-methods, P2002, reembolsos parciales) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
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
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); Basic Auth web `tekoapp-web`. Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | La cola de staff /admin/disputes lista con paginación y filtra por estado; un cliente común 403 |
| Automatizado en | `test/e2e-real/pagos-promos.e2e-real-spec.ts` — `la cola de staff /admin/disputes lista con paginación y filtra por estado; un cliente común 403` |
