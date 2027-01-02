# Informe de ejecución QA — Pruebas unitarias — refactor/api-reference-ids

| Campo | Valor |
|---|---|
| Fecha y hora | 2027-01-02 14:59 |
| Repo | TekoApp-Backend |
| Rama | `refactor/api-reference-ids` |
| Commit | `2012904` (árbol con cambios sin commitear) |
| Entorno | local, Jest con mocks (sin infraestructura), Node v22.16.0 |
| Comando | `pnpm qa:unit` |
| Ejecutor | ejecución local automatizada |

## 1. Resumen

| Suites | Casos | Pasaron | Fallaron | Omitidos | Duración |
|---|---|---|---|---|---|
| 231 (0 con fallo) | 3113 | 3113 | 0 | 0 | 1 min 1 s |

### Cobertura

| Métrica | Cobertura | Cubiertos/Total | Umbral (jest.config.ts) | Estado |
|---|---|---|---|---|
| statements | 88.09% | 9890/11226 | 80% | cumple |
| branches | 73.98% | 5451/7368 | 70% | cumple |
| functions | 82.62% | 2088/2527 | 80% | cumple |
| lines | 88.21% | 9039/10246 | 80% | cumple |

## 2. Resultados por suite (agrupadas por dominio)

### Totales por dominio

