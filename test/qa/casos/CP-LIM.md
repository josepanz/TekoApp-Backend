# Límites de peticiones por usuario y de búsquedas/listados

Respuesta común al superar un cupo: 429 con `Retry-After`. Por defecto, búsquedas 30 y listados 60 por
minuto (`SEARCH_RATE_LIMIT_MAX`, `LISTING_RATE_LIMIT_MAX`); alta de servicio 10 y aceptación o
respuesta a solicitudes 30 por hora (`SERVICE_CREATE_RATE_LIMIT_*`, `SERVICE_ACCEPT_RATE_LIMIT_*`).

| ID | Qué verifica | Tipo | Prioridad | Automatizado en |
|---|---|---|---|---|
| CP-BE-RL-001 | Al superar el cupo por usuario responde 429 con `Retry-After`, `error.retryAfter` y mensaje traducido | unitaria | P0 | `src/common/guards/user-rate-limit.guard.spec.ts` |
| CP-BE-RL-002 | El cupo se cuenta por usuario, no por IP | unitaria | P0 | `src/common/guards/user-rate-limit.guard.spec.ts` |
| CP-BE-RL-003 | Una ruta sin límite declarado no se limita | unitaria | P1 | `src/common/guards/user-rate-limit.guard.spec.ts` |
| CP-BE-RL-004 | Cada ruta limitada pasa por su limitador (incluida `payments/:id/checkout-session` en `payment`); las rutas admin y de detalle propio no consumen cupo de búsqueda | unitaria | P0 | `src/app.module.spec.ts` |
