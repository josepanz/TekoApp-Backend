# Informe de ejecución QA — Pruebas unitarias — test/e2e-w3-presupuesto-contrato-pagos

| Campo | Valor |
|---|---|
| Fecha y hora | 2026-12-10 18:27 |
| Repo | TekoApp-Backend |
| Rama | `test/e2e-w3-presupuesto-contrato-pagos` |
| Commit | `5a9aaf1` |
| Entorno | local, Jest con mocks (sin infraestructura), Node v22.16.0 |
| Comando | `pnpm qa:unit` |
| Ejecutor | agente Claude Code (modelo claude-sonnet-5-5) |

## 1. Resumen

| Suites | Casos | Pasaron | Fallaron | Omitidos | Duración |
|---|---|---|---|---|---|
| 155 (0 con fallo) | 1838 | 1838 | 0 | 0 | 57.4 s |

### Cobertura

| Métrica | Cobertura | Cubiertos/Total | Umbral (jest.config.ts) | Estado |
|---|---|---|---|---|
| statements | 81.69% | 6520/7981 | 80% | cumple |
| branches | 67.39% | 3746/5558 | 70% | INCUMPLE |
| functions | 75.01% | 1402/1869 | 80% | INCUMPLE |
| lines | 81.63% | 5927/7260 | 80% | cumple |

## 2. Resultados por suite (agrupadas por dominio)

### Totales por dominio