| Dominio | Suites | Pasaron | Fallaron | Omitidos |
|---|---|---|---|---|
| `scripts` | 1 | 19 | 0 | 0 |
| `src/api/account-deletion` | 4 | 27 | 0 | 0 |
| `src/api/admin-routes.spec.ts` | 1 | 97 | 0 | 0 |
| `src/api/ai-disclosures` | 1 | 11 | 0 | 0 |
| `src/api/analytics` | 3 | 15 | 0 | 0 |
| `src/api/audit-log` | 2 | 4 | 0 | 0 |
| `src/api/auth` | 7 | 129 | 0 | 0 |
| `src/api/budgets` | 2 | 36 | 0 | 0 |
| `src/api/categories` | 3 | 61 | 0 | 0 |
| `src/api/contracts` | 2 | 31 | 0 | 0 |
| `src/api/countries` | 2 | 6 | 0 | 0 |
| `src/api/currencies` | 2 | 6 | 0 | 0 |
| `src/api/languages` | 2 | 6 | 0 | 0 |
| `src/api/legal-consents` | 3 | 26 | 0 | 0 |
| `src/api/locations` | 5 | 101 | 0 | 0 |
| `src/api/material-catalog` | 1 | 8 | 0 | 0 |
| `src/api/notification-preferences` | 2 | 10 | 0 | 0 |
| `src/api/notifications` | 4 | 55 | 0 | 0 |
| `src/api/onboarding` | 2 | 7 | 0 | 0 |
| `src/api/payment-disputes` | 4 | 30 | 0 | 0 |
| `src/api/payments` | 9 | 172 | 0 | 0 |
| `src/api/professional-document-types` | 1 | 11 | 0 | 0 |
| `src/api/professional-documents` | 3 | 29 | 0 | 0 |
| `src/api/professional-portfolio` | 2 | 27 | 0 | 0 |
| `src/api/professionals` | 8 | 127 | 0 | 0 |
| `src/api/promotions` | 3 | 42 | 0 | 0 |
| `src/api/ratings` | 4 | 100 | 0 | 0 |
| `src/api/realtime` | 1 | 2 | 0 | 0 |
| `src/api/refund-requests` | 3 | 30 | 0 | 0 |
| `src/api/roles-permission` | 4 | 41 | 0 | 0 |
| `src/api/service-progress` | 1 | 20 | 0 | 0 |
| `src/api/service-types` | 1 | 1 | 0 | 0 |
| `src/api/services` | 3 | 115 | 0 | 0 |
| `src/api/tax` | 2 | 6 | 0 | 0 |
| `src/api/tips` | 3 | 20 | 0 | 0 |
| `src/api/uploads` | 3 | 54 | 0 | 0 |
| `src/api/users` | 3 | 34 | 0 | 0 |
| `src/app.module.spec.ts` | 1 | 21 | 0 | 0 |
| `src/common` | 14 | 193 | 0 | 0 |
| `src/core` | 13 | 154 | 0 | 0 |
| `src/modules/account-deletion-db` | 1 | 21 | 0 | 0 |
| `src/modules/ai-disclosures-db` | 1 | 3 | 0 | 0 |
| `src/modules/analytics-db` | 1 | 15 | 0 | 0 |
| `src/modules/audit-log-db` | 1 | 4 | 0 | 0 |
| `src/modules/auth` | 31 | 359 | 0 | 0 |
| `src/modules/budgets-db` | 1 | 10 | 0 | 0 |
| `src/modules/captcha` | 2 | 26 | 0 | 0 |
| `src/modules/categories-db` | 1 | 14 | 0 | 0 |
| `src/modules/contracts-db` | 1 | 9 | 0 | 0 |
| `src/modules/countries-db` | 1 | 4 | 0 | 0 |
| `src/modules/currencies-db` | 1 | 3 | 0 | 0 |
| `src/modules/email` | 4 | 82 | 0 | 0 |
| `src/modules/email-rules` | 1 | 7 | 0 | 0 |
| `src/modules/health` | 1 | 6 | 0 | 0 |
| `src/modules/languages-db` | 1 | 3 | 0 | 0 |
| `src/modules/legal-consents-db` | 1 | 12 | 0 | 0 |
| `src/modules/link-token` | 1 | 37 | 0 | 0 |
| `src/modules/live-position-db` | 1 | 10 | 0 | 0 |
| `src/modules/location-history-db` | 1 | 9 | 0 | 0 |
| `src/modules/material-catalog-db` | 1 | 8 | 0 | 0 |
| `src/modules/notification-preferences-db` | 1 | 4 | 0 | 0 |
| `src/modules/notifications-db` | 1 | 13 | 0 | 0 |
| `src/modules/observability` | 1 | 10 | 0 | 0 |
| `src/modules/onboarding` | 1 | 9 | 0 | 0 |
| `src/modules/payment-disputes-db` | 1 | 13 | 0 | 0 |
| `src/modules/payment-gateway` | 2 | 11 | 0 | 0 |
| `src/modules/payments-db` | 3 | 71 | 0 | 0 |
| `src/modules/professional-document-types-db` | 1 | 8 | 0 | 0 |
| `src/modules/professional-documents-db` | 2 | 11 | 0 | 0 |
| `src/modules/professional-portfolio-db` | 1 | 10 | 0 | 0 |
| `src/modules/professional-position-db` | 1 | 23 | 0 | 0 |
| `src/modules/professionals-db` | 1 | 43 | 0 | 0 |
| `src/modules/promotions-db` | 1 | 18 | 0 | 0 |
| `src/modules/push-notifications-db` | 2 | 10 | 0 | 0 |
| `src/modules/push-provider` | 2 | 14 | 0 | 0 |
| `src/modules/ratings-db` | 1 | 24 | 0 | 0 |
| `src/modules/realtime-ticket` | 1 | 10 | 0 | 0 |
| `src/modules/refund-requests-db` | 1 | 14 | 0 | 0 |
| `src/modules/report` | 1 | 8 | 0 | 0 |
| `src/modules/roles-permission-db` | 5 | 110 | 0 | 0 |
| `src/modules/service-progress-db` | 1 | 7 | 0 | 0 |
| `src/modules/services-db` | 1 | 30 | 0 | 0 |
| `src/modules/staff-members-db` | 1 | 13 | 0 | 0 |
| `src/modules/storage` | 2 | 8 | 0 | 0 |
| `src/modules/storage-access-db` | 1 | 4 | 0 | 0 |
| `src/modules/tax-db` | 1 | 2 | 0 | 0 |
| `src/modules/tips-db` | 1 | 5 | 0 | 0 |
| `src/modules/user-mfa-db` | 1 | 12 | 0 | 0 |
| `src/modules/user-sessions-db` | 1 | 8 | 0 | 0 |
| `src/modules/users-db` | 2 | 64 | 0 | 0 |

