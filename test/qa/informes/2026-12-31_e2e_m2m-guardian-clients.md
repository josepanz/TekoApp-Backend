# Informe de ejecución QA — E2E real (parcial) — feat/m2m-guardian-clients

| Campo | Valor |
|---|---|
| Fecha y hora | 2026-12-30 23:30 |
| Repo | TekoApp-Backend |
| Rama | `feat/m2m-guardian-clients` |
| Commit | árbol sin confirmar sobre `b2a137e` |
| Entorno | compose e2e (docker-compose.e2e.yml con guardian-standalone 1.13.0), Node v22.16.0 |
| Comando | `pnpm test:e2e:real` (completo) y `pnpm test:e2e:real -- client-auth email-rules` |
| Ejecutor | ejecución local automatizada |

## 1. Resumen

| Corrida | Suites con resultado | Con fallo | Observación |
|---|---|---|---|
| Completa | 12 de 30 | 1 (`auth-sessions`) | Terminó sin el resumen de Jest: el resto no tiene resultado |
| `client-auth` | 1 | 0 | 13 casos en verde |
| `email-rules` | 1 | 0 | 5 casos en verde |

## 2. Resultados

En verde en la corrida completa: `pagos-promos`, `locations-ws-bitacora`, `ratings-tips-disputas`, `pasarela`, `onboarding-profesional`, `auth-enumeration`, `cumplimiento`, `seguridad-w4`, `auth-mfa`, `presupuesto-contrato` y `solicitudes-reembolso`.

## 3. Defectos encontrados

Ninguno del producto. En `auth-sessions` falló «un refresh anterior sin sid se acepta una vez y migra a una sesión»: el test firmaba el token sin `iss` ni `aud`, que ahora se exigen. Se ajustó el test; no se volvió a correr.

## 4. Desvíos y observaciones

- Durante la corrida completa se ejecutaron también las unitarias en la misma máquina; la causa del corte no se determinó.
- Docker Desktop dejó de responder después (`docker version` sin respuesta): no se pudo repetir el e2e.
- Después de estas corridas cambiaron, sin volver a ejecutarse en e2e: el test de `auth-sessions` (un refresh sin `sid` ahora se rechaza), ajustes de tipos en `client-auth` y `email-rules`, el tipo `EmailRulesContext` movido a `types/`, la comprobación de `tid` y de `TRUSTED_CLIENT_IDS` (con el caso CP-BE-M2M-015), `admin-emisor` (sus tokens llevan `tid`) y el bootstrap de guardian (exporta tenant y clientes).
- El estado local `.e2e-state/` es anterior a esos cambios: antes de correr hace falta `pnpm e2e:down`.

## 5. Evidencia

Salida de consola local, no versionada.

## 6. Veredicto

SIN VEREDICTO: falta una corrida completa con `pnpm e2e:down` y `pnpm qa:e2e`.