| Dominio | Suites | Pasaron | Fallaron | Omitidos |
|---|---|---|---|---|
| `scripts` | 1 | 19 | 0 | 0 |
| `src/api/account-deletion` | 3 | 13 | 0 | 0 |
| `src/api/ai-disclosures` | 1 | 11 | 0 | 0 |
| `src/api/analytics` | 2 | 13 | 0 | 0 |
| `src/api/audit-log` | 2 | 4 | 0 | 0 |
| `src/api/auth` | 4 | 73 | 0 | 0 |
| `src/api/budgets` | 1 | 15 | 0 | 0 |
| `src/api/categories` | 2 | 57 | 0 | 0 |
| `src/api/contracts` | 2 | 29 | 0 | 0 |
| `src/api/countries` | 2 | 6 | 0 | 0 |
| `src/api/currencies` | 2 | 6 | 0 | 0 |
| `src/api/languages` | 2 | 6 | 0 | 0 |
| `src/api/legal-consents` | 2 | 13 | 0 | 0 |
| `src/api/locations` | 4 | 48 | 0 | 0 |
| `src/api/material-catalog` | 1 | 4 | 0 | 0 |
| `src/api/notification-preferences` | 2 | 10 | 0 | 0 |
| `src/api/notifications` | 4 | 49 | 0 | 0 |
| `src/api/onboarding` | 2 | 8 | 0 | 0 |
| `src/api/payment-disputes` | 4 | 28 | 0 | 0 |
| `src/api/payments` | 7 | 129 | 0 | 0 |
| `src/api/professional-document-types` | 1 | 6 | 0 | 0 |
| `src/api/professional-documents` | 3 | 29 | 0 | 0 |
| `src/api/professional-portfolio` | 2 | 27 | 0 | 0 |
| `src/api/professionals` | 6 | 110 | 0 | 0 |
| `src/api/promotions` | 2 | 39 | 0 | 0 |
| `src/api/ratings` | 3 | 66 | 0 | 0 |
| `src/api/roles-permission` | 3 | 34 | 0 | 0 |
| `src/api/service-progress` | 1 | 19 | 0 | 0 |
| `src/api/service-types` | 1 | 1 | 0 | 0 |
| `src/api/services` | 3 | 86 | 0 | 0 |
| `src/api/tax` | 2 | 6 | 0 | 0 |
| `src/api/tips` | 3 | 19 | 0 | 0 |
| `src/api/uploads` | 3 | 46 | 0 | 0 |
| `src/api/users` | 2 | 23 | 0 | 0 |
| `src/app.module.spec.ts` | 1 | 6 | 0 | 0 |
| `src/common` | 4 | 32 | 0 | 0 |
| `src/core` | 5 | 39 | 0 | 0 |
| `src/modules/account-deletion-db` | 1 | 7 | 0 | 0 |
| `src/modules/ai-disclosures-db` | 1 | 3 | 0 | 0 |
| `src/modules/analytics-db` | 1 | 15 | 0 | 0 |
| `src/modules/audit-log-db` | 1 | 4 | 0 | 0 |
| `src/modules/auth` | 12 | 127 | 0 | 0 |
| `src/modules/budgets-db` | 1 | 8 | 0 | 0 |
| `src/modules/categories-db` | 1 | 13 | 0 | 0 |
| `src/modules/contracts-db` | 1 | 9 | 0 | 0 |
| `src/modules/countries-db` | 1 | 3 | 0 | 0 |
| `src/modules/currencies-db` | 1 | 3 | 0 | 0 |
| `src/modules/email` | 1 | 23 | 0 | 0 |
| `src/modules/health` | 1 | 6 | 0 | 0 |
| `src/modules/languages-db` | 1 | 3 | 0 | 0 |
| `src/modules/legal-consents-db` | 1 | 8 | 0 | 0 |
| `src/modules/material-catalog-db` | 1 | 5 | 0 | 0 |
| `src/modules/notification-preferences-db` | 1 | 4 | 0 | 0 |
| `src/modules/notifications-db` | 1 | 12 | 0 | 0 |
| `src/modules/observability` | 1 | 10 | 0 | 0 |
| `src/modules/onboarding` | 1 | 5 | 0 | 0 |
| `src/modules/payment-disputes-db` | 1 | 12 | 0 | 0 |
| `src/modules/payment-gateway` | 1 | 9 | 0 | 0 |
| `src/modules/payments-db` | 3 | 62 | 0 | 0 |
| `src/modules/professional-document-types-db` | 1 | 4 | 0 | 0 |
| `src/modules/professional-documents-db` | 2 | 11 | 0 | 0 |
| `src/modules/professional-portfolio-db` | 1 | 10 | 0 | 0 |
| `src/modules/professional-position-db` | 1 | 18 | 0 | 0 |
| `src/modules/professionals-db` | 1 | 36 | 0 | 0 |
| `src/modules/promotions-db` | 1 | 18 | 0 | 0 |
| `src/modules/push-notifications-db` | 2 | 10 | 0 | 0 |
| `src/modules/push-provider` | 2 | 13 | 0 | 0 |
| `src/modules/ratings-db` | 1 | 22 | 0 | 0 |
| `src/modules/report` | 1 | 10 | 0 | 0 |
| `src/modules/roles-permission-db` | 5 | 104 | 0 | 0 |
| `src/modules/service-progress-db` | 1 | 7 | 0 | 0 |
| `src/modules/services-db` | 1 | 30 | 0 | 0 |
| `src/modules/storage` | 1 | 4 | 0 | 0 |
| `src/modules/tax-db` | 1 | 2 | 0 | 0 |
| `src/modules/tips-db` | 1 | 5 | 0 | 0 |
| `src/modules/users-db` | 2 | 54 | 0 | 0 |

### Detalle por suite

#### `scripts`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `scripts/qa/logs.spec.ts` | 19 | 19 | 0 | 0 | OK |

#### `src/api/account-deletion`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/account-deletion/controllers/account-deletion.controller.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/account-deletion/jobs/account-deletion-anonymization.job.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/account-deletion/services/account-deletion.service.spec.ts` | 8 | 8 | 0 | 0 | OK |

#### `src/api/ai-disclosures`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/ai-disclosures/services/ai-disclosures.service.spec.ts` | 11 | 11 | 0 | 0 | OK |

#### `src/api/analytics`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/analytics/controllers/analytics.controller.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/api/analytics/services/analytics.service.spec.ts` | 9 | 9 | 0 | 0 | OK |

#### `src/api/audit-log`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/audit-log/controllers/admin-audit-log.controller.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/audit-log/services/audit-log.service.spec.ts` | 2 | 2 | 0 | 0 | OK |

#### `src/api/auth`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/auth/controllers/auth-api.controller.spec.ts` | 29 | 29 | 0 | 0 | OK |
| `src/api/auth/services/auth-api.service.spec.ts` | 29 | 29 | 0 | 0 | OK |
| `src/api/auth/services/auth-cookie.service.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/api/auth/services/auth-migration.service.spec.ts` | 8 | 8 | 0 | 0 | OK |

