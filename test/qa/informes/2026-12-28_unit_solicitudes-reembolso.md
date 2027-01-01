# Informe QA — solicitudes de reembolso (unit)

- Fecha: 2026-12-28 · Repo: TekoApp-Backend · Rama: feat/solicitudes-reembolso · Base: aa71112
- Entorno: Windows 11, Node 22.16.0, sin servicios externos · Ejecutor: ejecución local automatizada
- Comando: `pnpm exec jest --forceExit --json --outputFile=<tmp>.json`
- Casos: `test/qa/casos/CP-RR.md`

## Resumen

Dos corridas completas, 181 suites y 2252 tests. Primera: 2252 pasaron. Segunda: 2248 pasaron y 4
fallaron en `src/common/i18n/i18n.helper.spec.ts` por el límite de 5000 ms de un hook; ese spec,
corrido solo, pasa. Lint sin warnings, Prettier y chequeo de tipos de build sin errores.

## Suites relacionadas con el cambio (desde el JSON de la segunda corrida)

| Spec | Casos | Estado |
|---|---|---|
181 2248 4 0
| `src/api/payments/services/payment-gateway-flow.service.spec.ts` | 13 | passed |
| `src/api/payments/dtos/request/payment-method-details.dto.spec.ts` | 17 | passed |
| `src/api/account-deletion/services/account-purge.service.spec.ts` | 9 | passed |
| `src/api/payments/controllers/payments.controller.spec.ts` | 16 | passed |
| `src/api/payments/services/payments.service.spec.ts` | 70 | passed |
| `src/api/refund-requests/services/refund-requests.service.spec.ts` | 20 | passed |
| `src/api/payments/controllers/admin-payments.controller.spec.ts` | 3 | passed |
| `src/api/refund-requests/controllers/admin-refund-requests.controller.spec.ts` | 6 | passed |
| `src/api/account-deletion/controllers/account-deletion.controller.spec.ts` | 2 | passed |
| `src/api/account-deletion/services/account-deletion.service.spec.ts` | 12 | passed |
| `src/modules/payments-db/services/payment-db.service.spec.ts` | 46 | passed |
| `src/api/account-deletion/jobs/account-deletion-anonymization.job.spec.ts` | 4 | passed |
| `src/modules/payments-db/services/fee-calculator.service.spec.ts` | 9 | passed |
| `src/modules/account-deletion-db/services/account-deletion-db.service.spec.ts` | 21 | passed |
| `src/modules/refund-requests-db/services/refund-requests-db.service.spec.ts` | 10 | passed |
| `src/api/payments/helpers/professional-net-amount.helper.spec.ts` | 7 | passed |
| `src/api/payments/helpers/payments-response.helper.spec.ts` | 3 | passed |
| `src/modules/payments-db/helpers/refund-plan.helper.spec.ts` | 7 | passed |
| `src/api/refund-requests/controllers/refund-requests.controller.spec.ts` | 3 | passed |

## Defectos

Ninguno del cambio.

## Desvíos y observaciones

- Flaky: timeout del hook de `i18n.helper.spec.ts` con la máquina cargada (spec no modificado).
- e2e real `test/e2e-real/solicitudes-reembolso.e2e-real-spec.ts`: escrito y compila, **no
  ejecutado** (sin stack local en esta corrida); no hay logs de servicios.
- La migración `20261228120000_add_refund_requests` no se aplicó a ninguna base.
- `pnpm exec tsc --noEmit -p tsconfig.json` informa errores en specs y en `docs/` que no tocan los
  archivos del cambio.

## Veredicto

APROBADO CON OBSERVACIONES: falta correr e2e real con la migración aplicada.
