# CP-TIP — M7 Propinas (Backend)

Propinas PERCENTAGE y FREE, IDOR y validaciones (complementa CP-PAY-0xx de W3). OBS-W4-01 (CERRADO 2026-12-21, decisión de José): una propina inválida o repetida responde 400 (decisión de DEF-BE-042) y no 409; se mantiene.

### CP-BE-TIP-001 — PERCENTAGE: el monto sale del pago (server-side) y FREE usa el monto enviado

| Campo | Contenido |
|---|---|
| ID | CP-BE-TIP-001 |
| Título | PERCENTAGE: el monto sale del pago (server-side) y FREE usa el monto enviado |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | PERCENTAGE: el monto sale del pago (server-side) y FREE usa el monto enviado |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `PERCENTAGE: el monto sale del pago (server-side) y FREE usa el monto enviado` |

### CP-BE-TIP-002 — IDOR: ni el profesional, ni otro cliente, ni otro profesional pueden propinar ni leer la propina (403); sin token 401

| Campo | Contenido |
|---|---|
| ID | CP-BE-TIP-002 |
| Título | IDOR: ni el profesional, ni otro cliente, ni otro profesional pueden propinar ni leer la propina (403); sin token 401 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | IDOR: ni el profesional, ni otro cliente, ni otro profesional pueden propinar ni leer la propina (403); sin token 401 |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `IDOR: ni el profesional, ni otro cliente, ni otro profesional pueden propinar ni leer la propina (403); sin token 401` |

### CP-BE-TIP-003 — pago inexistente -> 404; id no UUID -> 400; sin pago COMPLETED -> 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-TIP-003 |
| Título | pago inexistente -> 404; id no UUID -> 400; sin pago COMPLETED -> 400 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | pago inexistente -> 404; id no UUID -> 400; sin pago COMPLETED -> 400 |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `pago inexistente -> 404; id no UUID -> 400; sin pago COMPLETED -> 400` |

### CP-BE-TIP-004 — validación: FREE sin monto, PERCENTAGE sin porcentaje y cuerpo vacío -> 400 con el campo

| Campo | Contenido |
|---|---|
| ID | CP-BE-TIP-004 |
| Título | validación: FREE sin monto, PERCENTAGE sin porcentaje y cuerpo vacío -> 400 con el campo |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | validación: FREE sin monto, PERCENTAGE sin porcentaje y cuerpo vacío -> 400 con el campo |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `validación: FREE sin monto, PERCENTAGE sin porcentaje y cuerpo vacío -> 400 con el campo` |

### CP-BE-TIP-005 — segunda propina sobre el mismo pago se rechaza (4xx) y el GET devuelve solo la primera

| Campo | Contenido |
|---|---|
| ID | CP-BE-TIP-005 |
| Título | segunda propina sobre el mismo pago se rechaza (4xx) y el GET devuelve solo la primera |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | segunda propina sobre el mismo pago se rechaza (4xx) y el GET devuelve solo la primera |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `segunda propina sobre el mismo pago se rechaza (4xx) y el GET devuelve solo la primera` |

### CP-BE-TIP-006 — el admin puede leer la propina de cualquier pago; sin propina el GET devuelve null/vacío

| Campo | Contenido |
|---|---|
| ID | CP-BE-TIP-006 |
| Título | el admin puede leer la propina de cualquier pago; sin propina el GET devuelve null/vacío |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | el admin puede leer la propina de cualquier pago; sin propina el GET devuelve null/vacío |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `el admin puede leer la propina de cualquier pago; sin propina el GET devuelve null/vacío` |

### CP-BE-TIP-007 — GET /tips/config exige sesión (401 sin token) y devuelve la configuración

| Campo | Contenido |
|---|---|
| ID | CP-BE-TIP-007 |
| Título | GET /tips/config exige sesión (401 sin token) y devuelve la configuración |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | GET /tips/config exige sesión (401 sin token) y devuelve la configuración |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `GET /tips/config exige sesión (401 sin token) y devuelve la configuración` |