#### `src/api/budgets`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/budgets/services/budgets.service.spec.ts` | 15 | 15 | 0 | 0 | OK |

#### `src/api/categories`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/categories/controllers/categories.controller.spec.ts` | 29 | 29 | 0 | 0 | OK |
| `src/api/categories/services/categories.service.spec.ts` | 28 | 28 | 0 | 0 | OK |

#### `src/api/contracts`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/contracts/helpers/contracts-pdf.helper.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/api/contracts/services/contracts.service.spec.ts` | 24 | 24 | 0 | 0 | OK |

#### `src/api/countries`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/countries/controllers/countries.controller.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/countries/services/countries.service.spec.ts` | 3 | 3 | 0 | 0 | OK |

#### `src/api/currencies`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/currencies/controllers/currencies.controller.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/currencies/services/currencies.service.spec.ts` | 3 | 3 | 0 | 0 | OK |

#### `src/api/languages`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/languages/controllers/languages.controller.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/languages/services/languages.service.spec.ts` | 3 | 3 | 0 | 0 | OK |

#### `src/api/legal-consents`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/legal-consents/guards/requires-active-consent.guard.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/legal-consents/services/legal-consents.service.spec.ts` | 10 | 10 | 0 | 0 | OK |

#### `src/api/locations`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/locations/controllers/locations.controller.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/api/locations/gateway/locations.gateway.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/api/locations/helpers/location-obfuscation.helper.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/api/locations/services/locations.service.spec.ts` | 24 | 24 | 0 | 0 | OK |

#### `src/api/material-catalog`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/material-catalog/services/material-catalog.service.spec.ts` | 4 | 4 | 0 | 0 | OK |

#### `src/api/notification-preferences`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/notification-preferences/controllers/notification-preferences.controller.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/notification-preferences/services/notification-preferences.service.spec.ts` | 8 | 8 | 0 | 0 | OK |

#### `src/api/notifications`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/notifications/controllers/notifications.controller.spec.ts` | 17 | 17 | 0 | 0 | OK |
| `src/api/notifications/processors/notifications.processor.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/api/notifications/services/notifications-sse.service.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/notifications/services/notifications.service.spec.ts` | 20 | 20 | 0 | 0 | OK |

#### `src/api/onboarding`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/onboarding/controllers/onboarding.controller.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/onboarding/services/onboarding-api.service.spec.ts` | 5 | 5 | 0 | 0 | OK |

#### `src/api/payment-disputes`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/payment-disputes/controllers/admin-disputes.controller.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/api/payment-disputes/controllers/payment-disputes.controller.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/payment-disputes/dtos/request/dispute-reference.param.dto.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/payment-disputes/services/payment-disputes.service.spec.ts` | 17 | 17 | 0 | 0 | OK |

#### `src/api/payments`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/payments/controllers/admin-payments.controller.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/payments/controllers/payments.controller.spec.ts` | 16 | 16 | 0 | 0 | OK |
| `src/api/payments/dtos/request/payment-method-details.dto.spec.ts` | 17 | 17 | 0 | 0 | OK |
| `src/api/payments/helpers/payments-response.helper.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/payments/helpers/professional-net-amount.helper.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/api/payments/services/payment-gateway-flow.service.spec.ts` | 13 | 13 | 0 | 0 | OK |
| `src/api/payments/services/payments.service.spec.ts` | 70 | 70 | 0 | 0 | OK |

#### `src/api/professional-document-types`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/professional-document-types/services/professional-document-types.service.spec.ts` | 6 | 6 | 0 | 0 | OK |

#### `src/api/professional-documents`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/professional-documents/controllers/admin-professional-documents.controller.spec.ts` | 12 | 12 | 0 | 0 | OK |
| `src/api/professional-documents/jobs/professional-documents-expiration.job.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/professional-documents/services/professional-documents.service.spec.ts` | 14 | 14 | 0 | 0 | OK |

#### `src/api/professional-portfolio`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/professional-portfolio/controllers/admin-professional-portfolio.controller.spec.ts` | 8 | 8 | 0 | 0 | OK |
| `src/api/professional-portfolio/services/professional-portfolio.service.spec.ts` | 19 | 19 | 0 | 0 | OK |