### Detalle por suite

#### `scripts`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `scripts/qa/logs.spec.ts` | 19 | 19 | 0 | 0 | OK |

#### `src/api/account-deletion`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/account-deletion/controllers/account-deletion.controller.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/account-deletion/jobs/account-deletion-anonymization.job.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/api/account-deletion/services/account-deletion.service.spec.ts` | 12 | 12 | 0 | 0 | OK |
| `src/api/account-deletion/services/account-purge.service.spec.ts` | 9 | 9 | 0 | 0 | OK |

#### `src/api/admin-routes.spec.ts`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/admin-routes.spec.ts` | 97 | 97 | 0 | 0 | OK |

#### `src/api/ai-disclosures`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/ai-disclosures/services/ai-disclosures.service.spec.ts` | 11 | 11 | 0 | 0 | OK |

#### `src/api/analytics`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/analytics/controllers/admin-analytics.controller.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/api/analytics/controllers/analytics-guards.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/analytics/services/analytics.service.spec.ts` | 9 | 9 | 0 | 0 | OK |

#### `src/api/audit-log`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/audit-log/controllers/admin-audit-log.controller.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/audit-log/services/audit-log.service.spec.ts` | 2 | 2 | 0 | 0 | OK |

#### `src/api/auth`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/auth/controllers/auth-api.controller.spec.ts` | 32 | 32 | 0 | 0 | OK |
| `src/api/auth/controllers/auth-mfa-api.controller.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/auth/controllers/auth-sessions-api.controller.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/api/auth/services/auth-api.service.spec.ts` | 60 | 60 | 0 | 0 | OK |
| `src/api/auth/services/auth-cookie.service.spec.ts` | 8 | 8 | 0 | 0 | OK |
| `src/api/auth/services/auth-mfa-api.service.spec.ts` | 17 | 17 | 0 | 0 | OK |
| `src/api/auth/services/auth-sessions-api.service.spec.ts` | 6 | 6 | 0 | 0 | OK |

#### `src/api/budgets`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/budgets/helpers/budget-selection.helper.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/api/budgets/services/budgets.service.spec.ts` | 31 | 31 | 0 | 0 | OK |

#### `src/api/categories`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/categories/controllers/admin-categories.controller.spec.ts` | 15 | 15 | 0 | 0 | OK |
| `src/api/categories/controllers/categories.controller.spec.ts` | 15 | 15 | 0 | 0 | OK |
| `src/api/categories/services/categories.service.spec.ts` | 31 | 31 | 0 | 0 | OK |

#### `src/api/contracts`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/contracts/helpers/contracts-pdf.helper.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/api/contracts/services/contracts.service.spec.ts` | 26 | 26 | 0 | 0 | OK |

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
| `src/api/legal-consents/controllers/public-legal-documents.controller.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/api/legal-consents/guards/requires-active-consent.guard.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/api/legal-consents/services/legal-consents.service.spec.ts` | 13 | 13 | 0 | 0 | OK |

#### `src/api/locations`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/locations/controllers/locations.controller.spec.ts` | 11 | 11 | 0 | 0 | OK |
| `src/api/locations/dtos/request/find-nearby-query.dto.spec.ts` | 12 | 12 | 0 | 0 | OK |
| `src/api/locations/gateway/locations.gateway.spec.ts` | 37 | 37 | 0 | 0 | OK |
| `src/api/locations/helpers/location-obfuscation.helper.spec.ts` | 8 | 8 | 0 | 0 | OK |
| `src/api/locations/services/locations.service.spec.ts` | 33 | 33 | 0 | 0 | OK |

