# CP-DIS — M7 Disputas de pago (Backend)

Transiciones inválidas, identificadores, permisos y forma de la respuesta (complementa CP-BE-PAY-045..052 de W3).

### CP-BE-DIS-001 — claim y resolve: un cliente, el profesional del pago y otro profesional reciben 403; sin token 401

| Campo | Contenido |
|---|---|
| ID | CP-BE-DIS-001 |
| Título | claim y resolve: un cliente, el profesional del pago y otro profesional reciben 403; sin token 401 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | claim y resolve: un cliente, el profesional del pago y otro profesional reciben 403; sin token 401 |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `claim y resolve: un cliente, el profesional del pago y otro profesional reciben 403; sin token 401` |

### CP-BE-DIS-002 — id inexistente -> 404; id no UUID -> 400 en claim y resolve

| Campo | Contenido |
|---|---|
| ID | CP-BE-DIS-002 |
| Título | id inexistente -> 404; id no UUID -> 400 en claim y resolve |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | id inexistente -> 404; id no UUID -> 400 en claim y resolve |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `id inexistente -> 404; id no UUID -> 400 en claim y resolve` |

### CP-BE-DIS-003 — resolver sin pasar por claim es válido (OPEN -> REJECTED); luego claim/resolve/retirar -> 409

| Campo | Contenido |
|---|---|
| ID | CP-BE-DIS-003 |
| Título | resolver sin pasar por claim es válido (OPEN -> REJECTED); luego claim/resolve/retirar -> 409 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | resolver sin pasar por claim es válido (OPEN -> REJECTED); luego claim/resolve/retirar -> 409 |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `resolver sin pasar por claim es válido (OPEN -> REJECTED); luego claim/resolve/retirar -> 409` |

### CP-BE-DIS-004 — una disputa retirada no se puede tomar ni resolver (409)

| Campo | Contenido |
|---|---|
| ID | CP-BE-DIS-004 |
| Título | una disputa retirada no se puede tomar ni resolver (409) |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | una disputa retirada no se puede tomar ni resolver (409) |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `una disputa retirada no se puede tomar ni resolver (409)` |

### CP-BE-DIS-005 — validación: resolución inválida, notas cortas y reembolso <= 0 -> 400 con el campo

| Campo | Contenido |
|---|---|
| ID | CP-BE-DIS-005 |
| Título | validación: resolución inválida, notas cortas y reembolso <= 0 -> 400 con el campo |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | validación: resolución inválida, notas cortas y reembolso <= 0 -> 400 con el campo |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `validación: resolución inválida, notas cortas y reembolso <= 0 -> 400 con el campo` |

### CP-BE-DIS-006 — abrir: motivo inválido o evidencia fuera de rango -> 400; pago inexistente -> 404; id no UUID -> 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-DIS-006 |
| Título | abrir: motivo inválido o evidencia fuera de rango -> 400; pago inexistente -> 404; id no UUID -> 400 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | abrir: motivo inválido o evidencia fuera de rango -> 400; pago inexistente -> 404; id no UUID -> 400 |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `abrir: motivo inválido o evidencia fuera de rango -> 400; pago inexistente -> 404; id no UUID -> 400` |

### CP-BE-DIS-007 — la respuesta de la disputa solo expone nombre y referenceId de las partes (sin email, teléfono ni PK)

| Campo | Contenido |
|---|---|
| ID | CP-BE-DIS-007 |
| Título | la respuesta de la disputa solo expone nombre y referenceId de las partes (sin email, teléfono ni PK) |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | la respuesta de la disputa solo expone nombre y referenceId de las partes (sin email, teléfono ni PK) |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `la respuesta de la disputa solo expone nombre y referenceId de las partes (sin email, teléfono ni PK)` |