#### `src/api/professionals`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/professionals/controllers/admin-professionals-export.controller.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/professionals/controllers/professionals.controller.spec.ts` | 26 | 26 | 0 | 0 | OK |
| `src/api/professionals/dtos/request/reactivate-professional.request.dto.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/api/professionals/dtos/request/verify-professional.request.dto.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/api/professionals/helpers/professional-status-history.helper.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/api/professionals/services/professionals.service.spec.ts` | 57 | 57 | 0 | 0 | OK |

#### `src/api/promotions`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/promotions/controllers/promotions.controller.spec.ts` | 16 | 16 | 0 | 0 | OK |
| `src/api/promotions/services/promotions.service.spec.ts` | 23 | 23 | 0 | 0 | OK |

#### `src/api/ratings`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/ratings/controllers/ratings.controller.spec.ts` | 21 | 21 | 0 | 0 | OK |
| `src/api/ratings/helpers/ratings-response.helper.spec.ts` | 8 | 8 | 0 | 0 | OK |
| `src/api/ratings/services/ratings.service.spec.ts` | 37 | 37 | 0 | 0 | OK |

#### `src/api/roles-permission`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/roles-permission/controllers/roles-api.controller.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/api/roles-permission/controllers/users-roles-api.controller.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/api/roles-permission/services/roles-permission-api.service.spec.ts` | 21 | 21 | 0 | 0 | OK |

#### `src/api/service-progress`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/service-progress/services/service-progress.service.spec.ts` | 19 | 19 | 0 | 0 | OK |

#### `src/api/service-types`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/service-types/services/service-types.service.spec.ts` | 1 | 1 | 0 | 0 | OK |

#### `src/api/services`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/services/controllers/services.controller.spec.ts` | 18 | 18 | 0 | 0 | OK |
| `src/api/services/helpers/services-response.helper.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/api/services/services/services.service.spec.ts` | 63 | 63 | 0 | 0 | OK |

#### `src/api/tax`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/tax/controllers/tax-config.controller.spec.ts` | 1 | 1 | 0 | 0 | OK |
| `src/api/tax/services/tax.service.spec.ts` | 5 | 5 | 0 | 0 | OK |

#### `src/api/tips`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/tips/controllers/payment-tip.controller.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/tips/controllers/tip-config.controller.spec.ts` | 1 | 1 | 0 | 0 | OK |
| `src/api/tips/services/tips.service.spec.ts` | 16 | 16 | 0 | 0 | OK |

#### `src/api/uploads`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/uploads/controllers/uploads.controller.spec.ts` | 14 | 14 | 0 | 0 | OK |
| `src/api/uploads/services/uploads-access.service.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/api/uploads/services/uploads.service.spec.ts` | 22 | 22 | 0 | 0 | OK |

#### `src/api/users`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/users/controllers/users.controller.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/api/users/services/users-api.service.spec.ts` | 13 | 13 | 0 | 0 | OK |

#### `src/app.module.spec.ts`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/app.module.spec.ts` | 6 | 6 | 0 | 0 | OK |

#### `src/common`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/common/dtos/pagination.dto.spec.ts` | 9 | 9 | 0 | 0 | OK |
| `src/common/filters/http-exception.filter.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/common/filters/validation-exception.filter.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/common/i18n/i18n.helper.spec.ts` | 15 | 15 | 0 | 0 | OK |

#### `src/core`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/core/config/rate-limit.config.spec.ts` | 15 | 15 | 0 | 0 | OK |
| `src/core/config/validation.config.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/core/filters/http-exception.filter.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/core/interceptors/observability.interceptor.spec.ts` | 15 | 15 | 0 | 0 | OK |
| `src/core/interceptors/transform.interceptor.spec.ts` | 2 | 2 | 0 | 0 | OK |

#### `src/modules/account-deletion-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/account-deletion-db/services/account-deletion-db.service.spec.ts` | 7 | 7 | 0 | 0 | OK |

#### `src/modules/ai-disclosures-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/ai-disclosures-db/services/ai-disclosures-db.service.spec.ts` | 3 | 3 | 0 | 0 | OK |

#### `src/modules/analytics-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/analytics-db/services/analytics-db.service.spec.ts` | 15 | 15 | 0 | 0 | OK |

#### `src/modules/audit-log-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/audit-log-db/services/audit-log-db.service.spec.ts` | 4 | 4 | 0 | 0 | OK |