#### `src/api/material-catalog`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/material-catalog/services/material-catalog.service.spec.ts` | 8 | 8 | 0 | 0 | OK |

#### `src/api/notification-preferences`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/notification-preferences/controllers/notification-preferences.controller.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/notification-preferences/services/notification-preferences.service.spec.ts` | 8 | 8 | 0 | 0 | OK |

#### `src/api/notifications`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/notifications/controllers/notifications.controller.spec.ts` | 20 | 20 | 0 | 0 | OK |
| `src/api/notifications/processors/notifications.processor.spec.ts` | 13 | 13 | 0 | 0 | OK |
| `src/api/notifications/services/notifications-sse.service.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/notifications/services/notifications.service.spec.ts` | 20 | 20 | 0 | 0 | OK |

#### `src/api/onboarding`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/onboarding/controllers/onboarding.controller.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/onboarding/services/onboarding-api.service.spec.ts` | 4 | 4 | 0 | 0 | OK |

#### `src/api/payment-disputes`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/payment-disputes/controllers/admin-disputes.controller.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/api/payment-disputes/controllers/payment-disputes.controller.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/payment-disputes/dtos/request/dispute-reference.param.dto.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/api/payment-disputes/services/payment-disputes.service.spec.ts` | 19 | 19 | 0 | 0 | OK |

#### `src/api/payments`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/payments/controllers/admin-payments.controller.spec.ts` | 15 | 15 | 0 | 0 | OK |
| `src/api/payments/controllers/payments.controller.spec.ts` | 13 | 13 | 0 | 0 | OK |
| `src/api/payments/dtos/request/payment-method-details.dto.spec.ts` | 17 | 17 | 0 | 0 | OK |
| `src/api/payments/guards/checkout-session-captcha.guard.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/api/payments/helpers/admin-payment-detail.helper.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/payments/helpers/payments-response.helper.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/payments/helpers/professional-net-amount.helper.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/api/payments/services/payment-gateway-flow.service.spec.ts` | 15 | 15 | 0 | 0 | OK |
| `src/api/payments/services/payments.service.spec.ts` | 93 | 93 | 0 | 0 | OK |

#### `src/api/professional-document-types`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/professional-document-types/services/professional-document-types.service.spec.ts` | 11 | 11 | 0 | 0 | OK |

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
| `src/api/professionals/controllers/admin-professionals-export.controller.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/professionals/controllers/admin-professionals.controller.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/api/professionals/controllers/professionals.controller.spec.ts` | 15 | 15 | 0 | 0 | OK |
| `src/api/professionals/dtos/request/reactivate-professional.request.dto.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/api/professionals/dtos/request/verify-professional.request.dto.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/api/professionals/helpers/professional-reviews-response.helper.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/api/professionals/helpers/professional-status-history.helper.spec.ts` | 12 | 12 | 0 | 0 | OK |
| `src/api/professionals/services/professionals.service.spec.ts` | 66 | 66 | 0 | 0 | OK |

#### `src/api/promotions`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/promotions/controllers/admin-promotions.controller.spec.ts` | 9 | 9 | 0 | 0 | OK |
| `src/api/promotions/controllers/promotions.controller.spec.ts` | 8 | 8 | 0 | 0 | OK |
| `src/api/promotions/services/promotions.service.spec.ts` | 25 | 25 | 0 | 0 | OK |

#### `src/api/ratings`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/ratings/controllers/admin-ratings.controller.spec.ts` | 1 | 1 | 0 | 0 | OK |
| `src/api/ratings/controllers/ratings.controller.spec.ts` | 20 | 20 | 0 | 0 | OK |
| `src/api/ratings/helpers/ratings-response.helper.spec.ts` | 13 | 13 | 0 | 0 | OK |
| `src/api/ratings/services/ratings.service.spec.ts` | 66 | 66 | 0 | 0 | OK |

#### `src/api/realtime`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/realtime/controllers/realtime.controller.spec.ts` | 2 | 2 | 0 | 0 | OK |

