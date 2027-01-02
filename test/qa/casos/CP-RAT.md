# CP-RAT — M7 Calificaciones (Backend)

Anonimato en todas las respuestas, doble calificación, IDOR en el alta, ciclo de vida (editar, reportar, borrar) y matriz de error. Origen: `openspec/ecosystem/e2e-master-plan.md` §3 (M7). DEF asociados: DEF-BE-061..066 y 071 (corregidos).

### CP-BE-RAT-001 — DEF-BE-063/071: una calificación anónima no expone la identidad del autor a un tercero en NINGÚN endpoint

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-001 |
| Título | DEF-BE-063/071: una calificación anónima no expone la identidad del autor a un tercero en NINGÚN endpoint |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-063/071: una calificación anónima no expone la identidad del autor a un tercero en NINGÚN endpoint |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-063/071: una calificación anónima no expone la identidad del autor a un tercero en NINGÚN endpoint` |

### CP-BE-RAT-002 — DEF-BE-063/071: tampoco se la expone al propio profesional calificado ni a otro profesional

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-002 |
| Título | DEF-BE-063/071: tampoco se la expone al propio profesional calificado ni a otro profesional |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-063/071: tampoco se la expone al propio profesional calificado ni a otro profesional |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-063/071: tampoco se la expone al propio profesional calificado ni a otro profesional` |

### CP-BE-RAT-003 — DEF-BE-063: la fila anónima no filtra al autor en createdBy

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-003 |
| Título | DEF-BE-063: la fila anónima no filtra al autor en createdBy |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-063: la fila anónima no filtra al autor en createdBy |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-063: la fila anónima no filtra al autor en createdBy` |

### CP-BE-RAT-003b — DEF-BE-071: la reseña anónima del perfil público no filtra el userId del autor

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-003b |
| Título | DEF-BE-071: la reseña anónima del perfil público no filtra el userId del autor |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-071: la reseña anónima del perfil público no filtra el userId del autor |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-071: la reseña anónima del perfil público no filtra el userId del autor` |

### CP-BE-RAT-003c — DEF-BE-081: el perfil público muestra solo el nombre del autor de una reseña visible

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-003c |
| Título | DEF-BE-081: el perfil público muestra solo el nombre del autor de una reseña visible |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066, 071 y 081 (esta ola); hallazgo de Web W4 (CP-WEB-RAT-307). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | `GET /professionals/:id/reviews` de una reseña no anónima expone del autor solo `firstName` y `lastName`, sin email, teléfono ni id. |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-081: el perfil público muestra solo el nombre del autor de una reseña visible` |

### CP-BE-RAT-004 — el autor SÍ ve su propia identidad, y el admin (ratings.audit:read) ve todo

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-004 |
| Título | el autor SÍ ve su propia identidad, y el admin (ratings.audit:read) ve todo |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | el autor SÍ ve su propia identidad, y el admin (ratings.audit:read) ve todo |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `el autor SÍ ve su propia identidad, y el admin (ratings.audit:read) ve todo` |

### CP-BE-RAT-005 — DEF-BE-066: listar por usuario (GET /ratings/user/:userId) no permite des-anonimizar por filtro

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-005 |
| Título | DEF-BE-066: listar por usuario (GET /ratings/user/:userId) no permite des-anonimizar por filtro |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-066: listar por usuario (GET /ratings/user/:userId) no permite des-anonimizar por filtro |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-066: listar por usuario (GET /ratings/user/:userId) no permite des-anonimizar por filtro` |

### CP-BE-RAT-006 — una calificación NO anónima sí muestra el nombre del autor (contraste del control)

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-006 |
| Título | una calificación NO anónima sí muestra el nombre del autor (contraste del control) |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | una calificación NO anónima sí muestra el nombre del autor (contraste del control) |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `una calificación NO anónima sí muestra el nombre del autor (contraste del control)` |

