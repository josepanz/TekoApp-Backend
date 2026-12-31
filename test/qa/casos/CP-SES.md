# CP-SES — Sesiones de usuario y rotación del refresh token (Backend)

Especificación según `openspec/ecosystem/qa-doc-standard.md` §2. Trazabilidad general: AUTH-1.

## Unitarios

| ID | Qué verifica | Prioridad | Automatizado en |
|---|---|---|---|
| CP-BE-SES-001..003 | El login abre la sesión guardando solo el hash del `jti`; vida larga o corta; fail-closed | P0 | `src/modules/auth/services/auth-token.service.spec.ts` |
| CP-BE-SES-004..007 | Rotación, gracia, reuso y sesión inválida | P0 | ídem |
| CP-BE-SES-008..009 | Estados de usuario iguales a los del login | P0 | ídem y `auth.service.spec.ts` |
| CP-BE-SES-010..011 | Tokens previos sin `sid`: migración única; rechazo si cambió la contraseña | P0 | ídem |
| CP-BE-SES-012 | Logout revoca sesión y denylist, fail-closed | P0 | ídem |
| CP-BE-SES-013 | Persistencia: rotación condicional y revocación idempotente | P0 | `src/modules/user-sessions-db/services/user-sessions-db.service.spec.ts` |
| CP-BE-SES-014 | Cambiar o resetear la contraseña revoca las sesiones en la misma transacción | P0 | `src/modules/auth/repositories/credentials.repository.spec.ts` |
| CP-BE-SES-030..033 | Listado sin datos internos y sesión actual; cierre de una (404 único); cierre de las demás y 409 sin `sid` | P0 | `src/api/auth/services/auth-sessions-api.service.spec.ts` |
| CP-BE-SES-039 | Las rutas de sesiones exigen la sesión del token vigente y propia; 401 como token expirado; sin `sid` pasa | P0 | `src/modules/auth/guards/active-session.guard.spec.ts` |
| CP-BE-SES-034 | Rutas `/auth/sessions` con `JwtAuthGuard` y acotadas al usuario del token | P0 | `src/api/auth/controllers/auth-sessions-api.controller.spec.ts` |
| CP-BE-SES-035 | El access token lleva el `sid` al iniciar sesión y al renovar | P0 | `src/modules/auth/services/auth-token.service.spec.ts` |
| CP-BE-SES-036 | Una sesión `USER_REVOKED` no se puede renovar | P0 | ídem |
| CP-BE-SES-037 | `JwtStrategy` expone el `sid` y acepta tokens sin él | P0 | `src/modules/auth/strategies/jwt.strategy.spec.ts` |
| CP-BE-SES-038 | Consultas acotadas por usuario y vigencia; cierre de las demás en una sola sentencia | P0 | `src/modules/user-sessions-db/services/user-sessions-db.service.spec.ts` |

Los access token son stateless: cerrar una sesión impide renovarla, pero el access token ya emitido sigue
valiendo hasta vencer (15 min), salvo en `/auth/sessions`, que exige la sesión vigente.

## E2E real

Precondiciones: `pnpm e2e:up` + `pnpm e2e:seed`; usuario nuevo por caso; cliente público (`X-Client-Id`).

### CP-BE-SES-020 — Refresh rota la cookie

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-020 |
| Título | Refresh rota la cookie |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. Login. 2. `POST /auth/refresh-token`. 3. Repetir con la cookie nueva. |
| Datos de prueba | usuario registrado en el caso |
| Resultado esperado | Cookie `refreshToken` nueva, mismo `sid`, sin extender el vencimiento; la base guarda solo hashes. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `login crea la sesión y el refresh rota la cookie sin extender la sesión` |

### CP-BE-SES-021 — Reuso fuera de la gracia revoca la sesión

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-021 |
| Título | Reuso fuera de la gracia revoca la sesión |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. Login y refresh. 2. Atrasar `rotated_at`. 3. Refresh con la cookie vieja y luego con la nueva. |
| Datos de prueba | usuario registrado en el caso |
| Resultado esperado | 401 en ambos; `revoked_reason=REUSE_DETECTED`. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `reusar el refresh rotado fuera de la gracia da 401 y revoca la sesión` |

### CP-BE-SES-022 — Dos refresh paralelos

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-022 |
| Título | Dos refresh paralelos |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. Login. 2. Dos refresh simultáneos con la misma cookie. |
| Datos de prueba | usuario registrado en el caso |
| Resultado esperado | Ambos devuelven access token; una sola cookie nueva; sesión vigente. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `dos refresh en paralelo responden bien y solo uno rota` |

