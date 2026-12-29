# Informe unitario — límites y exposición en el borde de la API

- Fecha: 2026-12-23
- Repo: TekoApp-Backend · rama `fix/sec-borde-limites` · commit `8dfe008` (más docs y specs de este informe)
- Entorno: local Windows, Node v22.16.0, sin Docker ni servicios
- Comando: `npx jest --forceExit --json`
- Ejecutor: ejecución local automatizada

## 1. Resumen

Suites: 166/166 · tests: 2019/2019 · fallidos: 0 · sin cobertura medida.

## 2. Resultados por suite

| Suite | Casos | Pasaron | Estado |
|---|---|---|---|
| `scripts/qa/logs.spec.ts` | 19 | 19 | passed |
| `src/api/account-deletion/controllers/account-deletion.controller.spec.ts` | 2 | 2 | passed |
| `src/api/account-deletion/jobs/account-deletion-anonymization.job.spec.ts` | 3 | 3 | passed |
| `src/api/account-deletion/services/account-deletion.service.spec.ts` | 12 | 12 | passed |
| `src/api/ai-disclosures/services/ai-disclosures.service.spec.ts` | 11 | 11 | passed |
| `src/api/analytics/controllers/analytics-guards.spec.ts` | 2 | 2 | passed |
| `src/api/analytics/controllers/analytics.controller.spec.ts` | 4 | 4 | passed |
| `src/api/analytics/services/analytics.service.spec.ts` | 9 | 9 | passed |
| `src/api/audit-log/controllers/admin-audit-log.controller.spec.ts` | 2 | 2 | passed |
| `src/api/audit-log/services/audit-log.service.spec.ts` | 2 | 2 | passed |
| `src/api/auth/controllers/auth-api.controller.spec.ts` | 29 | 29 | passed |
| `src/api/auth/services/auth-api.service.spec.ts` | 33 | 33 | passed |
| `src/api/auth/services/auth-cookie.service.spec.ts` | 7 | 7 | passed |
| `src/api/auth/services/auth-migration.service.spec.ts` | 8 | 8 | passed |
| `src/api/budgets/services/budgets.service.spec.ts` | 15 | 15 | passed |
| `src/api/categories/controllers/categories.controller.spec.ts` | 29 | 29 | passed |
| `src/api/categories/services/categories.service.spec.ts` | 28 | 28 | passed |
| `src/api/contracts/helpers/contracts-pdf.helper.spec.ts` | 5 | 5 | passed |
| `src/api/contracts/services/contracts.service.spec.ts` | 24 | 24 | passed |
| `src/api/countries/controllers/countries.controller.spec.ts` | 3 | 3 | passed |
| `src/api/countries/services/countries.service.spec.ts` | 3 | 3 | passed |
| `src/api/currencies/controllers/currencies.controller.spec.ts` | 3 | 3 | passed |
| `src/api/currencies/services/currencies.service.spec.ts` | 3 | 3 | passed |
| `src/api/languages/controllers/languages.controller.spec.ts` | 3 | 3 | passed |
| `src/api/languages/services/languages.service.spec.ts` | 3 | 3 | passed |
| `src/api/legal-consents/guards/requires-active-consent.guard.spec.ts` | 6 | 6 | passed |
| `src/api/legal-consents/services/legal-consents.service.spec.ts` | 10 | 10 | passed |
| `src/api/locations/controllers/locations.controller.spec.ts` | 10 | 10 | passed |
| `src/api/locations/gateway/locations.gateway.spec.ts` | 26 | 26 | passed |
| `src/api/locations/helpers/location-obfuscation.helper.spec.ts` | 4 | 4 | passed |
| `src/api/locations/services/locations.service.spec.ts` | 27 | 27 | passed |
| `src/api/material-catalog/services/material-catalog.service.spec.ts` | 4 | 4 | passed |
| `src/api/notification-preferences/controllers/notification-preferences.controller.spec.ts` | 2 | 2 | passed |
| `src/api/notification-preferences/services/notification-preferences.service.spec.ts` | 8 | 8 | passed |
| `src/api/notifications/controllers/notifications.controller.spec.ts` | 20 | 20 | passed |
| `src/api/notifications/processors/notifications.processor.spec.ts` | 10 | 10 | passed |
| `src/api/notifications/services/notifications-sse.service.spec.ts` | 2 | 2 | passed |
| `src/api/notifications/services/notifications.service.spec.ts` | 20 | 20 | passed |
| `src/api/onboarding/controllers/onboarding.controller.spec.ts` | 3 | 3 | passed |
| `src/api/onboarding/services/onboarding-api.service.spec.ts` | 5 | 5 | passed |
| `src/api/payment-disputes/controllers/admin-disputes.controller.spec.ts` | 6 | 6 | passed |
| `src/api/payment-disputes/controllers/payment-disputes.controller.spec.ts` | 3 | 3 | passed |
| `src/api/payment-disputes/dtos/request/dispute-reference.param.dto.spec.ts` | 2 | 2 | passed |
| `src/api/payment-disputes/services/payment-disputes.service.spec.ts` | 17 | 17 | passed |
| `src/api/payments/controllers/admin-payments.controller.spec.ts` | 3 | 3 | passed |
| `src/api/payments/controllers/payments.controller.spec.ts` | 16 | 16 | passed |
| `src/api/payments/dtos/request/payment-method-details.dto.spec.ts` | 17 | 17 | passed |
| `src/api/payments/helpers/payments-response.helper.spec.ts` | 3 | 3 | passed |
| `src/api/payments/helpers/professional-net-amount.helper.spec.ts` | 7 | 7 | passed |
| `src/api/payments/services/payment-gateway-flow.service.spec.ts` | 13 | 13 | passed |
| `src/api/payments/services/payments.service.spec.ts` | 70 | 70 | passed |
| `src/api/professional-document-types/services/professional-document-types.service.spec.ts` | 6 | 6 | passed |
| `src/api/professional-documents/controllers/admin-professional-documents.controller.spec.ts` | 12 | 12 | passed |
| `src/api/professional-documents/jobs/professional-documents-expiration.job.spec.ts` | 3 | 3 | passed |
| `src/api/professional-documents/services/professional-documents.service.spec.ts` | 14 | 14 | passed |
| `src/api/professional-portfolio/controllers/admin-professional-portfolio.controller.spec.ts` | 8 | 8 | passed |
| `src/api/professional-portfolio/services/professional-portfolio.service.spec.ts` | 19 | 19 | passed |
| `src/api/professionals/controllers/admin-professionals-export.controller.spec.ts` | 2 | 2 | passed |
| `src/api/professionals/controllers/professionals.controller.spec.ts` | 26 | 26 | passed |
| `src/api/professionals/dtos/request/reactivate-professional.request.dto.spec.ts` | 5 | 5 | passed |
| `src/api/professionals/dtos/request/verify-professional.request.dto.spec.ts` | 10 | 10 | passed |
| `src/api/professionals/helpers/professional-reviews-response.helper.spec.ts` | 5 | 5 | passed |
| `src/api/professionals/helpers/professional-status-history.helper.spec.ts` | 10 | 10 | passed |
| `src/api/professionals/services/professionals.service.spec.ts` | 57 | 57 | passed |
| `src/api/promotions/controllers/promotions.controller.spec.ts` | 16 | 16 | passed |
| `src/api/promotions/services/promotions.service.spec.ts` | 23 | 23 | passed |
| `src/api/ratings/controllers/ratings.controller.spec.ts` | 21 | 21 | passed |
| `src/api/ratings/helpers/ratings-response.helper.spec.ts` | 10 | 10 | passed |
| `src/api/ratings/services/ratings.service.spec.ts` | 55 | 55 | passed |
| `src/api/roles-permission/controllers/roles-api.controller.spec.ts` | 7 | 7 | passed |
| `src/api/roles-permission/controllers/roles-guards.spec.ts` | 4 | 4 | passed |
| `src/api/roles-permission/controllers/users-roles-api.controller.spec.ts` | 6 | 6 | passed |
| `src/api/roles-permission/services/roles-permission-api.service.spec.ts` | 21 | 21 | passed |
| `src/api/service-progress/services/service-progress.service.spec.ts` | 19 | 19 | passed |
| `src/api/service-types/services/service-types.service.spec.ts` | 1 | 1 | passed |
| `src/api/services/controllers/services.controller.spec.ts` | 18 | 18 | passed |
| `src/api/services/helpers/services-response.helper.spec.ts` | 5 | 5 | passed |
| `src/api/services/services/services.service.spec.ts` | 63 | 63 | passed |
| `src/api/tax/controllers/tax-config.controller.spec.ts` | 1 | 1 | passed |
| `src/api/tax/services/tax.service.spec.ts` | 5 | 5 | passed |
| `src/api/tips/controllers/payment-tip.controller.spec.ts` | 2 | 2 | passed |
| `src/api/tips/controllers/tip-config.controller.spec.ts` | 1 | 1 | passed |
| `src/api/tips/services/tips.service.spec.ts` | 16 | 16 | passed |
| `src/api/uploads/controllers/uploads.controller.spec.ts` | 14 | 14 | passed |
| `src/api/uploads/services/uploads-access.service.spec.ts` | 17 | 17 | passed |
| `src/api/uploads/services/uploads.service.spec.ts` | 22 | 22 | passed |
| `src/api/users/controllers/users.controller.spec.ts` | 10 | 10 | passed |
| `src/api/users/services/users-api.service.spec.ts` | 13 | 13 | passed |
| `src/app.module.spec.ts` | 6 | 6 | passed |
| `src/common/dtos/pagination.dto.spec.ts` | 9 | 9 | passed |
| `src/common/filters/http-exception.filter.spec.ts` | 7 | 7 | passed |
| `src/common/filters/validation-exception.filter.spec.ts` | 3 | 3 | passed |
| `src/common/helpers/client-ip.helper.spec.ts` | 11 | 11 | passed |
| `src/common/helpers/log-redaction.helper.spec.ts` | 26 | 26 | passed |
| `src/common/i18n/i18n.helper.spec.ts` | 15 | 15 | passed |
| `src/common/uploads/upload-limits.spec.ts` | 8 | 8 | passed |
| `src/core/config/rate-limit.config.spec.ts` | 21 | 21 | passed |
| `src/core/config/swagger.config.spec.ts` | 6 | 6 | passed |
| `src/core/config/validation.config.spec.ts` | 3 | 3 | passed |
| `src/core/filters/http-exception.filter.spec.ts` | 4 | 4 | passed |
| `src/core/interceptors/observability.interceptor.spec.ts` | 16 | 16 | passed |
| `src/core/interceptors/transform.interceptor.spec.ts` | 2 | 2 | passed |
| `src/modules/account-deletion-db/services/account-deletion-db.service.spec.ts` | 12 | 12 | passed |
| `src/modules/ai-disclosures-db/services/ai-disclosures-db.service.spec.ts` | 3 | 3 | passed |
| `src/modules/analytics-db/services/analytics-db.service.spec.ts` | 15 | 15 | passed |
| `src/modules/audit-log-db/services/audit-log-db.service.spec.ts` | 4 | 4 | passed |
| `src/modules/auth/guards/basic-auth.guard.spec.ts` | 5 | 5 | passed |
| `src/modules/auth/guards/optional-jwt-auth.guard.spec.ts` | 4 | 4 | passed |
| `src/modules/auth/guards/permissions.guard.spec.ts` | 10 | 10 | passed |
| `src/modules/auth/guards/ws-jwt.guard.spec.ts` | 5 | 5 | passed |
| `src/modules/auth/helpers/login-lockout.helper.spec.ts` | 5 | 5 | passed |
| `src/modules/auth/helpers/password-expiration.helper.spec.ts` | 8 | 8 | passed |
| `src/modules/auth/helpers/password-policy.helper.spec.ts` | 6 | 6 | passed |
| `src/modules/auth/repositories/credentials.repository.spec.ts` | 9 | 9 | passed |
| `src/modules/auth/services/auth-password.service.spec.ts` | 30 | 30 | passed |
| `src/modules/auth/services/auth-token.service.spec.ts` | 16 | 16 | passed |
| `src/modules/auth/services/auth.service.spec.ts` | 36 | 36 | passed |
| `src/modules/auth/services/nonce.service.spec.ts` | 7 | 7 | passed |
| `src/modules/auth/services/token-revocation.service.spec.ts` | 4 | 4 | passed |
| `src/modules/auth/strategies/jwt-refresh.strategy.spec.ts` | 4 | 4 | passed |
| `src/modules/auth/strategies/jwt.strategy.spec.ts` | 6 | 6 | passed |
| `src/modules/budgets-db/services/budgets-db.service.spec.ts` | 8 | 8 | passed |
| `src/modules/categories-db/services/categories-db.service.spec.ts` | 13 | 13 | passed |
| `src/modules/contracts-db/services/contracts-db.service.spec.ts` | 9 | 9 | passed |
| `src/modules/countries-db/services/countries-db.service.spec.ts` | 3 | 3 | passed |
| `src/modules/currencies-db/services/currencies-db.service.spec.ts` | 3 | 3 | passed |
| `src/modules/email/services/email.service.spec.ts` | 25 | 25 | passed |
| `src/modules/health/health.controller.spec.ts` | 6 | 6 | passed |
| `src/modules/languages-db/services/languages-db.service.spec.ts` | 3 | 3 | passed |
| `src/modules/legal-consents-db/services/legal-consents-db.service.spec.ts` | 10 | 10 | passed |
| `src/modules/material-catalog-db/services/material-catalog-db.service.spec.ts` | 5 | 5 | passed |
| `src/modules/notification-preferences-db/services/notification-preferences-db.service.spec.ts` | 4 | 4 | passed |
| `src/modules/notifications-db/services/notifications-db.service.spec.ts` | 12 | 12 | passed |
| `src/modules/observability/services/sentry-reporter.service.spec.ts` | 10 | 10 | passed |
| `src/modules/onboarding/services/onboarding.service.spec.ts` | 5 | 5 | passed |
| `src/modules/payment-disputes-db/services/payment-disputes-db.service.spec.ts` | 12 | 12 | passed |
| `src/modules/payment-gateway/providers/dinelco.provider.spec.ts` | 9 | 9 | passed |
| `src/modules/payment-gateway/services/payment-gateway.registry.spec.ts` | 2 | 2 | passed |
| `src/modules/payments-db/helpers/refund-plan.helper.spec.ts` | 7 | 7 | passed |
| `src/modules/payments-db/services/fee-calculator.service.spec.ts` | 9 | 9 | passed |
| `src/modules/payments-db/services/payment-db.service.spec.ts` | 46 | 46 | passed |
| `src/modules/professional-document-types-db/services/professional-document-types-db.service.spec.ts` | 4 | 4 | passed |
| `src/modules/professional-documents-db/helpers/professional-verification.helper.spec.ts` | 4 | 4 | passed |
| `src/modules/professional-documents-db/services/professional-documents-db.service.spec.ts` | 7 | 7 | passed |
| `src/modules/professional-portfolio-db/services/professional-portfolio-db.service.spec.ts` | 10 | 10 | passed |
| `src/modules/professional-position-db/services/professional-position-db.service.spec.ts` | 21 | 21 | passed |
| `src/modules/professionals-db/services/professionals-db.service.spec.ts` | 36 | 36 | passed |
| `src/modules/promotions-db/services/promotions-db.service.spec.ts` | 18 | 18 | passed |
| `src/modules/push-notifications-db/services/fcm-tokens-db.service.spec.ts` | 5 | 5 | passed |
| `src/modules/push-notifications-db/services/push-subscriptions-db.service.spec.ts` | 5 | 5 | passed |
| `src/modules/push-provider/services/fcm-provider.service.spec.ts` | 6 | 6 | passed |
| `src/modules/push-provider/services/web-push-provider.service.spec.ts` | 7 | 7 | passed |
| `src/modules/ratings-db/services/ratings-db.service.spec.ts` | 23 | 23 | passed |
| `src/modules/report/services/report.service.spec.ts` | 8 | 8 | passed |
| `src/modules/roles-permission-db/services/permissions-db.service.spec.ts` | 27 | 27 | passed |
| `src/modules/roles-permission-db/services/role-permissions-db.service.spec.ts` | 7 | 7 | passed |
| `src/modules/roles-permission-db/services/roles-db.service.spec.ts` | 30 | 30 | passed |
| `src/modules/roles-permission-db/services/user-permissions-db.service.spec.ts` | 18 | 18 | passed |
| `src/modules/roles-permission-db/services/user-roles-db.service.spec.ts` | 22 | 22 | passed |
| `src/modules/service-progress-db/services/service-progress-db.service.spec.ts` | 7 | 7 | passed |
| `src/modules/services-db/services/services-db.service.spec.ts` | 30 | 30 | passed |
| `src/modules/storage/specs/storage.service.spec.ts` | 4 | 4 | passed |
| `src/modules/tax-db/services/tax-db.service.spec.ts` | 2 | 2 | passed |
| `src/modules/tips-db/services/tips-db.service.spec.ts` | 5 | 5 | passed |
| `src/modules/users-db/services/user-roles-db.service.spec.ts` | 8 | 8 | passed |
| `src/modules/users-db/services/users-db.service.spec.ts` | 55 | 55 | passed |

## 3. Defectos

Ninguno detectado por esta corrida.

## 4. Desvíos y observaciones

- Los e2e (`borde-limites`, `uploads-presigned`, `onboarding-profesional`, `smoke`) están escritos y **no se ejecutaron**.
- `tsc -p tsconfig.build.json`: sin errores en `src` (hay errores en `docs/`, ajenos a este cambio).
- `tsc -p tsconfig.json`: errores en specs que este cambio no modifica.
- ESLint y Prettier sobre `src` y `test`: sin errores.
- `pnpm audit --prod --audit-level high`: 12 moderadas, ninguna alta ni crítica.

## 5. Evidencia

Salida JSON de Jest en el scratchpad de la sesión (no versionada).

## 6. Veredicto

APROBADO CON OBSERVACIONES: falta la corrida e2e real.