### CP-BE-RAT-007 — DEF-BE-063: PROFESSIONAL_TO_CLIENT anónima: el cliente calificado y un tercero no ven al profesional autor

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-007 |
| Título | DEF-BE-063: PROFESSIONAL_TO_CLIENT anónima: el cliente calificado y un tercero no ven al profesional autor |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-063: PROFESSIONAL_TO_CLIENT anónima: el cliente calificado y un tercero no ven al profesional autor |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-063: PROFESSIONAL_TO_CLIENT anónima: el cliente calificado y un tercero no ven al profesional autor` |

### CP-BE-RAT-008 — alta feliz: 201 con la calificación y el promedio del profesional la refleja

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-008 |
| Título | alta feliz: 201 con la calificación y el promedio del profesional la refleja |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | alta feliz: 201 con la calificación y el promedio del profesional la refleja |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `alta feliz: 201 con la calificación y el promedio del profesional la refleja` |

### CP-BE-RAT-009 — DEF-BE-061: calificar dos veces el mismo servicio -> 409 (no 400) y queda una sola

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-009 |
| Título | DEF-BE-061: calificar dos veces el mismo servicio -> 409 (no 400) y queda una sola |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-061: calificar dos veces el mismo servicio -> 409 (no 400) y queda una sola |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-061: calificar dos veces el mismo servicio -> 409 (no 400) y queda una sola` |

### CP-BE-RAT-010 — DEF-BE-061: 10 altas simultáneas del mismo servicio -> una 201, el resto 409, nunca 500

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-010 |
| Título | DEF-BE-061: 10 altas simultáneas del mismo servicio -> una 201, el resto 409, nunca 500 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-061: 10 altas simultáneas del mismo servicio -> una 201, el resto 409, nunca 500 |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-061: 10 altas simultáneas del mismo servicio -> una 201, el resto 409, nunca 500` |

### CP-BE-RAT-011 — validación: rating fuera de 1..5, UUID inválido, tipo inválido y campos faltantes -> 400 con el campo

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-011 |
| Título | validación: rating fuera de 1..5, UUID inválido, tipo inválido y campos faltantes -> 400 con el campo |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | validación: rating fuera de 1..5, UUID inválido, tipo inválido y campos faltantes -> 400 con el campo |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `validación: rating fuera de 1..5, UUID inválido, tipo inválido y campos faltantes -> 400 con el campo` |

### CP-BE-RAT-012 — mass assignment: campos no declarados (userId, createdBy, isReported) se rechazan con 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-012 |
| Título | mass assignment: campos no declarados (userId, createdBy, isReported) se rechazan con 400 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | mass assignment: campos no declarados (userId, createdBy, isReported) se rechazan con 400 |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `mass assignment: campos no declarados (userId, createdBy, isReported) se rechazan con 400` |

### CP-BE-RAT-013 — sin token -> 401 en todos los endpoints de ratings; cliente común en GET /admin/ratings -> 403

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-013 |
| Título | sin token -> 401 en todos los endpoints de ratings; cliente común en GET /admin/ratings -> 403 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | sin token -> 401 en todos los endpoints de ratings; cliente común en GET /admin/ratings -> 403 |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `sin token -> 401 en todos los endpoints de ratings; cliente común en GET /admin/ratings -> 403` |

### CP-BE-RAT-014 — DEF-BE-062: otro cliente NO puede calificar un servicio ajeno -> 403/404 y no se crea

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-014 |
| Título | DEF-BE-062: otro cliente NO puede calificar un servicio ajeno -> 403/404 y no se crea |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-062: otro cliente NO puede calificar un servicio ajeno -> 403/404 y no se crea |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-062: otro cliente NO puede calificar un servicio ajeno -> 403/404 y no se crea` |

### CP-BE-RAT-015 — DEF-BE-062: no se califica a un profesional que no atendió el servicio -> 403/404/409

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-015 |
| Título | DEF-BE-062: no se califica a un profesional que no atendió el servicio -> 403/404/409 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-062: no se califica a un profesional que no atendió el servicio -> 403/404/409 |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-062: no se califica a un profesional que no atendió el servicio -> 403/404/409` |

### CP-BE-RAT-016 — DEF-BE-062: no se califica un servicio que no está COMPLETED -> 409/422

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-016 |
| Título | DEF-BE-062: no se califica un servicio que no está COMPLETED -> 409/422 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-062: no se califica un servicio que no está COMPLETED -> 409/422 |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-062: no se califica un servicio que no está COMPLETED -> 409/422` |

