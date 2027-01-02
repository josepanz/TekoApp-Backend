# CP-CMP — M9 Cumplimiento (Backend)

Consentimientos legales, administración legal, disclosure de IA, USER_CONTENT_LIABILITY (DEF-BE-072, CERRADO 2026-12-21: se exige por defecto, desactivable por configuración) y eliminación de cuenta con anonimización verificada en la DB. DEF asociados: DEF-BE-076..080.

### CP-BE-CMP-001 — sin token -> 401 en pendientes, aceptar, historial y revocación; un cliente en /admin/legal/* -> 403

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-001 |
| Título | sin token -> 401 en pendientes, aceptar, historial y revocación; un cliente en /admin/legal/* -> 403 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | sin token -> 401 en pendientes, aceptar, historial y revocación; un cliente en /admin/legal/* -> 403 |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `sin token -> 401 en pendientes, aceptar, historial y revocación; un cliente en /admin/legal/* -> 403` |

### CP-BE-CMP-002 — un usuario nuevo tiene versiones pendientes; aceptar una (201) la quita de pendientes y la deja en su historial

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-002 |
| Título | un usuario nuevo tiene versiones pendientes; aceptar una (201) la quita de pendientes y la deja en su historial |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | un usuario nuevo tiene versiones pendientes; aceptar una (201) la quita de pendientes y la deja en su historial |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `un usuario nuevo tiene versiones pendientes; aceptar una (201) la quita de pendientes y la deja en su historial` |

### CP-BE-CMP-003 — aceptar dos veces -> 409; versión inexistente -> 404; id no UUID -> 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-003 |
| Título | aceptar dos veces -> 409; versión inexistente -> 404; id no UUID -> 400 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | aceptar dos veces -> 409; versión inexistente -> 404; id no UUID -> 400 |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `aceptar dos veces -> 409; versión inexistente -> 404; id no UUID -> 400` |

### CP-BE-CMP-004 — el consentimiento pendiente bloquea la operación protegida (403 CONSENT_REQUIRED) y aceptarlo la habilita; el de otro usuario no cuenta

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-004 |
| Título | el consentimiento pendiente bloquea la operación protegida (403 CONSENT_REQUIRED) y aceptarlo la habilita; el de otro usuario no cuenta |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | el consentimiento pendiente bloquea la operación protegida (403 CONSENT_REQUIRED) y aceptarlo la habilita; el de otro usuario no cuenta |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `el consentimiento pendiente bloquea la operación protegida (403 CONSENT_REQUIRED) y aceptarlo la habilita; el de otro usuario no cuenta` |

### CP-BE-CMP-005 — el historial es propio: no muestra los consentimientos de otro usuario

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-005 |
| Título | el historial es propio: no muestra los consentimientos de otro usuario |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | el historial es propio: no muestra los consentimientos de otro usuario |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `el historial es propio: no muestra los consentimientos de otro usuario` |

### CP-BE-CMP-006 — DEF-BE-076: revocar el consentimiento de contenido de otro usuario -> 403/404 y el consentimiento sigue vigente

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-006 |
| Título | DEF-BE-076: revocar el consentimiento de contenido de otro usuario -> 403/404 y el consentimiento sigue vigente |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-076: revocar el consentimiento de contenido de otro usuario -> 403/404 y el consentimiento sigue vigente |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `DEF-BE-076: revocar el consentimiento de contenido de otro usuario -> 403/404 y el consentimiento sigue vigente` |

### CP-BE-CMP-006b — DEF-BE-080: el dueño revoca su consentimiento de contenido (204, queda revocado); repetir o un id inexistente 404; id no UUID 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-006b |
| Título | DEF-BE-080: el dueño revoca su consentimiento de contenido (204, queda revocado); repetir o un id inexistente 404; id no UUID 400 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-080: el dueño revoca su consentimiento de contenido (204, queda revocado); repetir o un id inexistente 404; id no UUID 400 |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `DEF-BE-080: el dueño revoca su consentimiento de contenido (204, queda revocado); repetir o un id inexistente 404; id no UUID 400` |

### CP-BE-CMP-006c — DEF-BE-080: con retención legal activa para el tipo de contenido no se puede revocar (409 LEGAL_HOLD_ACTIVE)

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-006c |
| Título | DEF-BE-080: con retención legal activa para el tipo de contenido no se puede revocar (409 LEGAL_HOLD_ACTIVE) |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-080: con retención legal activa para el tipo de contenido no se puede revocar (409 LEGAL_HOLD_ACTIVE) |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `DEF-BE-080: con retención legal activa para el tipo de contenido no se puede revocar (409 LEGAL_HOLD_ACTIVE)` |

### CP-BE-CMP-007 — administración legal: el admin crea (201), lista y edita una versión; datos inválidos -> 400 con el campo

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-007 |
| Título | administración legal: el admin crea (201), lista y edita una versión; datos inválidos -> 400 con el campo |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | administración legal: el admin crea (201), lista y edita una versión; datos inválidos -> 400 con el campo |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `administración legal: el admin crea (201), lista y edita una versión; datos inválidos -> 400 con el campo` |

### CP-BE-CMP-008 — DEF-BE-072: crear contenido de usuario (servicio y calificación) exige USER_CONTENT_LIABILITY_DISCLAIMER; tras aceptarlo la creación pasa

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-008 |
| Título | DEF-BE-072: crear contenido de usuario (servicio y calificación) exige USER_CONTENT_LIABILITY_DISCLAIMER; tras aceptarlo la creación pasa |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-072: crear contenido de usuario (servicio y calificación) exige USER_CONTENT_LIABILITY_DISCLAIMER; tras aceptarlo la creación pasa |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `DEF-BE-072: crear contenido de usuario (servicio y calificación) exige USER_CONTENT_LIABILITY_DISCLAIMER; tras aceptarlo la creación pasa` |

### CP-BE-CMP-009 — el dueño declara su descripción de servicio como asistida por IA; es visible para otros usuarios y queda en la auditoría admin

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-009 |
| Título | el dueño declara su descripción de servicio como asistida por IA; es visible para otros usuarios y queda en la auditoría admin |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | el dueño declara su descripción de servicio como asistida por IA; es visible para otros usuarios y queda en la auditoría admin |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `el dueño declara su descripción de servicio como asistida por IA; es visible para otros usuarios y queda en la auditoría admin` |

### CP-BE-CMP-010 — IDOR: otro usuario no puede declarar ni retirar la declaración de un contenido ajeno (403); sin token 401

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-010 |
| Título | IDOR: otro usuario no puede declarar ni retirar la declaración de un contenido ajeno (403); sin token 401 |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | IDOR: otro usuario no puede declarar ni retirar la declaración de un contenido ajeno (403); sin token 401 |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `IDOR: otro usuario no puede declarar ni retirar la declaración de un contenido ajeno (403); sin token 401` |

### CP-BE-CMP-011 — retirar la declaración (204) la quita; retirar otra vez 404; el GET de una entidad sin declaración devuelve vacío

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-011 |
| Título | retirar la declaración (204) la quita; retirar otra vez 404; el GET de una entidad sin declaración devuelve vacío |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | retirar la declaración (204) la quita; retirar otra vez 404; el GET de una entidad sin declaración devuelve vacío |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `retirar la declaración (204) la quita; retirar otra vez 404; el GET de una entidad sin declaración devuelve vacío` |

### CP-BE-CMP-012 — validación: tipo no declarable 400, entidad inexistente 404, UUID inválido 400, nota > 500 caracteres 400; declarar de nuevo es idempotente

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-012 |
| Título | validación: tipo no declarable 400, entidad inexistente 404, UUID inválido 400, nota > 500 caracteres 400; declarar de nuevo es idempotente |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | validación: tipo no declarable 400, entidad inexistente 404, UUID inválido 400, nota > 500 caracteres 400; declarar de nuevo es idempotente |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `validación: tipo no declarable 400, entidad inexistente 404, UUID inválido 400, nota > 500 caracteres 400; declarar de nuevo es idempotente` |

### CP-BE-CMP-013 — el profesional declara la descripción de su perfil (PROFESSIONAL_DESCRIPTION) y otro profesional no puede

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-013 |
| Título | el profesional declara la descripción de su perfil (PROFESSIONAL_DESCRIPTION) y otro profesional no puede |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | el profesional declara la descripción de su perfil (PROFESSIONAL_DESCRIPTION) y otro profesional no puede |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `el profesional declara la descripción de su perfil (PROFESSIONAL_DESCRIPTION) y otro profesional no puede` |

### CP-BE-CMP-014 — sin token -> 401 en solicitar y cancelar

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-014 |
| Título | sin token -> 401 en solicitar y cancelar |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | sin token -> 401 en solicitar y cancelar |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `sin token -> 401 en solicitar y cancelar` |

### CP-BE-CMP-014b — DEF-BE-077: una cuenta sin verificar (PENDING_VERIFICATION) que pide la baja se borra de inmediato (borrado lógico) y ya no puede entrar

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-014b |
| Título | DEF-BE-077: una cuenta sin verificar (PENDING_VERIFICATION) que pide la baja se borra de inmediato (borrado lógico) y ya no puede entrar |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-077: una cuenta sin verificar (PENDING_VERIFICATION) que pide la baja se borra de inmediato (borrado lógico) y ya no puede entrar |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `DEF-BE-077: una cuenta sin verificar (PENDING_VERIFICATION) que pide la baja se borra de inmediato (borrado lógico) y ya no puede entrar` |

### CP-BE-CMP-015 — DEF-BE-079: solicitar (200, PENDING_DELETION con fecha de gracia) -> cancelar (200, ACTIVE) -> cancelar otra vez 400 DELETION_NOT_REQUESTED

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-015 |
| Título | DEF-BE-079: solicitar (200, PENDING_DELETION con fecha de gracia) -> cancelar (200, ACTIVE) -> cancelar otra vez 400 DELETION_NOT_REQUESTED |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-079: solicitar (200, PENDING_DELETION con fecha de gracia) -> cancelar (200, ACTIVE) -> cancelar otra vez 400 DELETION_NOT_REQUESTED |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `DEF-BE-079: solicitar (200, PENDING_DELETION con fecha de gracia) -> cancelar (200, ACTIVE) -> cancelar otra vez 400 DELETION_NOT_REQUESTED` |

### CP-BE-CMP-016 — DEF-BE-079: durante la ventana de gracia el usuario puede iniciar sesión, usar su token y cancelar el pedido

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-016 |
| Título | DEF-BE-079: durante la ventana de gracia el usuario puede iniciar sesión, usar su token y cancelar el pedido |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-079: durante la ventana de gracia el usuario puede iniciar sesión, usar su token y cancelar el pedido |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `DEF-BE-079: durante la ventana de gracia el usuario puede iniciar sesión, usar su token y cancelar el pedido` |

### CP-BE-CMP-017 — bloqueantes: un servicio activo (PENDING) impide la baja con 409 DELETION_BLOCKED y detalle ACTIVE_SERVICE; completado no bloquea

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-017 |
| Título | bloqueantes: un servicio activo (PENDING) impide la baja con 409 DELETION_BLOCKED y detalle ACTIVE_SERVICE; completado no bloquea |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | bloqueantes: un servicio activo (PENDING) impide la baja con 409 DELETION_BLOCKED y detalle ACTIVE_SERVICE; completado no bloquea |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `bloqueantes: un servicio activo (PENDING) impide la baja con 409 DELETION_BLOCKED y detalle ACTIVE_SERVICE; completado no bloquea` |

### CP-BE-CMP-018 — bloqueantes: una disputa abierta impide la baja (OPEN_DISPUTE) y al resolverla se permite

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-018 |
| Título | bloqueantes: una disputa abierta impide la baja (OPEN_DISPUTE) y al resolverla se permite |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | bloqueantes: una disputa abierta impide la baja (OPEN_DISPUTE) y al resolverla se permite |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `bloqueantes: una disputa abierta impide la baja (OPEN_DISPUTE) y al resolverla se permite` |

### CP-BE-CMP-019 — DEF-BE-079: pedido y cancelación de OTRO usuario no afectan a terceros: cada endpoint opera solo sobre el JWT

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-019 |
| Título | DEF-BE-079: pedido y cancelación de OTRO usuario no afectan a terceros: cada endpoint opera solo sobre el JWT |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-079: pedido y cancelación de OTRO usuario no afectan a terceros: cada endpoint opera solo sobre el JWT |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `DEF-BE-079: pedido y cancelación de OTRO usuario no afectan a terceros: cada endpoint opera solo sobre el JWT` |

### CP-BE-CMP-020 — DEF-BE-079: el job no toca a quien sigue dentro de la ventana de gracia ni a quien canceló

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-020 |
| Título | DEF-BE-079: el job no toca a quien sigue dentro de la ventana de gracia ni a quien canceló |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-079: el job no toca a quien sigue dentro de la ventana de gracia ni a quien canceló |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `DEF-BE-079: el job no toca a quien sigue dentro de la ventana de gracia ni a quien canceló` |

### CP-BE-CMP-021 — anonimización completa de un cliente: el job vacía sus datos personales y la cuenta deja de existir para el login, el token y el refresh

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-021 |
| Título | anonimización completa de un cliente: el job vacía sus datos personales y la cuenta deja de existir para el login, el token y el refresh |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | El job vacía los datos personales, la cuenta deja de existir para el login, el token y el refresh, y (OBS-W4-03) no queda ninguna fila en `UserCredentials` del usuario: ni el hash activo ni el histórico de contraseñas. |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `anonimización completa de un cliente: el job vacía sus datos personales y la cuenta deja de existir para el login, el token y el refresh` |

### CP-BE-CMP-022 — anonimización de un profesional: queda SUSPENDED e inactivo, sus documentos pierden la key de archivo y sale de las búsquedas

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-022 |
| Título | anonimización de un profesional: queda SUSPENDED e inactivo, sus documentos pierden la key de archivo y sale de las búsquedas |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | anonimización de un profesional: queda SUSPENDED e inactivo, sus documentos pierden la key de archivo y sale de las búsquedas |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `anonimización de un profesional: queda SUSPENDED e inactivo, sus documentos pierden la key de archivo y sale de las búsquedas` |

### CP-BE-CMP-023 — DEF-BE-078: tras la anonimización el profesional queda fuera de nearby, offline y sin su última ubicación guardada

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-023 |
| Título | DEF-BE-078: tras la anonimización el profesional queda fuera de nearby, offline y sin su última ubicación guardada |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-078: tras la anonimización el profesional queda fuera de nearby, offline y sin su última ubicación guardada |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `DEF-BE-078: tras la anonimización el profesional queda fuera de nearby, offline y sin su última ubicación guardada` |

### CP-BE-CMP-024 — las calificaciones de una cuenta eliminada muestran el nombre anonimizado y no el original

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-024 |
| Título | las calificaciones de una cuenta eliminada muestran el nombre anonimizado y no el original |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | M9 del plan maestro (openspec/ecosystem/e2e-master-plan.md §3); roadmap "Notas para W4"; DEF-BE-072 (USER_CONTENT_LIABILITY exigido por defecto: CERRADO 2026-12-21), DEF-BE-076..079. |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin. Usuarios, servicios y profesionales se crean por API. El job de anonimización (AccountDeletionAnonymizationJob) se ejecuta directo desde el contenedor de Nest. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | las calificaciones de una cuenta eliminada muestran el nombre anonimizado y no el original |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `las calificaciones de una cuenta eliminada muestran el nombre anonimizado y no el original` |

### CP-BE-CMP-031 — cliente: tras la baja no queda PII en Postgres, Mongo ni archivos en S3

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-031 |
| Título | cliente: tras la baja no queda PII en Postgres, Mongo ni archivos en S3 |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Baja de cuenta: anonimización completa" |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin; MinIO y Mongo del stack e2e |
| Pasos | Crear los datos por API, pedir la baja, vencer la ventana de gracia, correr el job y esperar la cola de borrado externo |
| Datos de prueba | Teléfono, documento, nombre y dirección aleatorios por corrida |
| Resultado esperado | cliente: tras la baja no queda PII en Postgres, Mongo ni archivos en S3 |
| Automatizado en | `test/e2e-real/baja-anonimizacion.e2e-real-spec.ts` — `cliente: se borran sus datos, direcciones, reseña, notificaciones, avatar y fotos` |

### CP-BE-CMP-032 — profesional: tras la baja se borran documentos, portafolio y documentos de comercio

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-032 |
| Título | profesional: tras la baja se borran documentos, portafolio y documentos de comercio |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Baja de cuenta: anonimización completa" |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin; MinIO y Mongo del stack e2e |
| Pasos | Crear los datos por API, pedir la baja, vencer la ventana de gracia, correr el job y esperar la cola de borrado externo |
| Datos de prueba | Teléfono, documento, nombre y dirección aleatorios por corrida |
| Resultado esperado | profesional: tras la baja se borran documentos, portafolio y documentos de comercio |
| Automatizado en | `test/e2e-real/baja-anonimizacion.e2e-real-spec.ts` — `profesional: se borran documentos, portafolio y documentos de comercio` |

### CP-BE-CMP-033 — la baja no borra un archivo de otra cuenta mencionado en los datos de la eliminada

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-033 |
| Título | la baja no borra un archivo de otra cuenta mencionado en los datos de la eliminada |
| Tipo / Nivel | e2e |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md, "Baja de cuenta: anonimización completa" |
| Precondiciones | pnpm e2e:up + e2e:seed; fixture admin; MinIO y Mongo del stack e2e |
| Pasos | Crear los datos por API, pedir la baja, vencer la ventana de gracia, correr el job y esperar la cola de borrado externo |
| Datos de prueba | Teléfono, documento, nombre y dirección aleatorios por corrida |
| Resultado esperado | la baja no borra un archivo de otra cuenta mencionado en los datos de la eliminada |
| Automatizado en | `test/e2e-real/baja-anonimizacion.e2e-real-spec.ts` — `no borra un archivo ajeno que la cuenta eliminada mencionaba` |

### CP-BE-CMP-034 — documento legal vigente sin sesión: país, caída a internacional y 404

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-034 |
| Título | documento legal vigente sin sesión: país, caída a internacional y 404 |
| Tipo / Nivel | unitaria |
| Prioridad | P2 |
| Trazabilidad | openspec/specs/data-and-media-consent.md (`GET /legal/documents/current`) |
| Precondiciones | Ninguna (mocks) |
| Pasos | Ejecutar `pnpm test` sobre el spec indicado |
| Datos de prueba | Versiones ficticias |
| Resultado esperado | prefiere la versión del país, cae a la internacional, devuelve solo campos públicos y 404 sin versión |
| Automatizado en | `src/api/legal-consents/services/legal-consents.service.spec.ts` — `findCurrentDocument`; `src/modules/legal-consents-db/services/legal-consents-db.service.spec.ts` — `findCurrentVersion` |

### CP-BE-CMP-035 — documento legal público: protección de cliente y validación del query

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-035 |
| Título | documento legal público: protección de cliente y validación del query |
| Tipo / Nivel | unitaria |
| Prioridad | P2 |
| Trazabilidad | openspec/specs/data-and-media-consent.md (`GET /legal/documents/current`) |
| Precondiciones | Ninguna (mocks) |
| Pasos | Ejecutar `pnpm test` sobre el spec indicado |
| Datos de prueba | Queries válidos e inválidos |
| Resultado esperado | exige cliente de aplicación (`tekoapp:auth.public` o `X-Client-Id`) y solo admite PRIVACY_POLICY y TERMS_OF_SERVICE |
| Automatizado en | `src/api/legal-consents/controllers/public-legal-documents.controller.spec.ts` — `PublicLegalDocumentsController` |

### CP-BE-CMP-036 — la lectura de una declaración de IA devuelve solo los campos públicos; la auditoría admin incluye quién declaró

| Campo | Contenido |
|---|---|
| ID | CP-BE-CMP-036 |
| Título | la lectura de una declaración de IA devuelve solo los campos públicos; la auditoría admin incluye quién declaró |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | Matriz S2, S2-API3 y H-12 (`declaredByUserId` en lectura pública) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`). Usuarios y datos se crean por API en cada corrida. |
| Pasos | 1. El dueño declara su descripción de servicio como asistida por IA.<br>2. Otro usuario lee la declaración.<br>3. Admin lista la auditoría. |
| Datos de prueba | Servicio creado por API |
| Resultado esperado | La declaración y la lectura traen solo referenceId, entityType, entityReferenceId, source, aiProvider, note y createdAt. La auditoría trae además `declaredByUserId`, sin `id` ni `createdBy`. |
| Automatizado en | `test/e2e-real/cumplimiento.e2e-real-spec.ts` — `la lectura de una declaración de IA devuelve solo los campos públicos; la auditoría admin incluye quién declaró` |