#### `src/api/refund-requests`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/refund-requests/controllers/admin-refund-requests.controller.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/api/refund-requests/controllers/refund-requests.controller.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/api/refund-requests/services/refund-requests.service.spec.ts` | 21 | 21 | 0 | 0 | OK |

#### `src/api/roles-permission`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/roles-permission/controllers/admin-roles-api.controller.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/api/roles-permission/controllers/admin-users-roles-api.controller.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/api/roles-permission/controllers/roles-guards.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/api/roles-permission/services/roles-permission-api.service.spec.ts` | 24 | 24 | 0 | 0 | OK |

#### `src/api/service-progress`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/service-progress/services/service-progress.service.spec.ts` | 20 | 20 | 0 | 0 | OK |

#### `src/api/service-types`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/service-types/services/service-types.service.spec.ts` | 1 | 1 | 0 | 0 | OK |

#### `src/api/services`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/services/controllers/services.controller.spec.ts` | 18 | 18 | 0 | 0 | OK |
| `src/api/services/helpers/services-response.helper.spec.ts` | 18 | 18 | 0 | 0 | OK |
| `src/api/services/services/services.service.spec.ts` | 79 | 79 | 0 | 0 | OK |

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
| `src/api/tips/services/tips.service.spec.ts` | 17 | 17 | 0 | 0 | OK |

#### `src/api/uploads`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/uploads/controllers/uploads.controller.spec.ts` | 15 | 15 | 0 | 0 | OK |
| `src/api/uploads/services/uploads-access.service.spec.ts` | 17 | 17 | 0 | 0 | OK |
| `src/api/uploads/services/uploads.service.spec.ts` | 22 | 22 | 0 | 0 | OK |

#### `src/api/users`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/api/users/controllers/admin-users.controller.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/api/users/services/users-api.service.spec.ts` | 17 | 17 | 0 | 0 | OK |
| `src/api/users/services/users-mfa-support.service.spec.ts` | 7 | 7 | 0 | 0 | OK |

#### `src/app.module.spec.ts`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/app.module.spec.ts` | 21 | 21 | 0 | 0 | OK |

#### `src/common`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/common/decorators/boolean-query.decorator.spec.ts` | 56 | 56 | 0 | 0 | OK |
| `src/common/dtos/pagination.dto.spec.ts` | 9 | 9 | 0 | 0 | OK |
| `src/common/filters/http-exception.filter.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/common/filters/validation-exception.filter.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/common/guards/user-rate-limit.guard.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/common/helpers/client-ip.helper.spec.ts` | 14 | 14 | 0 | 0 | OK |
| `src/common/helpers/crypto-helpers.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/common/helpers/escape-html.helper.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/common/helpers/log-redaction.helper.spec.ts` | 52 | 52 | 0 | 0 | OK |
| `src/common/i18n/i18n.helper.spec.ts` | 15 | 15 | 0 | 0 | OK |
| `src/common/interceptors/user-global-rate-limit.interceptor.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/common/uploads/object-key.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/common/uploads/upload-limits.spec.ts` | 8 | 8 | 0 | 0 | OK |
| `src/common/utils/prisma-pagination.util.spec.ts` | 7 | 7 | 0 | 0 | OK |

#### `src/core`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/core/adapters/realtime-io.adapter.spec.ts` | 1 | 1 | 0 | 0 | OK |
| `src/core/config/client-auth-config.spec.ts` | 14 | 14 | 0 | 0 | OK |
| `src/core/config/env-validation.spec.ts` | 42 | 42 | 0 | 0 | OK |
| `src/core/config/link-ttl.spec.ts` | 29 | 29 | 0 | 0 | OK |
| `src/core/config/openapi-contract.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/core/config/rate-limit.config.spec.ts` | 23 | 23 | 0 | 0 | OK |
| `src/core/config/swagger.config.spec.ts` | 12 | 12 | 0 | 0 | OK |
| `src/core/config/validation.config.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/core/database/services/prisma-audit-transaction.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/core/filters/http-exception.filter.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/core/interceptors/observability.interceptor.spec.ts` | 16 | 16 | 0 | 0 | OK |
| `src/core/interceptors/transform.interceptor.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/core/middlewares/permissions-policy.middleware.spec.ts` | 1 | 1 | 0 | 0 | OK |