#### `src/modules/auth`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/auth/guards/basic-auth.guard.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/modules/auth/guards/optional-jwt-auth.guard.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/modules/auth/guards/permissions.guard.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/modules/auth/helpers/password-expiration.helper.spec.ts` | 8 | 8 | 0 | 0 | OK |
| `src/modules/auth/helpers/password-policy.helper.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/modules/auth/repositories/credentials.repository.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/modules/auth/services/auth-password.service.spec.ts` | 27 | 27 | 0 | 0 | OK |
| `src/modules/auth/services/auth-token.service.spec.ts` | 16 | 16 | 0 | 0 | OK |
| `src/modules/auth/services/auth.service.spec.ts` | 32 | 32 | 0 | 0 | OK |
| `src/modules/auth/services/nonce.service.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/modules/auth/services/token-revocation.service.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/modules/auth/strategies/jwt-refresh.strategy.spec.ts` | 4 | 4 | 0 | 0 | OK |

#### `src/modules/budgets-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/budgets-db/services/budgets-db.service.spec.ts` | 8 | 8 | 0 | 0 | OK |

#### `src/modules/categories-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/categories-db/services/categories-db.service.spec.ts` | 13 | 13 | 0 | 0 | OK |

#### `src/modules/contracts-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/contracts-db/services/contracts-db.service.spec.ts` | 9 | 9 | 0 | 0 | OK |

#### `src/modules/countries-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/countries-db/services/countries-db.service.spec.ts` | 3 | 3 | 0 | 0 | OK |

#### `src/modules/currencies-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/currencies-db/services/currencies-db.service.spec.ts` | 3 | 3 | 0 | 0 | OK |

#### `src/modules/email`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/email/services/email.service.spec.ts` | 23 | 23 | 0 | 0 | OK |

#### `src/modules/health`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/health/health.controller.spec.ts` | 6 | 6 | 0 | 0 | OK |

#### `src/modules/languages-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/languages-db/services/languages-db.service.spec.ts` | 3 | 3 | 0 | 0 | OK |

#### `src/modules/legal-consents-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/legal-consents-db/services/legal-consents-db.service.spec.ts` | 8 | 8 | 0 | 0 | OK |

#### `src/modules/material-catalog-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/material-catalog-db/services/material-catalog-db.service.spec.ts` | 5 | 5 | 0 | 0 | OK |

#### `src/modules/notification-preferences-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/notification-preferences-db/services/notification-preferences-db.service.spec.ts` | 4 | 4 | 0 | 0 | OK |

#### `src/modules/notifications-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/notifications-db/services/notifications-db.service.spec.ts` | 12 | 12 | 0 | 0 | OK |

#### `src/modules/observability`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/observability/services/sentry-reporter.service.spec.ts` | 10 | 10 | 0 | 0 | OK |

#### `src/modules/onboarding`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/onboarding/services/onboarding.service.spec.ts` | 5 | 5 | 0 | 0 | OK |

#### `src/modules/payment-disputes-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/payment-disputes-db/services/payment-disputes-db.service.spec.ts` | 12 | 12 | 0 | 0 | OK |

#### `src/modules/payment-gateway`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/payment-gateway/providers/dinelco.provider.spec.ts` | 9 | 9 | 0 | 0 | OK |

#### `src/modules/payments-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/payments-db/helpers/refund-plan.helper.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/modules/payments-db/services/fee-calculator.service.spec.ts` | 9 | 9 | 0 | 0 | OK |
| `src/modules/payments-db/services/payment-db.service.spec.ts` | 46 | 46 | 0 | 0 | OK |

#### `src/modules/professional-document-types-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/professional-document-types-db/services/professional-document-types-db.service.spec.ts` | 4 | 4 | 0 | 0 | OK |

#### `src/modules/professional-documents-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/professional-documents-db/helpers/professional-verification.helper.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/modules/professional-documents-db/services/professional-documents-db.service.spec.ts` | 7 | 7 | 0 | 0 | OK |

#### `src/modules/professional-portfolio-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/professional-portfolio-db/services/professional-portfolio-db.service.spec.ts` | 10 | 10 | 0 | 0 | OK |