### CP-BE-RAT-017 — DEF-BE-062: un cliente no puede falsificar una calificación PROFESSIONAL_TO_CLIENT por POST /ratings

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-017 |
| Título | DEF-BE-062: un cliente no puede falsificar una calificación PROFESSIONAL_TO_CLIENT por POST /ratings |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-062: un cliente no puede falsificar una calificación PROFESSIONAL_TO_CLIENT por POST /ratings |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-062: un cliente no puede falsificar una calificación PROFESSIONAL_TO_CLIENT por POST /ratings` |

### CP-BE-RAT-018 — DEF-BE-062: profesional inexistente o servicio inexistente -> 404 (no 500)

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-018 |
| Título | DEF-BE-062: profesional inexistente o servicio inexistente -> 404 (no 500) |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-062: profesional inexistente o servicio inexistente -> 404 (no 500) |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-062: profesional inexistente o servicio inexistente -> 404 (no 500)` |

### CP-BE-RAT-019 — DEF-BE-062: el profesional califica al cliente solo del servicio que atendió (otro profesional 403/404) y una vez (409)

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-019 |
| Título | DEF-BE-062: el profesional califica al cliente solo del servicio que atendió (otro profesional 403/404) y una vez (409) |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-062: el profesional califica al cliente solo del servicio que atendió (otro profesional 403/404) y una vez (409) |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-062: el profesional califica al cliente solo del servicio que atendió (otro profesional 403/404) y una vez (409)` |

### CP-BE-RAT-020 — solo el autor edita y borra (otro cliente, el profesional y un desconocido: 403); 404 si no existe; 400 si el id no es UUID

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-020 |
| Título | solo el autor edita y borra (otro cliente, el profesional y un desconocido: 403); 404 si no existe; 400 si el id no es UUID |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | solo el autor edita y borra (otro cliente, el profesional y un desconocido: 403); 404 si no existe; 400 si el id no es UUID |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `solo el autor edita y borra (otro cliente, el profesional y un desconocido: 403); 404 si no existe; 400 si el id no es UUID` |

### CP-BE-RAT-020b — DEF-BE-065 / OBS-BE-W4-01: el autor edita su calificación (rating y comment) dentro de la ventana de 24 h -> 200 con userName y professionalName resueltos

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-020b |
| Título | DEF-BE-065 / OBS-BE-W4-01: el autor edita su calificación (rating y comment) dentro de la ventana de 24 h -> 200 con userName y professionalName resueltos |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-065 / OBS-BE-W4-01: el autor edita su calificación (rating y comment) dentro de la ventana de 24 h -> 200 con userName y professionalName resueltos |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-065 / OBS-BE-W4-01: el autor edita su calificación (rating y comment) dentro de la ventana de 24 h -> 200 con userName y professionalName resueltos` |

### CP-BE-RAT-020c — decisión 2026-12-21: el admin NO puede borrar calificaciones ajenas (solo el autor, DELETE -> 403)

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-020c |
| Título | decisión 2026-12-21: el admin NO puede borrar calificaciones ajenas (solo el autor, DELETE -> 403) |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | Decisión de José (2026-12-21): no se habilita el borrado de calificaciones por admin. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Cliente, profesional, servicio y calificación creados por API. |
| Pasos | Reproducir las llamadas del test indicado en «Automatizado en». |
| Datos de prueba | Usuarios y servicios creados por API en cada corrida; sin datos reales ni secretos. |
| Resultado esperado | DELETE /ratings/:id con el token del admin responde 403 y la calificación sigue visible para su autor. |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `decisión 2026-12-21: el admin NO puede borrar calificaciones ajenas (solo el autor, DELETE -> 403)` |

### CP-BE-RAT-021 — editar con valores inválidos o campos no editables -> 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-021 |
| Título | editar con valores inválidos o campos no editables -> 400 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | editar con valores inválidos o campos no editables -> 400 |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `editar con valores inválidos o campos no editables -> 400` |

