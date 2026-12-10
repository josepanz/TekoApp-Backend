# Informe de ejecución QA — E2E real (smoke) — test/e2e-w3-presupuesto-contrato-pagos

| Campo | Valor |
|---|---|
| Fecha y hora | 2026-12-10 18:48 |
| Repo | TekoApp-Backend |
| Rama | `test/e2e-w3-presupuesto-contrato-pagos` |
| Commit | `5a9aaf1` (árbol con cambios sin commitear) |
| Entorno | compose e2e (docker-compose.e2e.yml, .env.e2e), Node v22.16.0, Docker 29.6.2, build dfc4efb |
| Comando | `pnpm qa:e2e` |
| Ejecutor | agente Claude Code (modelo claude-sonnet-5-5) |

## 1. Resumen

| Suites | Casos | Pasaron | Fallaron | Omitidos | Duración |
|---|---|---|---|---|---|
| 11 (0 con fallo) | 344 | 344 | 0 | 0 | 7 min 21 s |

## 2. Resultados por caso

| Caso CP | Suite | Caso (it) | Estado |
|---|---|---|---|
| CP-BE-AUTH-035 | `test/e2e-real/auth-rate-limit.e2e-real-spec.ts` | M1 Auth - rate limit (multiplicador = 1) el 6º intento de login tras 5 fallidos -> 429 (incluso con credenciales válidas) | passed |
| CP-BE-ERR-006 | `test/e2e-real/auth-rate-limit.e2e-real-spec.ts` | M1 Auth - rate limit (multiplicador = 1) DEF-BE-005: el 429 debe usar el envelope {success:false,error:{code,message}} | passed |
| CP-BE-AUTH-007 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Registro POST /onboarding registra un usuario nuevo (201, PENDING_VERIFICATION) | passed |
| CP-BE-AUTH-008 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Registro POST /onboarding rechaza email duplicado con 409 (USER_ALREADY_EXISTS) | passed |
| CP-BE-AUTH-009 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Registro POST /onboarding rechaza passwords que no coinciden con 400 | passed |
| CP-BE-AUTH-010 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Registro POST /onboarding DEF-BE-001: body inválido debe responder 400/422 | passed |
| CP-BE-AUTH-011 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Registro POST /onboarding un usuario recién registrado inicia sesión con estado PENDING_VERIFICATION y sin acceso admin | passed |
| CP-BE-AUTH-012 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Login password incorrecta -> 401 | passed |
| CP-BE-AUTH-013 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Login DEF-BE-003: email inexistente debe dar 401 como la password incorrecta | passed |
| CP-BE-AUTH-014 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Login DEF-BE-001: login con body vacío debe dar 400/422 | passed |
| CP-BE-AUTH-015 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Login reutilizar un nonce no permite un segundo login | passed |
| CP-BE-AUTH-016 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Login el login emite cookies httpOnly accessToken y refreshToken | passed |
| CP-BE-AUTH-017 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Login el cliente Basic mobile también puede autenticar | passed |
| CP-BE-AUTH-018 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) /auth/scope refleja permisos reales por fixture admin: rol ADMIN y admin:all | passed |
| CP-BE-AUTH-019 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) /auth/scope refleja permisos reales por fixture cliente_a: sin roles ni permisos administrativos | passed |
| CP-BE-AUTH-020 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) /auth/scope refleja permisos reales por fixture compliance: rol COMPLIANCE con permisos legales y sin admin:all | passed |
| CP-BE-AUTH-021 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + Basic Auth) refresh válido devuelve un accessToken utilizable | passed |
| CP-BE-AUTH-022 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + Basic Auth) refresh con cookie basura -> 401 | passed |
| CP-BE-AUTH-023 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + Basic Auth) refresh sin cookie -> 401 | passed |
| CP-BE-AUTH-024 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + Basic Auth) refresh expirado (firmado con la clave real) -> 401 | passed |
| CP-BE-AUTH-025 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + Basic Auth) refresh firmado con otra clave -> 401 | passed |
| CP-BE-AUTH-026 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + Basic Auth) DEF-BE-004: el 401 de refresh debe llamarse "Unauthorized" en error.error | passed |
| CP-BE-AUTH-027 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + Basic Auth) DEF-BE-006: logout revoca el refresh; refresh posterior -> 401 en envelope uniforme | passed |
| CP-BE-AUTH-036 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + Basic Auth) DEF-BE-006: un segundo logout con el mismo refresh es idempotente (204) | passed |
| CP-BE-AUTH-037 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + Basic Auth) DEF-BE-006: logout solo revoca ese refresh; otra sesión del mismo usuario sigue válida | passed |
| CP-BE-AUTH-038 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Refresh token (cookie + Basic Auth) DEF-BE-006: logout sin cookie, con cookie basura o sin Basic Auth -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login public-key sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login nonce sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login login sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login onboarding sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login refresh-token sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login forgot-password sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login create-password sin Authorization -> 401 | passed |
| CP-BE-AUTH-028 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login change-expired-password sin Authorization -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login public-key con secret incorrecto -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login nonce con secret incorrecto -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login login con secret incorrecto -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login onboarding con secret incorrecto -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login refresh-token con secret incorrecto -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login forgot-password con secret incorrecto -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login create-password con secret incorrecto -> 401 | passed |
| CP-BE-AUTH-029 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login change-expired-password con secret incorrecto -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login public-key con clientId inexistente -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login nonce con clientId inexistente -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login login con clientId inexistente -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login onboarding con clientId inexistente -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login refresh-token con clientId inexistente -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login forgot-password con clientId inexistente -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login create-password con clientId inexistente -> 401 | passed |
| CP-BE-AUTH-030 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login change-expired-password con clientId inexistente -> 401 | passed |
| CP-BE-AUTH-031 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Basic Auth inválido o ausente en endpoints pre-login Authorization con formato Bearer en un endpoint Basic -> 401 | passed |
| CP-BE-AUTH-032 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización cliente_a: GET /admin/ai-disclosures -> 403 | passed |
| CP-BE-AUTH-032 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización cliente_a: GET /admin/audit-logs -> 403 | passed |
| CP-BE-AUTH-032 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización cliente_a: GET /users -> 403 | passed |
| CP-BE-AUTH-032 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización cliente_a: GET /admin/legal/document-versions -> 403 | passed |
| CP-BE-AUTH-032 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización cliente_a: POST /professionals/1/verify -> 403 | passed |
| CP-BE-AUTH-032 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización cliente_a: POST /professionals/1/suspend -> 403 | passed |
| CP-BE-AUTH-033 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización pro_aprobado sin permiso no puede verify/suspend de professionals (403) | passed |
| CP-BE-AUTH-033 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización compliance sin permiso no puede verify/suspend de professionals (403) | passed |
| CP-BE-AUTH-034 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Guards de autorización token ausente, malformado o de otra clave -> 401 en endpoint protegido | passed |
| CP-BE-AUTH-036 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance accede a GET /admin/legal/consents (200) | passed |
| CP-BE-AUTH-036 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance accede a GET /admin/legal/content-consents (200) | passed |
| CP-BE-AUTH-036 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance accede a GET /admin/legal/document-versions (200) | passed |
| CP-BE-AUTH-036 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance accede a GET /admin/legal/retention-policies (200) | passed |
| CP-BE-AUTH-037 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance recibe 403 en endpoint admin ajeno GET /users | passed |
| CP-BE-AUTH-037 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance recibe 403 en endpoint admin ajeno GET /admin/audit-logs | passed |
| CP-BE-AUTH-037 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE compliance recibe 403 en endpoint admin ajeno GET /admin/ai-disclosures | passed |
| CP-BE-AUTH-038 | `test/e2e-real/auth.e2e-real-spec.ts` | M1 Auth y sesión (e2e real) Rol COMPLIANCE cliente_a no accede a la auditoría de consentimientos (403) | passed |
| CP-BE-CAT-001 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías admin crea una categoría y aparece en el listado público (sin token) | passed |
| CP-BE-CAT-002 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías una categoría oculta (isVisible=false) no aparece en listados públicos ni por slug | passed |
| CP-BE-CAT-003 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías toggle-visibility oculta y vuelve a mostrar la categoría | passed |
| CP-BE-CAT-004 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías una categoría INACTIVE no aparece en el listado público | passed |
| CP-BE-CAT-005 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías admin actualiza una categoría (PATCH) y el cambio se refleja | passed |
| CP-BE-CAT-006 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías nombre duplicado -> 409 | passed |
| CP-BE-CAT-007 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías admin elimina una categoría sin relaciones: 204 y luego 404 | passed |
| CP-BE-CAT-008 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías subcategoría: se crea bajo un padre y aparece en /subcategories/:parentId; 3er nivel -> 400 | passed |
| CP-BE-CAT-009 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías mutaciones sin token -> 401; id inexistente -> 404 | passed |
| CP-BE-CAT-010 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías cliente sin permiso admin (403 esperado) DEF-BE-002: cliente_a NO debe poder crear una categoría | passed |
| CP-BE-CAT-011 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías cliente sin permiso admin (403 esperado) DEF-BE-002: cliente_a NO debe poder editar una categoría | passed |
| CP-BE-CAT-012 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías cliente sin permiso admin (403 esperado) DEF-BE-002: cliente_a NO debe poder ocultar una categoría | passed |
| CP-BE-CAT-013 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías cliente sin permiso admin (403 esperado) DEF-BE-002: cliente_a NO debe poder cambiar el estado de una categoría | passed |
| CP-BE-CAT-014 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías cliente sin permiso admin (403 esperado) DEF-BE-002: cliente_a NO debe poder borrar una categoría | passed |
| CP-BE-CAT-015 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías DEF-BE-001: GET /categories/abc debe dar 400/422 | passed |
| CP-BE-CAT-016 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías DEF-BE-008: GET /categories/:id de una categoría oculta debe dar 404 como slug/listados | passed |
| CP-BE-CAT-016 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías DEF-BE-008: el admin sí ve la categoría oculta o inactiva por id; la visible la ve cualquiera | passed |
| CP-BE-CAT-017 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Service types GET /service-types es público y devuelve solo tipos activos del seed | passed |
| CP-BE-CAT-018 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Países, monedas e idiomas (públicos, sin guard) GET /countries (sin token) lista Paraguay con paginación | passed |
| CP-BE-CAT-019 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Países, monedas e idiomas (públicos, sin guard) GET /countries/:id existente 200; inexistente 404 | passed |
| CP-BE-CAT-020 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Países, monedas e idiomas (públicos, sin guard) GET /currencies (sin token) incluye PYG sin decimales; /currencies/PYG 200; /ZZZ 404 | passed |
| CP-BE-CAT-021 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Países, monedas e idiomas (públicos, sin guard) GET /languages (sin token) incluye es y en; /languages/:id 200 y 404 | passed |
| CP-BE-CAT-022 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) ProfessionalDocumentTypes admin crea un tipo y un usuario autenticado lo ve en el listado | passed |
| CP-BE-CAT-023 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) ProfessionalDocumentTypes admin actualiza y desactiva un tipo (PATCH): deja de listarse | passed |
| CP-BE-CAT-024 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) ProfessionalDocumentTypes cliente_a recibe 403 al crear/editar; sin token 401; referenceId inexistente 404 | passed |
| CP-BE-CAT-025 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) ProfessionalDocumentTypes DEF-BE-010: código de tipo de documento duplicado debe dar 409 | passed |
| CP-BE-CAT-026 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) ProfessionalDocumentTypes DEF-BE-001: body inválido en alta de tipo de documento debe dar 400/422 | passed |
| CP-BE-CAT-027 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) TaxConfig / TipConfig sin fila -> fallback seguro GET /tax/config sin fila: impuesto deshabilitado, tasa 0 | passed |
| CP-BE-CAT-028 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) TaxConfig / TipConfig sin fila -> fallback seguro GET /tips/config sin fila: propinas habilitadas con 10/15/20, no obligatoria | passed |
| CP-BE-CAT-029 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) TaxConfig / TipConfig sin fila -> fallback seguro con una fila activa, /tax/config refleja la fila (y no el fallback) | passed |
| CP-BE-CAT-030 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) TaxConfig / TipConfig sin fila -> fallback seguro tax/tips config exigen autenticación (401 sin token) | passed |
| CP-BE-CAT-031 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Paginación: pageSize enorme DEF-BE-009: GET /countries?pageSize=100000 debe dar 400 (tope 100) | passed |
| CP-BE-CAT-032 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Paginación: pageSize enorme DEF-BE-009: GET /users?pageSize=100000 (admin) debe dar 400 (tope 100) | passed |
| CP-BE-CAT-033 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Paginación: pageSize enorme DEF-BE-001: pageSize inválido (-1 / abc) debe dar 400/422 | passed |
| CP-BE-CAT-034 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías: paginación admin y nombre vacío DEF-BE-012: GET /categories/all respeta page/pageSize y devuelve {data, pagination} | passed |
| CP-BE-CAT-035 | `test/e2e-real/catalogos.e2e-real-spec.ts` | M2 Catálogos (e2e real) Categorías: paginación admin y nombre vacío DEF-BE-013: POST /categories con name vacío o solo espacios -> 400 | passed |
| CP-BE-ERR-001 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 400 (onboarding con passwords distintas): envelope {success:false, error:{code,message,timestamp,path}} | passed |
| CP-BE-ERR-001 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 401 (endpoint protegido sin token): envelope {success:false, error:{code,message,timestamp,path}} | passed |
| CP-BE-ERR-001 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 403 (cliente en endpoint admin): envelope {success:false, error:{code,message,timestamp,path}} | passed |
| CP-BE-ERR-001 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 404 (categoría inexistente): envelope {success:false, error:{code,message,timestamp,path}} | passed |
| CP-BE-ERR-001 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 409 (onboarding con email duplicado): envelope {success:false, error:{code,message,timestamp,path}} | passed |
| CP-BE-ERR-007 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 401 (endpoint protegido sin token): error.error con el nombre HTTP | passed |
| CP-BE-ERR-007 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 403 (cliente en endpoint admin): error.error con el nombre HTTP | passed |
| CP-BE-ERR-007 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 404 (categoría inexistente): error.error con el nombre HTTP | passed |
| CP-BE-ERR-007 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) 409 (onboarding con email duplicado): error.error con el nombre HTTP | passed |
| CP-BE-ERR-008 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) DEF-BE-007: el 400 debe incluir error.error "Bad Request" como el resto | passed |
| CP-BE-ERR-009 | `test/e2e-real/error-contract.e2e-real-spec.ts` | Contrato de error uniforme (e2e real) DEF-BE-001: un body inválido debe usar el mismo envelope de error | passed |
| CP-BE-MKT-001 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz el cliente publica una solicitud: queda PENDING, sin profesional, con UUID público | passed |
| CP-BE-MKT-002 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz oferta del profesional -> el cliente la acepta -> ACCEPTED con el profesional asignado y la oferta ACCEPTED | passed |
| CP-BE-MKT-003 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz start (IN_PROGRESS) y complete (COMPLETED) por el profesional asignado, con startedAt/completedAt y finalAmount | passed |
| CP-BE-MKT-004 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz aceptación directa del profesional (POST /services/:id/accept) deja ACCEPTED con él asignado | passed |
| CP-BE-MKT-005 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz rechazar una oferta la deja REJECTED y el servicio sigue PENDING y abierto a otras ofertas | passed |
| CP-BE-MKT-040 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz DEF-BE-027 (descartado): el motivo al rechazar una oferta es opcional; sin motivo, motivo vacio o con motivo -> 200 REJECTED | passed |
| CP-BE-MKT-006 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz al aceptar una oferta, las demás ofertas pendientes pasan a REJECTED | passed |
| CP-BE-MKT-007 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Ciclo de vida feliz el profesional ve el servicio asignado en my-services?role=professional y el cliente en role=client | passed |
| CP-BE-MKT-008 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Cancelación el cliente cancela un servicio PENDING: CANCELLED con motivo y cancelledAt | passed |
| CP-BE-MKT-009 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Cancelación el cliente y el profesional asignado pueden cancelar un servicio ACCEPTED | passed |
| CP-BE-MKT-010 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Cancelación cancelar sin motivo -> 400; un tercero (cliente_b, otro profesional) -> 403 y el servicio no cambia | passed |
| CP-BE-MKT-011 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Cancelación DEF-BE-019: no se puede cancelar un servicio IN_PROGRESS, COMPLETED ni CANCELLED: 409 con envelope uniforme | passed |
| CP-BE-MKT-012 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas DEF-BE-019: completar sin iniciar -> 409 con envelope uniforme | passed |
| CP-BE-MKT-013 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas DEF-BE-019: iniciar un servicio ya iniciado, o aceptar uno no PENDING -> 409 | passed |
| CP-BE-MKT-014 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas iniciar un servicio PENDING (sin profesional asignado) -> 403/409, nunca avanza | passed |
| CP-BE-MKT-015 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas DEF-BE-019: enviar una oferta a un servicio que ya no está PENDING -> 409 | passed |
| CP-BE-MKT-016 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas DEF-BE-019: la oferta duplicada del mismo profesional -> 409 | passed |
| CP-BE-MKT-017 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas DEF-BE-020: una oferta ya aceptada no se puede rechazar después (la oferta y el servicio no quedan incoherentes) | passed |
| CP-BE-MKT-018 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas responder una oferta con un estado distinto de ACCEPTED/REJECTED -> 400 y no la modifica | passed |
| CP-BE-MKT-019 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas DEF-BE-019: PUT /services/:id: el dueño edita en PENDING; fuera de PENDING/ACCEPTED -> 409 | passed |
| CP-BE-MKT-020 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas ids inexistentes o mal formados -> 404 / 400 con envelope uniforme | passed |
| CP-BE-MKT-021 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Transiciones inválidas crear una solicitud con datos inválidos (sin título, coordenadas fuera de rango, categoría inexistente) -> 400/404 | passed |
| CP-BE-MKT-022 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Concurrencia: exactamente un ganador, el otro recibe 409 (x20) dos profesionales aceptan el mismo servicio en paralelo: 20/20 con un solo 2xx y un 409 | passed |
| CP-BE-MKT-023 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Concurrencia: exactamente un ganador, el otro recibe 409 (x20) el mismo profesional acepta dos veces en paralelo: 20/20 con un solo 2xx y un 409 | passed |
| CP-BE-MKT-024 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Concurrencia: exactamente un ganador, el otro recibe 409 (x20) el cliente acepta dos ofertas distintas en paralelo: 20/20 con un solo 200 y un 409, y una sola oferta ACCEPTED | passed |
| CP-BE-MKT-025 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) DEF-BE-021: cliente_b no puede ver el detalle de un servicio de cliente_a (403/404) | passed |
| CP-BE-MKT-026 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) DEF-BE-021: cliente_b no puede listar las ofertas de un servicio de cliente_a | passed |
| CP-BE-MKT-027 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) cliente_b no puede editar, cancelar ni responder ofertas de un servicio de cliente_a; el servicio no cambia | passed |
| CP-BE-MKT-028 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) my-services de cliente_b no incluye servicios de cliente_a | passed |
| CP-BE-MKT-029 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) un profesional no asignado no puede iniciar ni completar (403) y el estado no cambia | passed |
| CP-BE-MKT-030 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) un usuario sin perfil profesional no puede aceptar ni ofertar (403) | passed |
| CP-BE-MKT-031 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) DEF-BE-022: un profesional PENDING o SUSPENDIDO no puede aceptar ni ofertar (403) | passed |
| CP-BE-MKT-032 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) DEF-BE-021: GET /services (listado) no expone servicios ajenos a un cliente sin perfil profesional | passed |
| CP-BE-MKT-033 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) un profesional ve los servicios PENDING del marketplace (listado) y admin ve todo | passed |
| CP-BE-MKT-034 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Autorización (IDOR y roles) el profesional que ofertó no puede responder su propia oferta (solo el cliente dueño) | passed |
| CP-BE-MKT-035 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Alcance de /locations según el estado del servicio el cliente no ve la posición exacta del profesional mientras el servicio está PENDING; el propio profesional y admin sí | passed |
| CP-BE-MKT-036 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Alcance de /locations según el estado del servicio ACCEPTED e IN_PROGRESS autorizan al cliente del servicio; COMPLETED revoca; un tercero nunca | passed |
| CP-BE-MKT-037 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Alcance de /locations según el estado del servicio CANCELLED también revoca el acceso a la posición exacta | passed |
| CP-BE-MKT-038 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Alcance de /locations según el estado del servicio sin JWT /locations/professional/:id -> 401 | passed |
| CP-BE-MKT-039 | `test/e2e-real/marketplace.e2e-real-spec.ts` | M4 Marketplace (e2e real) Alcance de /locations según el estado del servicio DEF-BE-030: un profesional suspendido a mitad de servicio sigue visible (id y referenceId) para su cliente con servicio ACCEPTED/IN_PROGRESS; terceros y quien perdio el vinculo reciben 404 | passed |
| CP-BE-ONB-001 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals un usuario registrado se postula y queda PENDING, no disponible | passed |
| CP-BE-ONB-002 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals DEF-BE-015: la doble postulación (USER_ALREADY_PROFESSIONAL) debe responder 409 | passed |
| CP-BE-ONB-003 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals una categoría inexistente se rechaza con 400 y mensaje claro | passed |
| CP-BE-ONB-004 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals body inválido (sin categoryId, tarifa negativa, descripción vacía) -> 400 con detalle por campo | passed |
| CP-BE-ONB-005 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals sin JWT -> 401 | passed |
| CP-BE-ONB-006 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Postulación POST /professionals un usuario sin perfil profesional recibe 404 en GET /professionals/me | passed |
| CP-BE-ONB-034 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Visibilidad pública de postulantes DEF-BE-023: un cliente no puede ver el perfil de un postulante PENDING (por id ni por referenceId) | passed |
| CP-BE-ONB-035 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Visibilidad pública: listados de postulantes DEF-BE-023: el listado, la búsqueda por skills y los cercanos no devuelven postulantes PENDING a un cliente | passed |
| CP-BE-ONB-036 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Visibilidad pública: listados de postulantes DEF-BE-023: admin ve al postulante PENDING (lista, id, referenceId, services, stats) y el propio profesional se ve a sí mismo | passed |
| CP-BE-ONB-037 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Visibilidad pública: listados de postulantes DEF-BE-023: un profesional APPROVED sí es visible para el cliente; REJECTED y SUSPENDED dejan de serlo (id, referenceId y listado) | passed |
| CP-BE-ONB-007 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Consentimiento previo a subir documentos DEF-BE-014: las versiones legales activas aparecen como pendientes para un usuario nuevo | passed |
| CP-BE-ONB-008 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Consentimiento previo a subir documentos sin DATA_PROCESSING_CONSENT subir un documento da 403 CONSENT_REQUIRED; tras aceptarlo funciona | passed |
| CP-BE-ONB-009 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Consentimiento previo a subir documentos aceptar dos veces la misma versión -> 409 y deja de figurar como pendiente | passed |
| CP-BE-ONB-010 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión el listado propio muestra cada tipo aplicable sin documento al inicio | passed |
| CP-BE-ONB-011 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión la subida llega a MinIO: el URL presignado devuelve los mismos bytes | passed |
| CP-BE-ONB-012 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión rechaza archivo inválido: tipo no permitido, > 5 MB, sin archivo, tipo de documento desconocido o UUID inválido | passed |
| CP-BE-ONB-013 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión un usuario sin perfil profesional (con consentimiento) no puede subir documentos: 4xx, nunca 500 | passed |
| CP-BE-ONB-014 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión la cola de admin lista el documento PENDING con filtros y un usuario común recibe 403 | passed |
| CP-BE-ONB-015 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión rechazar sin motivo -> 400 con el campo rejectionReason y el documento sigue PENDING | passed |
| CP-BE-ONB-031 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión DEF-BE-016: rechazar con motivo vacío o solo espacios debe dar 400 y no cambiar el estado | passed |
| CP-BE-ONB-016 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión un usuario común no puede revisar (403); estado inválido 400, inexistente 404 y doble revisión 409 | passed |
| CP-BE-ONB-017 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión el rechazo con motivo se refleja en el listado propio y no verifica al profesional | passed |
| CP-BE-ONB-018 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión requiredDocumentsVerified se recalcula tras cada revisión: false con 1 de N aprobados, true con todos, estable al rechazar uno no requerido | passed |
| CP-BE-ONB-019 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión el endpoint público solo muestra documentos APROBADOS de tipos visibles al cliente | passed |
| CP-BE-ONB-020 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Documentos: subida real a MinIO, listado, cola y revisión expiración: el job vence el documento aprobado y recalcula requiredDocumentsVerified (run() invocado directo) | passed |
| CP-BE-ONB-021 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales sin permiso (cliente, el propio profesional postulado) verify y suspend -> 403 y el estado no cambia | passed |
| CP-BE-ONB-022 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales admin verifica: APPROVED + VERIFIED; admin rechaza: REJECTED; id inexistente 404; sin JWT 401 | passed |
| CP-BE-ONB-023 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales suspender exige motivo (400) y deja SUSPENDED/isActive=false | passed |
| CP-BE-ONB-038 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales DEF-BE-028: verify sobre un SUSPENDED o APPROVED responde 409 con envelope y no cambia el estado; sobre REJECTED sí (re-revision) | passed |
| CP-BE-ONB-039 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales DEF-BE-029: suspend sobre un SUSPENDED (o PENDING/REJECTED) responde 409 y conserva el motivo original | passed |
| CP-BE-ONB-032 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales DEF-BE-017: suspender con motivo solo espacios debe dar 400 y no suspender | passed |
| CP-BE-ONB-024 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales DEF-BE-018: GET /locations/nearby no debe dar 500 y un profesional suspendido desaparece de /locations/nearby y de la lista de disponibles | passed |
| CP-BE-ONB-040 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales reactivate: SUSPENDED -> APPROVED con motivo; vuelve a ser visible y queda como un APPROVED normal (isActive, no disponible hasta re-marcarse) | passed |
| CP-BE-ONB-041 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales reactivate sobre PENDING, REJECTED, APPROVED o ya reactivado -> 409 con envelope y no cambia el estado ni el motivo | passed |
| CP-BE-ONB-042 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales reactivate exige motivo (400 si falta, vacío o solo espacios), permiso (403), JWT (401) y existencia (404) | passed |
| CP-BE-ONB-044 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales auditoría: verify, suspend y reactivate registran actor (referenceId), estado anterior/nuevo, motivo, IP y user-agent en audit_logs | passed |
| CP-BE-ONB-045 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales rechazar exige motivo (400 si falta o está en blanco); verify sin nota no arrastra el motivo previo | passed |
| CP-BE-ONB-046 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales status-history: lista paginada de transiciones (más reciente primero) con actor, de->a, motivo, fecha, IP y user-agent | passed |
| CP-BE-ONB-047 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales status-history: pageSize > 100 -> 400, sin permiso 403, sin JWT 401, inexistente 404; una actualización sin cambio de estado no genera entrada | passed |
| CP-BE-ONB-043 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) verify / suspend de profesionales reactivate con la cuenta del usuario no ACTIVE (bloqueada) -> 409 y sigue SUSPENDED | passed |
| CP-BE-ONB-025 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos subir al portafolio exige IMAGE_USAGE_CONSENT (403 CONSENT_REQUIRED) y con él queda PENDING y visible | passed |
| CP-BE-ONB-026 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos rechaza archivos que no son imagen (PDF) con 400 | passed |
| CP-BE-ONB-027 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos PENDING no aparece en el endpoint público; aprobado sí; ocultar (isVisible:false) lo saca; mostrar lo devuelve | passed |
| CP-BE-ONB-028 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos reordenar por sortOrder cambia el orden del listado propio y del público | passed |
| CP-BE-ONB-029 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos borrar quita el item del listado propio y del público; ajeno -> 403; ya borrado -> 404 | passed |
| CP-BE-ONB-033 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos DEF-BE-016: rechazar un item de portafolio con motivo vacío o solo espacios -> 400 y sigue PENDING | passed |
| CP-BE-ONB-030 | `test/e2e-real/onboarding-profesional.e2e-real-spec.ts` | M3 Onboarding profesional (e2e real) Portafolio de trabajos la revisión de portafolio exige permiso y motivo al rechazar; un item rechazado no es público ni re-revisable | passed |
| CP-BE-PAY-001 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago alta, listado y detalle del método: pertenece al usuario y no se mezcla con otro usuario | passed |
| CP-BE-PAY-002 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago validación del alta: sin nombre, tipo o proveedor inválidos -> 400 | passed |
| CP-BE-PAY-003 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago cambiar el default deja un único default; el listado lo devuelve primero | passed |
| CP-BE-PAY-004 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago DEF-BE-044: baja de un método: 204 y deja de listarse; no se puede borrar el último activo (400); ajeno -> 404 | passed |
| CP-BE-PAY-005 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago un usuario no puede editar el método de otro (404) y la edición de nombre se refleja | passed |
| CP-BE-PAY-006 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago DEF-BE-033: dos altas simultáneas con isDefault=true dejan un único default (x20) | passed |
| CP-BE-PAY-007 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago DEF-BE-045: dos "set default" simultáneos sobre métodos distintos dejan un único default (x20) | passed |
| CP-BE-PAY-008 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Métodos de pago DEF-BE-044: dos altas simultáneas dejan ambos métodos activos; dos bajas simultáneas nunca dejan 0 activos (x20) | passed |
| CP-BE-PAY-009 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago pagar un servicio COMPLETED: 201 PENDING con montos coherentes (total = amount + fees + impuesto) | passed |
| CP-BE-PAY-054 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago DEF-BE-051: la comisión de plataforma (seed 5 = 5 %) sobre 100.000 es 5.000 y el total = amount + fee + 5.000 + tax | passed |
| CP-BE-PAY-010 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago DEF-BE-034: pagar un servicio PENDING (no completado) -> 409 y no se crea el pago | passed |
| CP-BE-PAY-011 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago validación: monto 0/negativo, UUID inválido, servicio o profesional inexistente -> 400/404 | passed |
| CP-BE-PAY-012 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago doble submit secuencial del mismo pago -> el segundo se rechaza (400) y queda un solo pago | passed |
| CP-BE-PAY-013 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago DEF-BE-035: doble submit simultáneo del mismo pago (no existe idempotency key) crea un solo cargo (x20) | passed |
| CP-BE-PAY-014 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago DEF-BE-036: nadie puede pagar el servicio de otro ni con un profesional que no lo prestó (403/400) | passed |
| CP-BE-PAY-015 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago DEF-BE-048: método guardado vencido -> 400 PAYMENT_METHOD_EXPIRED; tarjeta suelta vencida también; sin sesión -> 401 | passed |
| CP-BE-PAY-016 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Alta de pago cancelar: el dueño cancela un PENDING (200 CANCELLED); otro usuario 403; ya cancelado -> 400 | passed |
| CP-BE-PAY-017 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Autorización (IDOR, dueño vs admin) GET /payments/:id: el dueño y admin lo ven; otro usuario 403/404; sin JWT 401; inexistente 404 | passed |
| CP-BE-PAY-018 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Autorización (IDOR, dueño vs admin) /payments/me solo devuelve lo propio; GET /payments (global), summary, trends y export exigen permiso de auditoría | passed |
| CP-BE-PAY-019 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Autorización (IDOR, dueño vs admin) DEF-BE-037: PUT /payments/:id por un usuario que no es el dueño -> 403 y el pago no cambia | passed |
| CP-BE-PAY-053 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Inmutabilidad del dinero de un pago DEF-BE-050: editar amount, fee, total o moneda de un pago -> 409 PAYMENT_AMOUNT_IMMUTABLE y el pago no cambia; description sí se edita | passed |
| CP-BE-PAY-020 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos reembolsos parciales consecutivos hasta el total: PARTIAL_REFUNDED y al agotar REFUNDED; uno más -> 400 | passed |
| CP-BE-PAY-021 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos un reembolso por encima del total (o del saldo) -> 400 y no se modifica nada | passed |
| CP-BE-PAY-022 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos reembolso con monto inválido (0, negativo) o motivo inválido -> 400; pago PENDING no reembolsable -> 400; inexistente 404 | passed |
| CP-BE-PAY-023 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos un cliente sin permiso de auditoría no puede reembolsar (403), ni siquiera su propio pago | passed |
| CP-BE-PAY-024 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos DEF-BE-038: el staff (payments.audit:read) puede reembolsar el pago de un cliente | passed |
| CP-BE-PAY-025 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos reembolsos concurrentes que juntos superan el total: nunca se reembolsa de más (x20) | passed |
| CP-BE-PAY-026 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Reembolsos reembolsos concurrentes que suman exactamente el total terminan REFUNDED con el total exacto (x20) | passed |
| CP-BE-PAY-027 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones promo válida: validar da el descuento correcto y aplicar registra el uso (currentUsage + 1) y deja el monto final | passed |
| CP-BE-PAY-028 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones promo vencida, futura, inactiva o inexistente: validar -> isValid=false y aplicar -> success=false sin consumir cupo | passed |
| CP-BE-PAY-029 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones promo sin cupo (maxUsage agotado) no es válida; con monto mínimo no alcanzado tampoco | passed |
| CP-BE-PAY-030 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones promo restringida a otro usuario o a otro tipo de usuario no es válida | passed |
| CP-BE-PAY-031 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones la misma promo dos veces por el mismo usuario (maxUsagePerUser=1): la segunda no aplica | passed |
| CP-BE-PAY-032 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-039: la misma promo aplicada dos veces en paralelo por el mismo usuario se consume una sola vez (x20) | passed |
| CP-BE-PAY-033 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones cupo global de 1 con dos usuarios en paralelo: exactamente uno gana y currentUsage nunca pasa de maxUsage (x20) | passed |
| CP-BE-PAY-034 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones redondeo: porcentaje con decimales se redondea a 2 decimales; el monto fijo no supera el monto y FREE_SERVICE da 100% | passed |
| CP-BE-PAY-035 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones el listado público /promotions/active solo trae promos vigentes (no vencidas ni inactivas) | passed |
| CP-BE-PAY-036 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-040: un usuario común no puede crear, editar ni desactivar promociones (403) | passed |
| CP-BE-PAY-037 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-041: el staff puede crear una promoción por API (el DTO y el modelo coinciden) | passed |
| CP-BE-PAY-038 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-049: las reglas del DTO se persisten y GET /promotions/:id las devuelve (categorías, servicios, primera compra, solo clientes) | passed |
| CP-BE-PAY-055 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-049: una categoría inexistente o isClientOnly + isProfessionalOnly se rechazan con 400 y no se crea la promo | passed |
| CP-BE-PAY-056 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-049: promo de categoría: sin serviceId -> inválida; servicio de otra categoría -> inválida; de la categoría -> válida | passed |
| CP-BE-PAY-057 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-049: promo de servicios específicos: solo aplica a esos servicios | passed |
| CP-BE-PAY-058 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-049: isClientOnly excluye al profesional aprobado; isProfessionalOnly lo exige (y excluye al cliente) | passed |
| CP-BE-PAY-059 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Promociones DEF-BE-049: isFirstTimeOnly vale para quien no compró ni usó promos; deja de valer tras un pago completado | passed |
| CP-BE-PAY-039 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Propinas propina PERCENTAGE: el monto se calcula server-side sobre el amount y queda en el pago | passed |
| CP-BE-PAY-040 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Propinas propina FREE con monto libre: 201; FIXED sin UI también se acepta por API (se documenta); duplicada -> 400 | passed |
| CP-BE-PAY-041 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Propinas validación de propina: porcentaje 0 o >100, monto 0, modo inválido -> 400; pago PENDING no elegible -> 400; ajeno -> 403 | passed |
| CP-BE-PAY-042 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Propinas DEF-BE-042: dos propinas simultáneas sobre el mismo pago: una 201 y la otra 4xx (nunca 500) (x20) | passed |
| CP-BE-PAY-043 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Propinas DEF-BE-043: GET /payments/:id/tip de un pago ajeno -> 403/404 | passed |
| CP-BE-PAY-044 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Propinas GET /tips/config devuelve la configuración con porcentajes sugeridos | passed |
| CP-BE-PAY-045 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago abrir una disputa: el cliente (y el profesional) del pago; queda OPEN; un tercero 403; pago PENDING 400; duplicada 409 | passed |
| CP-BE-PAY-046 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago IDOR: listar disputas del pago solo para las partes y staff; un tercero 403; el pro de otro pago 403 | passed |
| CP-BE-PAY-047 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago transiciones: OPEN -> claim (UNDER_REVIEW) -> resolve NO_REFUND (REJECTED, improcedente); doble claim/resolve 409; retirar tras claim: ver DEF-BE-046 | passed |
| CP-BE-PAY-048 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago DEF-BE-046: retirar: solo quien la abrió (otro 403); OPEN -> WITHDRAWN; la disputa de otro pago por la URL -> 404; permite abrir otra | passed |
| CP-BE-PAY-049 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago resolver con reembolso: FULL/PARTIAL exigen refundAmount (400); PARTIAL mueve el pago a PARTIAL_REFUNDED con trazabilidad | passed |
| CP-BE-PAY-050 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago resolver con un reembolso mayor al saldo falla (400) y la disputa NO queda resuelta (atomicidad) | passed |
| CP-BE-PAY-051 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago DEF-BE-047: dos disputas abiertas en paralelo sobre el mismo pago: una 201 y una 409 (x20) | passed |
| CP-BE-PAY-052 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Disputas de pago la cola de staff /admin/disputes lista con paginación y filtra por estado; un cliente común 403 | passed |
| CP-BE-PAY-060 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-058: un amount distinto al del servicio -> 409 PAYMENT_AMOUNT_MISMATCH con expectedAmount y no se crea el pago | passed |
| CP-BE-PAY-061 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-058: sin amount (o con el correcto) el servidor cobra el precio acordado y respeta la comisión (5 %) | passed |
| CP-BE-PAY-062 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-058: con promotionCode aplicado el servidor descuenta; el amount sin descuento se rechaza y el pago queda inmutable | passed |
| CP-BE-PAY-063 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-058: promotionCode sin haberse aplicado a ese servicio (o aplicado por otro usuario) -> 409 PAYMENT_PROMOTION_NOT_APPLICABLE | passed |
| CP-BE-PAY-064 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-058: un servicio sin ningún monto acordado -> 409 SERVICE_AMOUNT_UNKNOWN | passed |
| CP-BE-PAY-065 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-055: tras un pago FAILED o CANCELLED se puede crear uno nuevo; con PENDING/COMPLETED sigue el 400 | passed |
| CP-BE-PAY-066 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-055: dos reintentos simultáneos tras un pago FAILED crean exactamente un pago nuevo (x20) | passed |
| CP-BE-PAY-067 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-057: details de un método de pago inválidos -> 400; PAN completo y CVV no se aceptan; last4/brand/vencimiento sí | passed |
| CP-BE-PAY-068 | `test/e2e-real/pagos-promos.e2e-real-spec.ts` | M6 Pagos y promos (e2e real) Monto del servidor, reintento y validaciones (DEF-BE-055/057/058/060) DEF-BE-060: el OpenAPI documenta el schema de la cola de reembolsos manuales pendientes | passed |
| CP-BE-GW-040 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) checkout-session: el dueño obtiene {integrityToken, sessionId, expirationDate, checkoutFormAction, checkoutOrigin} y se guarda sessionId + provider | passed |
| CP-BE-GW-041 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) checkout-session: pago ajeno 403, inexistente 404, sin sesión 401, no PENDING 409 PAYMENT_NOT_PENDING | passed |
| CP-BE-GW-042 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) página embed fake: HTML con Aprobar/Rechazar, embebible por el frontend (sin X-Frame-Options, frame-ancestors del targetOrigin); GET y POST de form; token inválido 400 | passed |
| CP-BE-GW-043 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) flujo completo: Aprobar -> postMessage payment.success con receiptData -> callback verificado -> COMPLETED; propina y reembolso habilitados; comprobante por email | passed |
| CP-BE-GW-044 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) Rechazar -> payment.failed -> FAILED con failureReason; el pago ya no admite otra sesión | passed |
| CP-BE-GW-045 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) callback duplicado (x20 en paralelo): el pago se confirma una sola vez y nada cambia después | passed |
| CP-BE-GW-046 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) callback con monto distinto al del pago: responde 200 pero NO confirma (queda PENDING) | passed |
| CP-BE-GW-047 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) callback de un pago inexistente, ajeno a la pasarela, de provider desconocido o sin referencia: 200 sin efectos y sin JWT | passed |
| CP-BE-GW-048 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) un callback que afirma APPROVED para un pago cuya sesión sigue en proceso no lo confirma (el body no es confiable) | passed |
| CP-BE-GW-049 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) GET /payments/:id/status: dueño y staff; ajeno 403; inexistente 404; sin sesión 401 | passed |
| CP-BE-GW-050 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) el polling de status verifica contra la pasarela aunque el callback nunca llegue (dev sin URL pública) | passed |
| CP-BE-GW-051 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) conciliación: POST /admin/payments/reconcile confirma los PENDING con sesión cuyo callback se perdió; solo admin | passed |
| CP-BE-GW-052 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) reembolso total primero y dentro de la ventana -> method GATEWAY COMPLETED; un segundo reembolso ya no hay saldo (400) | passed |
| CP-BE-GW-053 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) reembolso parcial -> MANUAL PROVIDER_NO_PARTIAL (PENDING_MANUAL); el siguiente -> PROVIDER_NO_MULTIPLE; nunca se supera el total | passed |
| CP-BE-GW-054 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) reembolso total fuera de la ventana de 24 h -> MANUAL OUTSIDE_REFUND_WINDOW | passed |
| CP-BE-GW-055 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) confirmación manual: staff con nota -> COMPLETED con autor y fecha; doble confirmación 409; nota corta 400; sin permiso 403; aparece en la cola mientras está pendiente | passed |
| CP-BE-GW-056 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) reembolsos concurrentes sobre un pago con pasarela: nunca se reembolsa de más (x20) | passed |
| CP-BE-GW-057 | `test/e2e-real/pasarela.e2e-real-spec.ts` | Pasarela de pagos agnóstica (fake, e2e real) pasarela no configurada -> 503 PAYMENT_GATEWAY_NOT_CONFIGURED; con otro provider las rutas fake no existen (404) | passed |
| CP-BE-BUD-001 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Catálogo de materiales el catálogo de materiales lista ítems y requiere sesión | passed |
| CP-BE-BUD-002 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Catálogo de materiales admin da de alta un ítem de catálogo, un cliente común no puede (403) y el ítem aparece en el listado | passed |
| CP-BE-BUD-003 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Presupuesto multi-opción el pro arma un presupuesto de 2 opciones: totalPrice recalculado server-side y el cliente las compara | passed |
| CP-BE-BUD-004 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Presupuesto multi-opción el cliente elige una opción: queda isSelected, el servicio ACCEPTED con el pro y las demás sin seleccionar | passed |
| CP-BE-BUD-005 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Presupuesto multi-opción reemplazar el presupuesto antes de elegir sustituye el set completo; sobre el máximo de la categoría -> 400 | passed |
| CP-BE-BUD-006 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Presupuesto multi-opción validación del presupuesto: sin opciones, sin ítems, cantidad 0, precio negativo, catálogo inexistente -> 400 | passed |
| CP-BE-BUD-007 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Presupuesto multi-opción un ítem referenciando el catálogo se acepta y el precio unitario puede diferir del sugerido | passed |
| CP-BE-BUD-008 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Presupuesto multi-opción redondeo: cantidades decimales con total a 2 decimales (subtotal = qty x unitPrice redondeado) | passed |
| CP-BE-BUD-009 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) finalAmount al completar sin tarifa por hora, finalAmount es el totalPrice de la opción elegida | passed |
| CP-BE-BUD-010 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) finalAmount al completar con tarifa por hora, finalAmount sale de horas reales x tarifa (no del presupuesto) | passed |
| CP-BE-BUD-011 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Elegir: exactamente una gana elegir la misma opción dos veces o dos opciones distintas en secuencia -> la segunda 409 | passed |
| CP-BE-BUD-012 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Elegir: exactamente una gana dos selecciones de la misma opción en paralelo: 20/20 un solo 200 y un 409 | passed |
| CP-BE-BUD-013 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Elegir: exactamente una gana dos opciones distintas en paralelo: 20/20 un solo 200 y un 409, una sola opción isSelected | passed |
| CP-BE-BUD-014 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Elegir: exactamente una gana DEF-BE-032: elegir una opción de una oferta ya RECHAZADA por el cliente no debe aceptar el servicio | passed |
| CP-BE-BUD-015 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Elegir: exactamente una gana el presupuesto no se reemplaza una vez aceptada la oferta (400/409) ni por un pro ajeno (403) | passed |
| CP-BE-BUD-016 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) IDOR del presupuesto otro cliente u otro pro no ven las opciones (403) ni eligen (403); nada cambia | passed |
| CP-BE-BUD-017 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) IDOR del presupuesto opción inexistente o de otra oferta -> 404; id mal formado -> 400; sin JWT -> 401 | passed |
| CP-BE-CTR-001 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado generar contrato sobre una opción NO elegida -> 400; por quien no es el cliente -> 403; inexistente -> 404 | passed |
| CP-BE-CTR-002 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado contrato desde la opción elegida: PENDING_CLIENT_SIGNATURE con snapshot congelado del presupuesto | passed |
| CP-BE-CTR-003 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado generar dos veces en paralelo (x20) devuelve el mismo contrato: uno solo por opción | passed |
| CP-BE-CTR-004 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado firma secuencial: cliente (PENDING_PROFESSIONAL_SIGNATURE) y luego pro (SIGNED) con PDF disponible | passed |
| CP-BE-CTR-005 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado firma fuera de orden: el pro antes que el cliente -> 409; repetida -> 409; sin aceptar -> 400 | passed |
| CP-BE-CTR-006 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado firma por un tercero (otro cliente u otro pro) -> 403 y el contrato no cambia; inexistente -> 404 | passed |
| CP-BE-CTR-007 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado doble firma simultánea de cada parte: 20/20 un 201 y un 409, y el contrato termina SIGNED | passed |
| CP-BE-CTR-008 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado el PDF antes de estar SIGNED no se entrega (403), y un tercero tampoco | passed |
| CP-BE-CTR-009 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado el PDF firmado se descarga (application/pdf, > 0 bytes, %PDF) y contiene los datos del servicio | passed |
| CP-BE-CTR-010 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado el contrato firmado es inmutable: sin rutas de edición, no se re-firma y el presupuesto no se reemplaza | passed |
| CP-BE-CTR-011 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado DRAFT y CANCELLED existen en el enum pero ningún endpoint los produce: el contrato nace PENDING_CLIENT_SIGNATURE | passed |
| CP-BE-CTR-012 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Contrato desde el presupuesto aceptado admin/contracts: el staff lista y un cliente común recibe 403 | passed |
| CP-BE-BUD-018 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Defectos de la ola W3b (DEF-BE-053/054/056) DEF-BE-053: el profesional que ofertó lista SU oferta (200) y no ve las de otros; un tercero sin perfil 403 | passed |
| CP-BE-BUD-019 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Defectos de la ola W3b (DEF-BE-053/054/056) DEF-BE-054: la oferta trae professional.user con nombre y apellido, sin email ni teléfono | passed |
| CP-BE-CTR-013 | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` | M5 Presupuesto + Contrato (e2e real) Defectos de la ola W3b (DEF-BE-053/054/056) DEF-BE-056: GET /contracts incluye serviceReferenceId del servicio de cada contrato | passed |
| CP-BE-AUTH-001 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real healthcheck (version-neutral): Postgres, Mongo y Redis reales en up | passed |
| CP-BE-AUTH-002 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real GET /auth/public-key devuelve el PEM publico generado para el E2E | passed |
| CP-BE-AUTH-003 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real Basic Auth invalido -> 401 | passed |
| CP-BE-AUTH-004 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real nonce + RSA -> login admin -> /auth/scope | passed |
| CP-BE-AUTH-005 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real endpoint protegido sin token -> 401 | passed |
| CP-BE-AUTH-006 | `test/e2e-real/smoke.e2e-real-spec.ts` | Smoke E2E real usuario sin permiso -> 403 en endpoint de staff | passed |
| CP-BE-UPL-001 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Documentos de identidad del profesional DEF-BE-024: cliente_b no puede obtener el URL presignado de un documento de un profesional ni descargar sus bytes | passed |
| CP-BE-UPL-002 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Documentos de identidad del profesional DEF-BE-024: otro profesional tampoco puede; el dueño y el admin sí, con los mismos bytes | passed |
| CP-BE-UPL-003 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Documentos de identidad del profesional DEF-BE-024: un documento aprobado y visible al cliente lo ve cualquier autenticado; uno aprobado no visible, no | passed |
| CP-BE-UPL-004 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Documentos de identidad del profesional DEF-BE-024: GET /uploads/info/:filename aplica la misma regla | passed |
| CP-BE-UPL-005 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Portafolio DEF-BE-024: una foto PENDING u oculta (isVisible:false) solo la ven el dueño y el admin | passed |
| CP-BE-UPL-006 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Portafolio una foto aprobada y visible la ve cualquier usuario autenticado y los bytes se descargan | passed |
| CP-BE-UPL-007 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Avatar, claves no referenciadas, TTL y sin JWT el avatar de un usuario lo ve cualquier autenticado | passed |
| CP-BE-UPL-008 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Avatar, claves no referenciadas, TTL y sin JWT DEF-BE-024: una key que ninguna fila referencia (inventada o recién subida sin guardar) -> 404 | passed |
| CP-BE-UPL-009 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Avatar, claves no referenciadas, TTL y sin JWT DEF-BE-024: el URL presignado expira en 5 minutos como máximo | passed |
| CP-BE-UPL-010 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Avatar, claves no referenciadas, TTL y sin JWT sin JWT o sin key -> 401 / 400 | passed |
| CP-BE-UPL-011 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Fotos de servicio y de bitácora DEF-BE-024: la foto de un servicio PENDING la ven el cliente, un profesional aprobado y el admin; no un tercero | passed |
| CP-BE-UPL-012 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Fotos de servicio y de bitácora DEF-BE-024: tras asignarse, la foto del servicio y las de la bitácora solo las ven el cliente, el profesional asignado y el admin | passed |
| CP-BE-UPL-013 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Fotos de servicio y de bitácora DEF-BE-024: adjuntar la key de un documento ajeno a una entrada de bitácora no da acceso a ese documento | passed |
| CP-BE-UPL-014 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Borrado de archivos DEF-BE-025: cliente_b no puede borrar un documento ajeno (403) y el archivo sigue ahí | passed |
| CP-BE-UPL-015 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Borrado de archivos DEF-BE-025: borrar una key no referenciada -> 404 | passed |
| CP-BE-UPL-016 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Borrado de archivos el dueño y el admin pueden borrar el archivo | passed |
| CP-BE-UPL-017 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Auditoría de IDOR en /services/:id/progress y /budget-options (regresión) bitácora: un tercero (cliente_b, otro profesional) no puede leer ni escribir; el dueño, el asignado y el admin leen | passed |
| CP-BE-UPL-018 | `test/e2e-real/uploads-presigned.e2e-real-spec.ts` | Autorización de archivos S3 (e2e real) Auditoría de IDOR en /services/:id/progress y /budget-options (regresión) presupuestos: un tercero no puede leer, reemplazar ni elegir opciones; solo el autor edita y solo el cliente dueño elige | passed |

### Casos fallidos u omitidos

Ninguno.

## 3. Defectos encontrados

Ninguno nuevo en esta corrida. Trazabilidad DEF-BE-032..060:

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

- **Corridas verdes consecutivas con el código final: 3/3.** Las dos previas (344/344 cada una, ejecutadas antes por el orquestador) y esta (`pnpm qa:e2e`, stack limpio recién levantado, 344/344 en 7 min 21 s). Sin flakies, sin omitidos.
- Stack: Docker Desktop estaba apagado y se inició a mano; `e2e:down` automático al final, 0 contenedores.
- **Dinelco real**: el smoke contra el sandbox (`pnpm dinelco:smoke`, 2026-11-20) devolvió HTTP 401 `PAYMENT_GATEWAY_UNAUTHORIZED` (clave `di_sk_` vencida/inválida o falta de VPN); pendiente de José una credencial vigente y/o VPN. Esta validación no lo reintentó (no hay credenciales en el stack e2e; la pasarela se prueba con el provider `fake`).
- Cobertura unit del 2026-12-10: statements 81.69 % (umbral 80, cumple), lines 81.63 % (80, cumple), **functions 75.01 % (umbral 80, INCUMPLE)** y **branches 67.39 % (umbral 70, INCUMPLE)**. `pnpm qa:unit` sale con exit 1 por los umbrales aunque los 1838 tests pasan. Preexistente a W3, no es regresión de esta rama.
- Revisión de los 2 5xx y de los errores de log en la sección 7.

## 5. Evidencia

- Salida JSON de jest en `coverage/jest-e2e.json` (ignorado por git).
- Logs de la corrida en `test/qa/informes/artefactos/2026-12-10_e2e_e2e-w3-presupuesto-contrato-pagos/logs/` (ignorado por git; ver sección 7).

## 6. Veredicto

**APROBADO CON OBSERVACIONES.** 344/344 casos en verde (3 corridas consecutivas), todos los DEF-BE-032..060 con caso verde, cada 5xx/ERROR de los logs explicado por un caso negativo o por el entorno (sección 7). Observaciones: Dinelco real 401/VPN pendiente de credencial y cobertura unit de functions (75.01 %) y branches (67.39 %) bajo el umbral (preexistente).

## 7. Logs de servicios

Carpeta de artefactos (gitignoreada): `test/qa/informes/artefactos/2026-12-10_e2e_e2e-w3-presupuesto-contrato-pagos/logs/`. `app` es el stdout de la app in-process de jest (pino) y `app-stderr` su stderr; el resto es `docker compose -f docker-compose.e2e.yml logs` por contenedor.

| Servicio | Archivo | Líneas | ERROR/FATAL | 5xx | No manejados | WARN |
|---|---|---|---|---|---|---|
| app | `app.log` | 703957 | 2 (0 fatal) | 2 | 0 | 604 |
| app-stderr | `app-stderr.log` | 30732 | 4 (0 fatal) | 0 | 0 | 0 |
| mailhog | `mailhog.log` | 273447 | 0 (0 fatal) | 0 | 0 | 0 |
| minio | `minio.log` | 24 | 0 (0 fatal) | 0 | 0 | 0 |
| mongo | `mongo.log` | 3410 | 0 (0 fatal) | 0 | 0 | 3 |
| postgres | `postgres.log` | 190 | 44 (0 fatal) | 0 | 0 | 0 |
| redis | `redis.log` | 17 | 0 (0 fatal) | 0 | 0 | 1 |

**Atención: 2 respuesta(s) 5xx y 0 error(es) no manejado(s) en los logs. Con tests en verde igual impiden el veredicto APROBADO hasta explicarlos (caso negativo esperado, con su CP) o registrarlos como DEF.**

### Primeras 10 líneas de error por servicio

#### app

```text
ERROR: Error | POST /tekoapp-backend/api/v1/payments/dd549ef4-2689-4fb8-852c-21e36bfd7073/checkout-session - (503 - SERVICE_UNAVAILABLE) | Trace ID: 01a752f5-17b4-41c1-977e-088ddd143325
ERROR: Error | GET /tekoapp-backend/api/healthcheck - (503 - SERVICE_UNAVAILABLE) | Trace ID: dcfcbb5d-d106-4c9e-bc89-a9eb5e84e9f8
```

#### app-stderr

```text
ERROR: [Nest] 30184  - 10/12/2026, 6:47:06 p. m.   ERROR [PaymentGatewayFlowService] Aprobación con datos que no coinciden payment=6299ff23-ad11-4cb5-835c-759ba0352554 provider=fake esperado=105000 PYG recibido=1 PYG: NO se confirma
ERROR: [Nest] 30184  - 10/12/2026, 6:47:06 p. m.   ERROR [PaymentGatewayFlowService] Aprobación con datos que no coinciden payment=6299ff23-ad11-4cb5-835c-759ba0352554 provider=fake esperado=105000 PYG recibido=1 PYG: NO se confirma
ERROR: [Nest] 30184  - 10/12/2026, 6:47:09 p. m.   ERROR [PaymentGatewayFlowService] Aprobación con datos que no coinciden payment=6299ff23-ad11-4cb5-835c-759ba0352554 provider=fake esperado=105000 PYG recibido=1 PYG: NO se confirma
ERROR: [Nest] 30184  - 10/12/2026, 6:48:10 p. m.   ERROR [Testing] Health Check has failed! {"postgres_database":{"status":"up"},"mongodb_database":{"status":"up"},"redis":{"status":"up"},"storage_disk":{"status":"up"},"memory_heap":{"message":"Used heap exceeded the set threshold","status":"down"}}
```

#### mailhog

Ninguna.

#### minio

Ninguna.

#### mongo

Ninguna.

#### postgres

```text
ERROR: 2026-12-10 21:43:12.199 UTC [383] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2026-12-10 21:43:13.001 UTC [383] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2026-12-10 21:43:13.680 UTC [383] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2026-12-10 21:43:14.384 UTC [534] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2026-12-10 21:43:15.044 UTC [383] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2026-12-10 21:43:15.688 UTC [383] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2026-12-10 21:43:16.352 UTC [534] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2026-12-10 21:43:17.015 UTC [534] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2026-12-10 21:43:17.671 UTC [383] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
ERROR: 2026-12-10 21:43:18.435 UTC [534] ERROR:  duplicate key value violates unique constraint "tips_payment_id_key"
```

#### redis

Ninguna.

### Revisión

- 5xx `POST /payments/:id/checkout-session` 503: esperado, CP-BE-GW-057 (pasarela no configurada -> 503 `PAYMENT_GATEWAY_NOT_CONFIGURED`).
- 5xx `GET /healthcheck` 503: smoke acepta 200 o 503 (el app in-process de jest supera el umbral de heap de `memory_heap`; postgres, mongo, redis y storage en `up`). Ajeno a la lógica; mismo patrón que la corrida del 2026-11-20.
- app-stderr `Aprobación con datos que no coinciden ... recibido=1 PYG: NO se confirma` (x3): esperado, casos negativos de DEF-BE-058 / CP-BE-GW (webhook con monto distinto no confirma el pago).
- app-stderr `Health Check has failed` (x1): el mismo 503 del healthcheck por heap.
- postgres `tips_payment_id_key` duplicado (44 líneas; en 2026-11-20 fueron 132): esperado, DEF-BE-042 / CP-BE-PAY-041 (dos propinas simultáneas: una 201 y otra 4xx por la restricción única; nunca 500).
- Sin excepciones no manejadas ni FATAL. Con esta explicación no queda 5xx sin justificar.
