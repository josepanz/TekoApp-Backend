# CP-SEC — Seguridad W4 (Backend)

Hallazgos de seguridad verificados por el orquestador (S2-A01/A07): DEF-BE-067 (roles sin PermissionsGuard), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics sin guard) y DEF-BE-070 (lockout permanente, ABIERTO: decisión de José). Unitarios asociados: CP-BE-AUTH-040..043.

### CP-BE-SEC-001 — DEF-BE-067: un cliente común recibe 403 en TODOS los endpoints de roles y de asignación de permisos

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-001 |
| Título | DEF-BE-067: un cliente común recibe 403 en TODOS los endpoints de roles y de asignación de permisos |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (lockout permanente, ABIERTO: decisión de José). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-067: un cliente común recibe 403 en TODOS los endpoints de roles y de asignación de permisos |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `DEF-BE-067: un cliente común recibe 403 en TODOS los endpoints de roles y de asignación de permisos` |

### CP-BE-SEC-002 — DEF-BE-067: el admin conserva el acceso (2xx) y un cliente no puede asignarse un rol

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-002 |
| Título | DEF-BE-067: el admin conserva el acceso (2xx) y un cliente no puede asignarse un rol |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (lockout permanente, ABIERTO: decisión de José). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-067: el admin conserva el acceso (2xx) y un cliente no puede asignarse un rol |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `DEF-BE-067: el admin conserva el acceso (2xx) y un cliente no puede asignarse un rol` |

### CP-BE-SEC-003 — DEF-BE-068: un refresh token usado como Bearer se rechaza con 401 (no suplanta a nadie)

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-003 |
| Título | DEF-BE-068: un refresh token usado como Bearer se rechaza con 401 (no suplanta a nadie) |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (lockout permanente, ABIERTO: decisión de José). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-068: un refresh token usado como Bearer se rechaza con 401 (no suplanta a nadie) |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `DEF-BE-068: un refresh token usado como Bearer se rechaza con 401 (no suplanta a nadie)` |

### CP-BE-SEC-004 — DEF-BE-068: un token temporal (verificación/recuperación) firmado y vigente tampoco sirve de Bearer

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-004 |
| Título | DEF-BE-068: un token temporal (verificación/recuperación) firmado y vigente tampoco sirve de Bearer |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (lockout permanente, ABIERTO: decisión de José). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-068: un token temporal (verificación/recuperación) firmado y vigente tampoco sirve de Bearer |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `DEF-BE-068: un token temporal (verificación/recuperación) firmado y vigente tampoco sirve de Bearer` |

### CP-BE-SEC-005 — DEF-BE-069: /analytics/dashboard y /analytics/categories exigen sesión (401) y permiso (403 al cliente); el admin sí accede

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-005 |
| Título | DEF-BE-069: /analytics/dashboard y /analytics/categories exigen sesión (401) y permiso (403 al cliente); el admin sí accede |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (lockout permanente, ABIERTO: decisión de José). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-069: /analytics/dashboard y /analytics/categories exigen sesión (401) y permiso (403 al cliente); el admin sí accede |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `DEF-BE-069: /analytics/dashboard y /analytics/categories exigen sesión (401) y permiso (403 al cliente); el admin sí accede` |

### CP-BE-SEC-006 — DEF-BE-070 (ABIERTO, decisión de José): 4 intentos fallidos NO deben dejar la cuenta BLOQUEADA de forma permanente

| Campo | Contenido |
|---|---|
| ID | CP-BE-SEC-006 |
| Título | DEF-BE-070 (ABIERTO, decisión de José): 4 intentos fallidos NO deben dejar la cuenta BLOQUEADA de forma permanente |
| Tipo / Nivel | e2e |
| Prioridad | P0 |
| Trazabilidad | DEF-BE-067 (roles), DEF-BE-068 (refresh como Bearer), DEF-BE-069 (analytics), DEF-BE-070 (lockout permanente, ABIERTO: decisión de José). |
| Precondiciones | pnpm e2e:up + e2e:seed; fixtures admin y cliente_a. Usuarios nuevos por API. |
| Pasos | Reproducir las llamadas HTTP/WebSocket del test indicado en «Automatizado en» (cada `it` es un flujo completo con sus datos creados por API); el código del spec es el procedimiento de referencia. |
| Datos de prueba | Usuarios, servicios y pagos creados por API en cada corrida (`registerUser`, `createApprovedPro`, `completedService`); sin datos reales ni secretos. |
| Resultado esperado | DEF-BE-070 (ABIERTO, decisión de José): 4 intentos fallidos NO deben dejar la cuenta BLOQUEADA de forma permanente |
| Automatizado en | `test/e2e-real/seguridad-w4.e2e-real-spec.ts` — `DEF-BE-070 (ABIERTO, decisión de José): 4 intentos fallidos NO deben dejar la cuenta BLOQUEADA de forma permanente` |