#### `src/modules/account-deletion-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/account-deletion-db/services/account-deletion-db.service.spec.ts` | 21 | 21 | 0 | 0 | OK |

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
| `src/modules/auth/client/client-auth.guard.spec.ts` | 10 | 10 | 0 | 0 | OK |
| `src/modules/auth/client/client-token.verifier.spec.ts` | 15 | 15 | 0 | 0 | OK |
| `src/modules/auth/client/jwks-key-resolver.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/modules/auth/decorators/access-token-exp.decorator.spec.ts` | 3 | 3 | 0 | 0 | OK |
| `src/modules/auth/guards/active-session.guard.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/modules/auth/guards/optional-jwt-auth.guard.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/modules/auth/guards/permissions.guard.spec.ts` | 13 | 13 | 0 | 0 | OK |
| `src/modules/auth/guards/ws-jwt.guard.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/modules/auth/helpers/login-lockout.helper.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/modules/auth/helpers/mfa-crypto.helper.spec.ts` | 8 | 8 | 0 | 0 | OK |
| `src/modules/auth/helpers/password-expiration.helper.spec.ts` | 8 | 8 | 0 | 0 | OK |
| `src/modules/auth/helpers/password-policy.helper.spec.ts` | 6 | 6 | 0 | 0 | OK |
| `src/modules/auth/helpers/totp.helper.spec.ts` | 18 | 18 | 0 | 0 | OK |
| `src/modules/auth/repositories/credentials.repository.spec.ts` | 12 | 12 | 0 | 0 | OK |
| `src/modules/auth/repositories/login-attempts.repository.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/modules/auth/repositories/mfa-challenge.repository.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/modules/auth/repositories/mfa-throttle.repository.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/modules/auth/services/auth-password.service.spec.ts` | 30 | 30 | 0 | 0 | OK |
| `src/modules/auth/services/auth-token.service.spec.ts` | 34 | 34 | 0 | 0 | OK |
| `src/modules/auth/services/auth.service.spec.ts` | 54 | 54 | 0 | 0 | OK |
| `src/modules/auth/services/mfa.service.spec.ts` | 26 | 26 | 0 | 0 | OK |
| `src/modules/auth/services/nonce.service.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/modules/auth/services/token-revocation.service.spec.ts` | 4 | 4 | 0 | 0 | OK |
| `src/modules/auth/staff/admin-auth.guard.spec.ts` | 12 | 12 | 0 | 0 | OK |
| `src/modules/auth/staff/admin-routes.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/modules/auth/staff/guardian-token.verifier.spec.ts` | 30 | 30 | 0 | 0 | OK |
| `src/modules/auth/staff/guardian-userinfo.client.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/modules/auth/staff/request-audit.interceptor.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/modules/auth/staff/staff-auth.module.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/modules/auth/strategies/jwt-refresh.strategy.spec.ts` | 8 | 8 | 0 | 0 | OK |
| `src/modules/auth/strategies/jwt.strategy.spec.ts` | 9 | 9 | 0 | 0 | OK |

#### `src/modules/budgets-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/budgets-db/services/budgets-db.service.spec.ts` | 10 | 10 | 0 | 0 | OK |

#### `src/modules/captcha`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/captcha/guards/captcha.guard.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/modules/captcha/services/captcha.service.spec.ts` | 19 | 19 | 0 | 0 | OK |

#### `src/modules/categories-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/categories-db/services/categories-db.service.spec.ts` | 14 | 14 | 0 | 0 | OK |