### CP-BE-SES-023 — Cambio de contraseña revoca todo

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-023 |
| Título | Cambio de contraseña revoca todo |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. Dos logins. 2. `PUT /auth/change-password`. 3. Refresh con ambas cookies. 4. Login con la nueva. |
| Datos de prueba | usuario registrado en el caso |
| Resultado esperado | 401 en las previas (`PASSWORD_CHANGED`); la nueva sesión funciona. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `cambiar la contraseña revoca todas las sesiones del usuario` |

### CP-BE-SES-024 — Logout revoca la sesión

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-024 |
| Título | Logout revoca la sesión |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. Login. 2. Logout. 3. Refresh. |
| Datos de prueba | usuario registrado en el caso |
| Resultado esperado | 204 y luego 401; `revoked_reason=LOGOUT`. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `logout revoca la sesión con motivo LOGOUT` |

### CP-BE-SES-025 — Refresh anterior sin `sid`

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-025 |
| Título | Refresh anterior sin `sid` |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. Firmar un refresh sin `sid`. 2. Usarlo. 3. Atrasar `rotated_at` y reusarlo. |
| Datos de prueba | usuario registrado en el caso |
| Resultado esperado | Primero migra y rota; el reuso da 401 y revoca. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `un refresh anterior sin sid se acepta una vez y migra a una sesión` |

### CP-BE-SES-026 — Sesión revocada no emite tokens

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-026 |
| Título | Sesión revocada no emite tokens |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. Login. 2. Revocar la fila. 3. Refresh. |
| Datos de prueba | usuario registrado en el caso |
| Resultado esperado | 401. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `una sesión revocada en la base no vuelve a emitir tokens` |

### CP-BE-SES-040 — Lista las sesiones propias y marca la actual

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-040 |
| Título | Lista las sesiones propias y marca la actual |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. Dos logins de un usuario y uno de otro. 2. `GET /auth/sessions`. 3. Renovar el primero y listar con el token nuevo. |
| Datos de prueba | usuarios registrados en el caso |
| Resultado esperado | Solo las 2 propias, por último uso; `current` en la del token; sin familia ni hashes. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `lista las sesiones propias, marca la actual y no expone la familia ni hashes` |

### CP-BE-SES-041 — Cierra una sesión propia

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-041 |
| Título | Cierra una sesión propia |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. Dos logins. 2. `DELETE /auth/sessions/:id` de la segunda. 3. Listar y renovar la segunda. |
| Datos de prueba | usuarios registrados en el caso |
| Resultado esperado | 204; `revoked_reason=USER_REVOKED`; refresh 401. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `cierra una sesión propia: 204, sale de la lista y no se puede renovar` |

### CP-BE-SES-042 — No revela sesiones ajenas o inexistentes

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-042 |
| Título | No revela sesiones ajenas o inexistentes |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. `DELETE` con un id inexistente, uno mal formado, uno ajeno, uno ya cerrado y uno vencido. |
| Datos de prueba | usuarios registrados en el caso |
| Resultado esperado | 404 con el mismo mensaje en todos; la sesión ajena sigue vigente. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `responde el mismo 404 para inexistente, ajena, ya cerrada o vencida` |

### CP-BE-SES-043 — Cierra las demás sesiones

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-043 |
| Título | Cierra las demás sesiones |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. Tres logins y uno de otro usuario. 2. `POST /auth/sessions/revoke-others`. 3. Renovar todas. |
| Datos de prueba | usuarios registrados en el caso |
| Resultado esperado | 200 `{ revoked: 2 }`; la actual y la ajena renuevan; las otras 401. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `revoke-others cierra las demás y conserva la actual` |

### CP-BE-SES-044 — Access token sin `sid`

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-044 |
| Título | Access token sin `sid` |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. Firmar un access token sin `sid`. 2. Usarlo en `/auth/me`, en el listado y en `revoke-others`. |
| Datos de prueba | usuarios registrados en el caso |
| Resultado esperado | Autentica; `current=false` en todas; 409 `CURRENT_SESSION_UNKNOWN` sin cerrar nada; sin token 401. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `un access token sin sid sigue funcionando y revoke-others responde 409` |

### CP-BE-SES-045 — Un dispositivo cerrado no administra sesiones

| Campo | Contenido |
|---|---|
| ID | CP-BE-SES-045 |
| Título | Un dispositivo cerrado no administra sesiones |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | AUTH-1 |
| Precondiciones | Stack e2e arriba y sembrado |
| Pasos | 1. Dos logins. 2. `revoke-others` desde el primero. 3. Con el access token del segundo: listar, `revoke-others` y `DELETE` de la sesión del primero. 4. `GET /auth/me`. |
| Datos de prueba | usuarios registrados en el caso |
| Resultado esperado | 401 `TOKEN_EXPIRED` en las tres; la sesión del primero sigue vigente; `/auth/me` responde 200. |
| Automatizado en | `test/e2e-real/auth-sessions.e2e-real-spec.ts` — `el access token de un dispositivo cerrado ya no puede administrar sesiones` |