#### `src/modules/professional-position-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/professional-position-db/services/professional-position-db.service.spec.ts` | 18 | 18 | 0 | 0 | OK |

#### `src/modules/professionals-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/professionals-db/services/professionals-db.service.spec.ts` | 36 | 36 | 0 | 0 | OK |

#### `src/modules/promotions-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/promotions-db/services/promotions-db.service.spec.ts` | 18 | 18 | 0 | 0 | OK |

#### `src/modules/push-notifications-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/push-notifications-db/services/fcm-tokens-db.service.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/modules/push-notifications-db/services/push-subscriptions-db.service.spec.ts` | 5 | 5 | 0 | 0 | OK |

#### `src/modules/push-provider`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/push-provider/services/fcm-provider.service.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/modules/push-provider/services/web-push-provider.service.spec.ts` | 7 | 7 | 0 | 0 | OK |

#### `src/modules/ratings-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/ratings-db/services/ratings-db.service.spec.ts` | 22 | 22 | 0 | 0 | OK |

#### `src/modules/report`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/report/services/report.service.spec.ts` | 10 | 10 | 0 | 0 | OK |

#### `src/modules/roles-permission-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/roles-permission-db/services/permissions-db.service.spec.ts` | 27 | 27 | 0 | 0 | OK |
| `src/modules/roles-permission-db/services/role-permissions-db.service.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/modules/roles-permission-db/services/roles-db.service.spec.ts` | 30 | 30 | 0 | 0 | OK |
| `src/modules/roles-permission-db/services/user-permissions-db.service.spec.ts` | 18 | 18 | 0 | 0 | OK |
| `src/modules/roles-permission-db/services/user-roles-db.service.spec.ts` | 22 | 22 | 0 | 0 | OK |

#### `src/modules/service-progress-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/service-progress-db/services/service-progress-db.service.spec.ts` | 7 | 7 | 0 | 0 | OK |

#### `src/modules/services-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/services-db/services/services-db.service.spec.ts` | 30 | 30 | 0 | 0 | OK |

#### `src/modules/storage`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/storage/specs/storage.service.spec.ts` | 4 | 4 | 0 | 0 | OK |

#### `src/modules/tax-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/tax-db/services/tax-db.service.spec.ts` | 2 | 2 | 0 | 0 | OK |

#### `src/modules/tips-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/tips-db/services/tips-db.service.spec.ts` | 5 | 5 | 0 | 0 | OK |

#### `src/modules/users-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/users-db/services/user-roles-db.service.spec.ts` | 8 | 8 | 0 | 0 | OK |
| `src/modules/users-db/services/users-db.service.spec.ts` | 46 | 46 | 0 | 0 | OK |

### Casos fallidos u omitidos

Ninguno.

## 3. Defectos encontrados

Ninguno nuevo. Trazabilidad DEF-BE-032..060:

| DEF | Sev. | Tema | Estado | Caso(s) |
|---|---|---|---|---|
| 032 | alto | elegir opción de oferta RECHAZADA aceptaba el servicio | corregido | CP-BE-BUD-014 |
| 033 | alto | altas simultáneas con isDefault dejan un único default | corregido | CP-BE-PAY-006 |
| 034 | alto | pagar un servicio PENDING -> 409 | corregido | CP-BE-PAY-010 |
| 035 | alto | doble submit simultáneo crea un solo cargo | corregido | CP-BE-PAY-013 |
| 036 | alto | nadie paga el servicio de otro | corregido | CP-BE-PAY-014 |
| 037 | alto | PUT /payments/:id por no dueño -> 403 | corregido | CP-BE-PAY-019 |
| 038 | medio | staff puede reembolsar pagos de clientes | corregido | CP-BE-PAY-024 |
| 039 | alto | promo aplicada en paralelo se consume una vez | corregido | CP-BE-PAY-032 |
| 040 | alto | usuario común no gestiona promos (403) | corregido | CP-BE-PAY-036 |
| 041 | medio | staff crea promo por API (DTO = modelo) | corregido | CP-BE-PAY-037 |
| 042 | medio | propinas simultáneas: 201 + 4xx, nunca 500 | corregido | CP-BE-PAY-042 |
| 043 | medio | GET tip de pago ajeno -> 403/404 | corregido | CP-BE-PAY-043 |
| 044 | medio | baja de método de pago y concurrencia de altas/bajas | corregido | CP-BE-PAY-004, 008 |
| 045 | medio | "set default" simultáneos dejan un único default | corregido | CP-BE-PAY-007 |
| 046 | medio | retirar disputa: solo quien la abrió | corregido | CP-BE-PAY-048 |
| 047 | medio | dos disputas abiertas en paralelo: 201 + 409 | corregido | CP-BE-PAY-051 |
| 048 | medio | método guardado vencido -> 400 | corregido | CP-BE-PAY-015 |
| 049 | alto | reglas de promo del DTO se descartaban | corregido | CP-BE-PAY-038, 055..059 |
| 050 | alto | editar monto de pago desfasaba el total (409 inmutable) | corregido | CP-BE-PAY-053 |
| 051 | crítico | comisión x100 (500 %) | corregido | CP-BE-PAY-054 |
| 052 | alto | sin pasarela ni transición a COMPLETED | corregido (capa agnóstica) | CP-BE-GW-* |
| 053 | medio | profesional lista solo SU oferta | corregido | CP-BE-BUD-018 |
| 054 | bajo | oferta con professional.user sin contacto | corregido | CP-BE-BUD-019 |
| 055 | alto | pago FAILED/CANCELLED no bloquea reintento | corregido | CP-BE-PAY (DEF-BE-055) |
| 056 | bajo | GET /contracts incluye serviceReferenceId | corregido | CP-BE-CTR-013 |
| 057 | medio | details de método de pago validados (sin PAN/CVV) | corregido | CP-BE-PAY (DEF-BE-057) |
| 058 | crítico | POST /payments no confía en el amount del cliente | corregido | CP-BE-PAY (DEF-BE-058) |
| 059 | - | ID no asignado: no existe en casos, tests ni informes (salto de numeración) | n/a | - |
| 060 | bajo | OpenAPI de refunds pending-manual | corregido | CP-BE-PAY-068 |

Los 28 DEF existentes (032..058 y 060) figuran corregidos y con caso verde en la corrida e2e de este informe; no hay defectos abiertos. Esta corrida no detectó defectos nuevos. Detalle por defecto en `test/qa/casos/CP-BUD.md`, `CP-CTR.md` y `CP-PAY.md`.

## 4. Desvíos y observaciones

- 1838/1838 en 155 suites, sin flakies ni omitidos. El warning de Redis 'no disponible' en `TokenRevocationService` es esperado (spec con Redis simulado caído).
- Cobertura unit del 2026-12-10: statements 81.69 % (umbral 80, cumple), lines 81.63 % (80, cumple), **functions 75.01 % (umbral 80, INCUMPLE)** y **branches 67.39 % (umbral 70, INCUMPLE)**. `pnpm qa:unit` sale con exit 1 por los umbrales aunque los 1838 tests pasan. Preexistente a W3, no es regresión de esta rama.
- **Typecheck**: `tsc --noEmit -p tsconfig.build.json` (código de producción) = 0 errores. `tsc -p tsconfig.json` (incluye specs y docs/template-playground) = 51 errores, todos en archivos `*.spec.ts`, `test/app.e2e-spec.ts` (falta `supertest/types`) y `docs/template-playground/`; ninguno en código de producción (preexistentes, ts-jest no los bloquea). Lint: 0 errores, 14 warnings (`no-unsafe-*` en specs). `prettier --check src test`: limpio.
- **Dinelco real**: el smoke contra el sandbox (`pnpm dinelco:smoke`, 2026-11-20) devolvió HTTP 401 `PAYMENT_GATEWAY_UNAUTHORIZED` (clave `di_sk_` vencida/inválida o falta de VPN); pendiente de José una credencial vigente y/o VPN. Esta validación no lo reintentó (no hay credenciales en el stack e2e; la pasarela se prueba con el provider `fake`).

## 5. Evidencia

- `coverage/lcov-report/index.html` y `coverage/coverage-summary.json` (ignorados por git; se regeneran con el comando).

## 6. Veredicto

**APROBADO CON OBSERVACIONES.** 1838/1838 en verde; observaciones: umbrales globales de cobertura de functions (75.01 % < 80) y branches (67.39 % < 70) incumplidos (preexistente) y errores de typecheck solo en specs.