#### `src/modules/contracts-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/contracts-db/services/contracts-db.service.spec.ts` | 9 | 9 | 0 | 0 | OK |

#### `src/modules/countries-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/countries-db/services/countries-db.service.spec.ts` | 4 | 4 | 0 | 0 | OK |

#### `src/modules/currencies-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/currencies-db/services/currencies-db.service.spec.ts` | 3 | 3 | 0 | 0 | OK |

#### `src/modules/email`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/email/helpers/email.helper.spec.ts` | 29 | 29 | 0 | 0 | OK |
| `src/modules/email/helpers/link-validity.helper.spec.ts` | 12 | 12 | 0 | 0 | OK |
| `src/modules/email/services/email-quota.service.spec.ts` | 5 | 5 | 0 | 0 | OK |
| `src/modules/email/services/email.service.spec.ts` | 36 | 36 | 0 | 0 | OK |

#### `src/modules/email-rules`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/email-rules/services/email-rules.service.spec.ts` | 7 | 7 | 0 | 0 | OK |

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
| `src/modules/legal-consents-db/services/legal-consents-db.service.spec.ts` | 12 | 12 | 0 | 0 | OK |

#### `src/modules/link-token`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/link-token/link-token.service.spec.ts` | 37 | 37 | 0 | 0 | OK |

#### `src/modules/live-position-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/live-position-db/services/live-position-db.service.spec.ts` | 10 | 10 | 0 | 0 | OK |

#### `src/modules/location-history-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/location-history-db/services/location-history-db.service.spec.ts` | 9 | 9 | 0 | 0 | OK |

#### `src/modules/material-catalog-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/material-catalog-db/services/material-catalog-db.service.spec.ts` | 8 | 8 | 0 | 0 | OK |

#### `src/modules/notification-preferences-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/notification-preferences-db/services/notification-preferences-db.service.spec.ts` | 4 | 4 | 0 | 0 | OK |

#### `src/modules/notifications-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/notifications-db/services/notifications-db.service.spec.ts` | 13 | 13 | 0 | 0 | OK |

#### `src/modules/observability`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/observability/services/sentry-reporter.service.spec.ts` | 10 | 10 | 0 | 0 | OK |

#### `src/modules/onboarding`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/onboarding/services/onboarding.service.spec.ts` | 9 | 9 | 0 | 0 | OK |

#### `src/modules/payment-disputes-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/payment-disputes-db/services/payment-disputes-db.service.spec.ts` | 13 | 13 | 0 | 0 | OK |

#### `src/modules/payment-gateway`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/payment-gateway/providers/dinelco.provider.spec.ts` | 9 | 9 | 0 | 0 | OK |
| `src/modules/payment-gateway/services/payment-gateway.registry.spec.ts` | 2 | 2 | 0 | 0 | OK |

#### `src/modules/payments-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/payments-db/helpers/refund-plan.helper.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/modules/payments-db/services/fee-calculator.service.spec.ts` | 9 | 9 | 0 | 0 | OK |
| `src/modules/payments-db/services/payment-db.service.spec.ts` | 55 | 55 | 0 | 0 | OK |

#### `src/modules/professional-document-types-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/professional-document-types-db/services/professional-document-types-db.service.spec.ts` | 8 | 8 | 0 | 0 | OK |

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
| `src/modules/professional-position-db/services/professional-position-db.service.spec.ts` | 23 | 23 | 0 | 0 | OK |

#### `src/modules/professionals-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/professionals-db/services/professionals-db.service.spec.ts` | 43 | 43 | 0 | 0 | OK |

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
| `src/modules/push-provider/services/fcm-provider.service.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/modules/push-provider/services/web-push-provider.service.spec.ts` | 7 | 7 | 0 | 0 | OK |

#### `src/modules/ratings-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/ratings-db/services/ratings-db.service.spec.ts` | 24 | 24 | 0 | 0 | OK |

#### `src/modules/realtime-ticket`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/realtime-ticket/services/realtime-ticket.service.spec.ts` | 10 | 10 | 0 | 0 | OK |