### CP-BE-RAT-022 — reportar: un tercero puede (200, queda isReported); el autor no puede reportar la propia (400)

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-022 |
| Título | reportar: un tercero puede (200, queda isReported); el autor no puede reportar la propia (400) |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | reportar: un tercero puede (200, queda isReported); el autor no puede reportar la propia (400) |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `reportar: un tercero puede (200, queda isReported); el autor no puede reportar la propia (400)` |

### CP-BE-RAT-023 — DEF-BE-064: una calificación borrada deja de ser visible en detalle, recientes y listado por usuario

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-023 |
| Título | DEF-BE-064: una calificación borrada deja de ser visible en detalle, recientes y listado por usuario |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-064: una calificación borrada deja de ser visible en detalle, recientes y listado por usuario |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `DEF-BE-064: una calificación borrada deja de ser visible en detalle, recientes y listado por usuario` |

### CP-BE-RAT-024 — agregados (average, top-professionals, stats) responden 200 sin identidades y con listas vacías para quien no tiene datos

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-024 |
| Título | agregados (average, top-professionals, stats) responden 200 sin identidades y con listas vacías para quien no tiene datos |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M7 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); S2-A01 (IDOR en ratings, propinas y disputas); DEF-BE-061..066 y 071 (esta ola). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Clientes, profesionales, servicios y pagos se crean por API en cada corrida (nombre único por autor para detectar fugas de identidad por texto). Los pagos se confirman por el camino real de la pasarela FAKE (helper gatewayDecide). |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | agregados (average, top-professionals, stats) responden 200 sin identidades y con listas vacías para quien no tiene datos |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `agregados (average, top-professionals, stats) responden 200 sin identidades y con listas vacías para quien no tiene datos` |

### CP-BE-RAT-025 — cada usuario reporta una calificación una sola vez (409) y el motivo del reporte solo lo ve moderación

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-025 |
| Título | cada usuario reporta una calificación una sola vez (409) y el motivo del reporte solo lo ve moderación |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | Matriz S2, hallazgo H-11; S2-API3 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`). Usuarios y datos se crean por API en cada corrida. |
| Pasos | 1. Un tercero reporta una calificación (201).<br>2. El mismo usuario la reporta otra vez.<br>3. Otro usuario la reporta.<br>4. Se lee la calificación como tercero, como autor y como admin. |
| Datos de prueba | Motivo con sufijo único por corrida |
| Resultado esperado | 1: 201 con `reportReason` null. 2: 409 `RATING_ALREADY_REPORTED`. 3: 201. Dos filas en `rating_reports` con reporteros distintos. Tercero y autor ven `isReported` true y `reportReason` null; admin ve el último motivo. La respuesta no trae `checksum`, `changeSignature` ni `lastChangedBy`. |
| Automatizado en | `test/e2e-real/ratings-tips-disputas.e2e-real-spec.ts` — `cada usuario reporta una calificación una sola vez (409) y el motivo del reporte solo lo ve moderación` |

### CP-BE-RAT-026 — registra el reporte a nombre de quien reporta, limita los reportes diarios y oculta el motivo fuera de moderación

| Campo | Contenido |
|---|---|
| ID | CP-BE-RAT-026 |
| Título | registra el reporte a nombre de quien reporta, limita los reportes diarios y oculta el motivo fuera de moderación |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | Matriz S2, hallazgos H-11 y H-12; S2-API3 |
| Precondiciones | Ninguna (mocks) |
| Pasos | Ejecutar `pnpm test` sobre los specs indicados |
| Datos de prueba | Reportes con el contador en 0 y en el límite; error de clave única simulado |
| Resultado esperado | El reporte se guarda con el id de quien reporta en una transacción; 409 ante el duplicado; 429 al alcanzar `RATING_REPORT_DAILY_LIMIT`; el mapper devuelve solo los campos declarados, `reportReason` solo a un usuario privilegiado y `serviceId` en null en una reseña anónima vista por un tercero. |
| Automatizado en | `src/api/ratings/services/ratings.service.spec.ts` — `reportRating`; `src/api/ratings/helpers/ratings-response.helper.spec.ts`; `src/modules/ratings-db/services/ratings-db.service.spec.ts` — `report`, `countReportsBySince` |