#### `src/modules/refund-requests-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/refund-requests-db/services/refund-requests-db.service.spec.ts` | 14 | 14 | 0 | 0 | OK |

#### `src/modules/report`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/report/services/report.service.spec.ts` | 8 | 8 | 0 | 0 | OK |

#### `src/modules/roles-permission-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/roles-permission-db/services/permissions-db.service.spec.ts` | 29 | 29 | 0 | 0 | OK |
| `src/modules/roles-permission-db/services/role-permissions-db.service.spec.ts` | 7 | 7 | 0 | 0 | OK |
| `src/modules/roles-permission-db/services/roles-db.service.spec.ts` | 34 | 34 | 0 | 0 | OK |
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

#### `src/modules/staff-members-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/staff-members-db/services/staff-members-db.service.spec.ts` | 13 | 13 | 0 | 0 | OK |

#### `src/modules/storage`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/storage/s3-client.config.spec.ts` | 2 | 2 | 0 | 0 | OK |
| `src/modules/storage/specs/storage.service.spec.ts` | 6 | 6 | 0 | 0 | OK |

#### `src/modules/storage-access-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/storage-access-db/services/storage-access-db.service.spec.ts` | 4 | 4 | 0 | 0 | OK |

#### `src/modules/tax-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/tax-db/services/tax-db.service.spec.ts` | 2 | 2 | 0 | 0 | OK |

#### `src/modules/tips-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/tips-db/services/tips-db.service.spec.ts` | 5 | 5 | 0 | 0 | OK |

#### `src/modules/user-mfa-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/user-mfa-db/services/user-mfa-db.service.spec.ts` | 12 | 12 | 0 | 0 | OK |

#### `src/modules/user-sessions-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/user-sessions-db/services/user-sessions-db.service.spec.ts` | 8 | 8 | 0 | 0 | OK |

#### `src/modules/users-db`

| Suite (spec) | Casos | Pasaron | Fallaron | Omitidos | Estado |
|---|---|---|---|---|---|
| `src/modules/users-db/services/user-roles-db.service.spec.ts` | 9 | 9 | 0 | 0 | OK |
| `src/modules/users-db/services/users-db.service.spec.ts` | 55 | 55 | 0 | 0 | OK |

### Casos fallidos u omitidos

Ninguno.

## 3. Defectos encontrados

Detectados y corregidos en la misma rama durante la migración (los tests nuevos los cubren):

- Listados de ratings por usuario y por profesional sin la relación de la otra parte: el `referenceId` del autor o del calificado salía `null`. Ahora usan el mismo include con nombres que el resto (`ratings-db.service.spec.ts`).
- `findServiceRequests` pisaba el include de `professional.user` con el de `professional.referenceId` y se perdía el nombre de quien oferta (DEF-BE-054). Corregido (`services-db.service.spec.ts`).
- El 404 de roles inexistentes usaba un placeholder que el mensaje no tiene (`{missingIds}` en vez de `{invalidRoles}`).

## 4. Desvíos y observaciones

- Sin flakies ni omitidos.
- Prueba nueva de contrato: `src/core/config/openapi-contract.spec.ts` arma el OpenAPI con todos los controllers (dependencias simuladas) y falla si un parámetro, un body o un schema de respuesta declara un `id`/`*Id` entero fuera de la allowlist de catálogos (`countryId`, `accessLevelId`, `serviceTypeId`, y el `id` de países, idiomas y tipos de servicio).
- Los cambios de los specs de la rama reflejan el contrato nuevo: rutas, filtros y bodies por `referenceId`; respuestas sin ids internos.

## 5. Evidencia

- `coverage/lcov-report/index.html` y `coverage/coverage-summary.json` (ignorados por git; se regeneran con el comando).

## 6. Veredicto

**APROBADO.** 3113/3113 casos en verde, cobertura por encima de los umbrales y lint, tipos y formato en 0.
