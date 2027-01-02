# TEKO — Hoja de ruta técnica y pendientes

> Lista viva de lo que falta hacer en los tres repos, con el plan de blindaje de seguridad y
> calidad. Actualizada al **2027-01-01**. Complementa a [`current-state.md`](current-state.md)
> (estado actual) y a [`e2e-master-plan.md`](e2e-master-plan.md) (oleadas de pruebas).
>
> Se marca `[x]` al cerrar cada punto, en el mismo PR que lo cierra.

## Estado al 2027-01-01

Marcado contra el código, los workflows y la configuración de GitHub de los tres repos.

- **Hecho:** S1 casi completo (CodeQL, Semgrep, gitleaks sobre toda la historia, Trivy
  bloqueante, SBOM, hadolint, kube-linter y Dependabot), la parte de autenticación de S2 (captcha,
  límites de peticiones, MFA, sesiones y dispositivos, clientes de máquina) y la promoción
  `develop` → `qa` → `master`.
- **Pendiente:** inventario y estándar de S0; en S1, SonarQube, `dependabot_security_updates`,
  `osv-scanner` en Web, DAST y MobSF; la revisión manual de S2 (de A01 ya están la matriz y los
  e2e por dominio); S3 a S5; W5 a W7; SIFEN, legal y
  Dinelco real.
- **Al final (decisión de José):** lo propio de Mobile que falta y lo que depende de Google y Apple.

**Orden sugerido: las oleadas W no se frenan**

Las oleadas E2E (W1–W4) encontraron y cerraron más de 80 defectos reales, así que siguen como el
eje del trabajo. La Fase S corre **en paralelo**, sin frenarlas, y cada oleada aporta a ella:

1. **W4** junto con **S0**: cerradas el 2026-12-20. **S1** (herramientas en CI): en marcha; queda
   decidir SonarQube.
2. **W5** junto con **S4**: crear las tareas de seguridad (la auditoría por petición de S2-A09 ya
   está con `RequestAuditInterceptor`).
3. **W6** junto con **S2 y S3**, en oleadas de corrección como W1–W3. La auditoría de performance
   y UI/UX de W6 alimenta S3.
4. **W7** junto con **S5**: nightly e2e y escaneos programados.
5. Promoción a `master` y Dinelco real, cuando no queden hallazgos críticos ni altos.

Cada oleada W suma sus casos de seguridad: IDOR negativo, auth de WebSockets, límites y rate
limit en los módulos que toca. Ninguna oleada arranca sin la orden de José.

**Roles:** Opus audita y valida contra el código, Sonnet implementa y Haiku documenta.

---

## Estado de partida (2026-12-11)

- **Backend:** el job "Security Scan" corre `pnpm audit --audit-level=high` y Trivy sobre la
  imagen, pero Trivy tiene `exit-code: 0` y **nunca hace fallar el pipeline**.
- **Web y Mobile:** no tienen ningún escaneo de seguridad.
- **Ningún repo** tiene Dependabot ni SonarQube.
- **GitHub:** el escaneo de secretos con bloqueo en el push está activo.

### Cerrado el 2026-12-20

- [x] W4 mergeada en los tres repos (BE #62, Web #46, Mobile #93).
- [x] Bloqueo temporal de login con espera creciente y aviso por correo, en lugar del bloqueo
  permanente de la cuenta.
- [x] Las reseñas públicas solo muestran el nombre del autor.
- [x] Al anonimizar una cuenta se borran sus contraseñas guardadas.
- [x] Headers de seguridad en Web con CSP en modo Report-Only.

### Cerrado el 2026-12-11

- [x] W3 mergeada en los tres repos (BE #55, Web #39, Mobile #86).
- [x] Documentación del ecosistema, licencia propietaria y archivos de comunidad.
- [x] CONTRIBUTING detallado, código de conducta y [`gitflow.md`](gitflow.md).
- [x] Back-merge de `qa` y `master` a `develop`: las promociones ya salen sin conflictos.
- [x] Rulesets: `develop` solo por PR con CI; `qa` y `master` solo con merge commit; el dueño
  queda exento.
- [x] Variable `E2E_NIGHTLY_ENABLED=false` en Backend y Web (interruptor de W7).

---

## Fase S — Blindaje de seguridad y calidad

Recomendada antes de promover a `master` y antes de activar Dinelco real.

### S0. Preparación

- [x] Modelo de amenazas STRIDE por flujo crítico: auth, pagos y pasarela, uploads y documentos
  de identidad, ubicación en vivo, admin y backoffice. Se guarda fuera de los repos (son públicos)
  mientras tenga brechas abiertas.
- [x] Inventario de superficie de ataque:
  - [x] endpoints públicos (cliente identificado y sin auth), WebSockets, webhooks y callbacks de la pasarela;
  - [x] rutas del BFF de Web;
  - [x] deep links de Mobile.
- [x] Clasificar los datos sensibles (identidad, ubicación exacta, antecedentes, pagos) y dónde vive
  cada uno: Postgres, Mongo, S3/MinIO, logs.
- [x] Estándar objetivo:
  - [x] **OWASP ASVS 4.0 nivel 2** para Backend y Web.
  - [x] **OWASP MASVS L1 + R** para Mobile.
  - [x] **OWASP API Security Top 10 (2023)** y **OWASP Top 10 (2021)** como lista de control.

Inventario y clasificación guardados fuera de los repos (son públicos).

### S1. Herramientas automáticas en CI

- [ ] **SonarQube**: elegir entre SonarCloud (gratis con repos públicos, pago en privados) y
  SonarQube Community self-hosted en docker (gratis). Decisión de José.
  - [ ] Perfil de reglas: "Sonar way" más reglas de seguridad (hotspots), complejidad cognitiva
    ≤ 15, duplicación ≤ 3 % y cobertura del código nuevo ≥ 80 %.
  - [ ] Quality gate obligatorio en el PR (se suma a los checks requeridos de los rulesets).
  - [ ] Importar la cobertura: lcov de jest y vitest, y la de `flutter test` para Mobile.
- [x] **SAST** adicional: CodeQL y Semgrep en los tres repos (en Mobile, CodeQL analiza solo los
  workflows porque no soporta Dart).
- [ ] **Dependencias**:
  - [x] Dependabot en los tres repos: npm, github-actions y docker en Backend y Web; pub, gradle,
    github-actions y npm en Mobile.
  - [ ] Activar `dependabot_security_updates` (las alertas ya están activas).
  - [x] `pnpm audit` en Web y `osv-scanner` en Mobile.
  - [ ] `osv-scanner` en Web (hoy el lockfile lo cubre Trivy fs).
- [x] **Imágenes**:
  - [x] Trivy con `exit-code: 1` en HIGH y CRITICAL.
  - [x] Agregar Trivy a Web.
  - [x] Generar SBOM (CycloneDX) en cada release.
- [x] **Secretos**:
  - [x] gitleaks sobre toda la historia de los tres repos.
  - [x] `dart_defines.local.json` no se versiona y la app solo envía `X-Client-Id` (sin secret).
- [ ] **DAST**: OWASP ZAP baseline y API scan, con el OpenAPI del backend, contra el stack e2e
  local. Nunca contra Supabase.
- [ ] **Mobile**: MobSF sobre el APK y el AAB (permisos, almacenamiento, red, ofuscación). Al final (decisión de José).
- [x] **Infra**:
  - [x] kube-linter sobre los manifiestos de `ci/` (Backend y Web).
  - [x] Hadolint sobre los Dockerfile.

### S2. Revisión manual guiada por OWASP Top 10 (2021) y API Top 10 (2023)

Opus audita contra el código; un hallazgo por tarea.

- [x] **A01 / API1 / API5 — Control de acceso e IDOR**
  - [x] Matriz endpoint × rol × dueño: cada endpoint con `referenceId` probado con otro usuario,
    otro rol y sin token. Se espera 403 o 404, nunca datos ajenos. (2027-01-01; la matriz queda
    fuera de los repos. Los campos que exponen las respuestas siguen en API3.)
  - [x] Test e2e de IDOR negativo por dominio: servicios, pagos, presupuestos, contratos, disputas,
    archivos, documentos, ratings y propinas. (2027-01-01; se suman promociones, notificaciones y
    tokens de dispositivo en `test/e2e-real/idor-dominios.e2e-real-spec.ts`.)
  - [x] Ningún endpoint resuelve por `id` interno ni acepta un `userId` o `professionalId` del
    cliente sin validar dueño. (2027-01-02; la API recibe y devuelve solo `referenceId`, salvo los
    catálogos estáticos documentados en `.agents/rules/database-conventions.md`.)
  - [x] Los WebSockets validan el JWT y la pertenencia a la sala.
- [x] **API3 — Exposición de propiedades:** los DTOs de respuesta no filtran campos internos
  (`id`, hashes, tokens, datos de otros), y los de request no permiten mass assignment
  (`whitelist` y `forbidNonWhitelisted`).
  - [x] Perfil y listados de profesionales con campos explícitos: contacto solo para el propio
    profesional, gestión y un cliente con servicio en curso; ubicación aproximada para el resto.
    (2027-01-01)
  - [x] Marketplace de servicios con campos explícitos: del cliente solo el nombre, dirección
    reducida a barrio/ciudad y coordenadas aproximadas hasta la asignación. (2027-01-01)
  - [x] `PUT /payments/:id` escribe solo una lista cerrada de campos. (2027-01-01)
  - [x] Lecturas públicas sin filas crudas (reseñas, declaraciones de IA, catálogo de
    materiales) y reporte de reseñas registrado por usuario, con límite diario y motivo solo para
    moderación. (2027-01-02)
  - [x] Filtros por zona de `/services`, `/professionals` y `/locations` alineados a la grilla de
    la ubicación aproximada: no revelan más que el pin aproximado. (2027-01-02)
  - [x] Ids internos secuenciales en lecturas públicas (`id`, `userId`, `professionalId` de
    reseñas y perfiles, `/ratings/user/:userId`): la API pasa a `referenceId` en rutas, filtros,
    bodies y respuestas, con prueba de contrato sobre el OpenAPI. (2027-01-02)
- [ ] **A02 — Criptografía**
  - [x] Access token de vida corta y refresh token rotativo con revocación.
  - [ ] RS256: rotación de claves.
  - [x] Cookies `httpOnly`, `Secure` y `SameSite`; el BFF de Web solo reenvía `refreshToken` a
    refresh y logout. (2027-01-02)
  - [x] TLS en todos los ambientes: plataforma y HSTS, `tls:` en los ingress y `sslmode`/`tls` en las
    conexiones de ejemplo. (2027-01-02)
  - [ ] Cifrado en reposo de documentos de identidad.
- [x] **A03 — Inyección**
  - [x] Todo `$queryRaw` y `$executeRaw` va con parámetros, nunca con `Unsafe` concatenado (ESLint
    lo prohíbe en `src/`). (2027-01-02)
  - [x] Revisar filtros de Mongo con input del usuario. (2027-01-02)
  - [x] Revisar nombres de archivo en S3: nombre aleatorio de crypto y extensión saneada. (2027-01-02)
  - [x] En Web, ningún `dangerouslySetInnerHTML` sin sanitizar. (2027-01-02)
- [x] **A04 / API6 — Diseño inseguro y flujos de negocio**
  - [x] Montos siempre calculados por el servidor (DEF-BE-058).
  - [x] Idempotencia en pagos y reembolsos. (2027-01-02)
  - [x] Límites de cupones y propinas: la propina no supera el monto del servicio. (2027-01-02)
  - [x] Transiciones de estado condicionales, incluido el rechazo de una oferta. (2027-01-02)
  - [x] Antifraude básico: velocidad de intentos de pago y de creación de cuentas. (2027-01-02)
- [x] **A05 — Configuración**
  - [x] Helmet y headers de seguridad en Backend y Web: CSP, HSTS, X-Frame-Options,
    Referrer-Policy y Permissions-Policy. (2027-01-02)
  - [x] CORS estricto por ambiente. (2027-01-02)
  - [x] Swagger deshabilitado fuera de local y test salvo `SWAGGER_ENABLED=true`. (2027-01-02)
  - [x] Errores sin stack trace. (2027-01-02)
  - [x] `frame-ancestors` acotado para el iframe de la pasarela. (2027-01-02)
- [ ] **A06 — Componentes vulnerables:** cubierto por S1, más una política de actualización de
  dependencias.
- [x] **A07 / API2 — Autenticación**
  - [x] Rate limit en login, registro, recuperación y verificación.
  - [x] Bloqueo progresivo.
  - [x] Política de contraseñas.
  - [x] Logout que invalida el token.
  - [x] Sin enumeración de usuarios en registro y recuperación.
  - [x] Evaluar 2FA para admin: MFA TOTP opcional en las cuentas propias; el staff entra por
    guardian.
  - [x] Captcha en login, registro, recuperación, pago y alta de servicio (en pago y alta de
    servicio el modo por defecto es `shadow`).
  - [x] Reglas de email en el alta, sesiones y dispositivos, y clientes de máquina de guardian en
    lugar de Basic Auth.
  - [x] Límites por usuario en acciones, búsquedas y listados.
- [ ] **A08 — Integridad**
  - [ ] Firma o verificación del callback de la pasarela.
  - [x] Validación de `event.origin` en el `postMessage` del checkout.
  - [x] Actions de GitHub fijadas por SHA.
  - [x] Lockfiles congelados. (2027-01-02)
- [ ] **A09 — Logs y monitoreo**
  - [x] Auditoría por petición con `RequestAuditInterceptor` (BE #110); el `AuditInterceptor` viejo
    se eliminó. (2027-01-02)
  - [x] Logs sin datos personales, tokens ni contraseñas. (2027-01-02)
  - [ ] Alertas de 401/403 masivos y de errores 5xx (Sentry ya integrado).
- [x] **A10 / API7 — SSRF:** ninguna URL que mande el usuario se usa para hacer fetch desde el
  servidor (presigned URLs, avatares, webhooks).
- [x] **API4 — Consumo de recursos**
  - [x] Paginación con `pageSize` máximo; los listados sin paginar tienen tope de filas. (2027-01-02)
  - [x] Límite de tamaño de body y archivos (5 MB, alineado con el ingress). (2027-01-02)
  - [x] Timeouts, también en S3 y FCM. (2027-01-02)
  - [x] Rate limit global y por usuario, y límite de exportaciones del staff. (2027-01-02)
- [x] **API8 / API9 — Inventario y versiones:** endpoints viejos fuera de `/v1`, módulos muertos
  y endpoints de debug.
- [x] **API10 — APIs de terceros:** validar respuestas de Dinelco, FCM, S3 y Twilio, con timeouts y
  sin confiar ciegamente en sus datos.
- [ ] **Mobile (MASVS)**. Lo pendiente queda al final (decisión de José).
  - [x] Tokens en `flutter_secure_storage` y nada sensible en SharedPreferences.
  - [ ] Evaluar certificate pinning.
  - [x] Ofuscación del release (`--obfuscate --split-debug-info`).
  - [ ] Deep links validados.
  - [ ] Detección de root/jailbreak, si corresponde al riesgo.
  - [x] Sin secret de Basic Auth en el binario: la app es un cliente público (`X-Client-Id`).

### S3. Calidad de diseño: SOLID, KISS, DRY y YAGNI

Opus audita, Sonnet refactoriza con tests.

- [ ] Reglas de arquitectura automáticas con `dependency-cruiser` en Backend y Web:
  - [ ] `api/*` nunca importa Prisma.
  - [ ] `common/` no depende de dominios.
  - [ ] Sin ciclos entre módulos.
  - [ ] En Web, nada de `fetch` en `app/`.
- [ ] Sonar como medidor: complejidad cognitiva, duplicación y code smells.
- [ ] Tareas por archivo grande o service con muchas responsabilidades. Candidatos en
  [`e2e-master-plan.md`](e2e-master-plan.md) §6: `promotion-form-dialog.tsx`,
  `professionals-table.tsx`, `payments.service.ts`.
- [ ] **YAGNI:** eliminar dependencias sin uso (Stripe nunca se integró), módulos muertos, flags
  sin uso y código comentado. Herramientas: `knip`, `depcheck`.
- [ ] **DRY:** helpers compartidos de verificación de dueño y de transición de estado, para no
  repetirlos por dominio.

### S4. Correr, clasificar y crear tareas

Haiku documenta; Opus valida cada hallazgo contra el código.

- [ ] Primera corrida completa de S1 en los tres repos, con su informe en `test/qa/informes/`
  según [`qa-doc-standard.md`](qa-doc-standard.md).
- [ ] Clasificar cada hallazgo:
  - [ ] Severidad: crítica, alta, media o baja (CVSS en dependencias).
  - [ ] Tipo: código, dependencia, diseño, infra o configuración.
  - [ ] Falsos positivos descartados con justificación escrita.
- [ ] Un issue de GitHub por hallazgo real:
  - [ ] Labels `security`, `severity:*`, `type:*` y `owasp:A0x`.
  - [ ] Plazo objetivo: crítica 48 h, alta 7 días, media 30 días, baja en backlog.
- [ ] Correcciones en oleadas como W1–W3: un PR por repo, enlazados, con su test de regresión (un
  IDOR corregido trae su test negativo).

### S5. Cierre y mantenimiento

- [ ] Volver a escanear hasta quedar sin críticas ni altas abiertas.
- [ ] Quality gate de Sonar en verde.
- [ ] Obligatorios en CI: Trivy con fallo, auditoría de dependencias, SAST y quality gate, sumados
  a los rulesets.
- [ ] Escaneo programado semanal: Dependabot, ZAP baseline y Trivy de las imágenes publicadas.
- [ ] `security.md` en esta carpeta: estándar adoptado, herramientas, cómo correr cada escaneo y
  política de plazos.
- [ ] Evaluar un pentest externo antes de abrir pagos reales.

---

## Plan de pruebas E2E

- [x] **W4** (mergeada 2026-12-20): M7 (ratings, propinas y disputas), M8 (tracking en vivo y bitácora) y M9
  (cumplimiento: consentimientos, disclosure de IA y eliminación de cuenta), más los tests de
  autenticación de WebSockets de S2-A01.
- [ ] **W5**: módulos restantes, accesibilidad y capturas.
- [ ] **W6**: auditoría de performance y UI/UX, que alimenta S3.
- [ ] **W7**: e2e nightly en GitHub Actions (interruptor ya creado); se le puede sumar el ZAP
  semanal de S5.
- [ ] Flujos Maestro de Mobile en un emulador. Al final (decisión de José).
- [ ] Cobertura del backend: funciones ≥ 80 % (hoy 75 %) y ramas ≥ 70 % (hoy 67 %).

## Cómo retomar cada oleada sin perder contexto

Todo lo necesario para arrancar una oleada en frío, sin depender de una conversación anterior.

**Fuentes de verdad**

| Qué | Dónde |
|---|---|
| Alcance de cada oleada y módulo (M0–M11, W0–W7) | [`e2e-master-plan.md`](e2e-master-plan.md) §3 y §4 |
| Plantilla de prompt para el agente ejecutor (actualizada 2026-12-11) | [`e2e-master-plan.md`](e2e-master-plan.md) §8 |
| Estado real, defectos ya corregidos y decisiones | [`current-state.md`](current-state.md) |
| Cómo documentar cada corrida | [`qa-doc-standard.md`](qa-doc-standard.md) y `test/qa/` de cada repo |
| Ramas, PRs y versiones | [`gitflow.md`](gitflow.md) |
| Reglas técnicas de cada repo | `.github/CONTRIBUTING.md` y `.agents/rules/` |

**Checklist de arranque (cada oleada)**

1. Orden explícita de José para esa oleada.
2. Los tres repos en `develop` actualizado y limpios. Rama de la oleada con el mismo nombre en los
   tres, por ejemplo `test/e2e-w4-ratings-tracking-cumplimiento`.
3. Docker Desktop encendido y stack e2e del backend: `pnpm e2e:up`, `pnpm e2e:seed` y, para el e2e
   de Web, `pnpm e2e:serve` (backend en `:3100`, Web en `:3001`).
   - La UI de MailHog queda en el puerto `18025`, fuera del rango que Windows reserva para Hyper-V.
4. Nunca contra Supabase ni contra Dinelco real: la pasarela es la fake.
5. Un agente por repo con la plantilla de §8 del plan, que incluye el estándar QA y la prohibición
   de trailers `Co-Authored-By`.
6. Cierre:
   - 3 corridas consecutivas en verde e informes en `test/qa/informes/`;
   - Opus valida contra el código, no contra el reporte del agente;
   - PRs enlazados, backend primero, squash con título `feat:` o `fix:`;
   - merge con el ok de José.
7. Al cerrar, actualizar `current-state.md` (oleadas, números, defectos) y marcar este roadmap.

**Notas para W4**

- M8: el módulo `tracking` (REST sin guards) ya se eliminó; `locations` cubre su función, con
  ubicación aproximada global y la exacta solo para quien tiene el servicio asignado. Probar el
  acceso anónimo y con otro usuario a `locations` y al WebSocket.
- M8 en Mobile requiere emulador y mock de GPS (`adb emu geo fix`); sin dispositivo, los flujos
  Maestro quedan escritos pero sin correr, como en W1–W3.
- M9: `USER_CONTENT_LIABILITY` se exige desde 2026-12-21 (decisión de José): `403 CONSENT_REQUIRED` al
  crear servicios y calificaciones, salvo `CONSENT_USER_CONTENT_LIABILITY_REQUIRED=false` o que staff
  no haya publicado ninguna versión activa.
- Pendiente de Mobile que pasa a W5: aplicar el cupón con el mismo precio que calcula
  el servidor (oferta aceptada o precio fijo), no con `finalAmount ?? totalAmount`.
- Sumar desde la Fase S: IDOR negativo en ratings, propinas y disputas, y auth del WebSocket.

## Promoción y repos

- [x] Promover `develop` → `qa` → `master` con merge commit, en orden backend → Web → Mobile
  (ver [`gitflow.md`](gitflow.md)). Hecho el 2027-01-01: BE #97/#99, Web #71/#72, Mobile #111/#112.
- [x] Revisar el deploy del backend: el job `deploy` del pipeline es una simulación a propósito
  (`TODO(deploy-activate)`); el despliegue real lo hace Render por autodeploy de cada rama.
- [ ] Borrar las ramas ya mergeadas.
- [x] Puerto de la UI de MailHog en `docker-compose.e2e.yml`: pasa a `18025`.
- [x] Actualizar `.agents/rules/test.md` del backend: ya no menciona `test/mocks/`.

## Tokens y repos privados (los configura José)

- [ ] Confirmar que `GH_TOKEN` tiene permisos `repo` y `workflow` y no está por vencer.
- [ ] Si los paquetes de ghcr pasan a privados: PAT con `read:packages` y regenerar el secret
  `regcred` del cluster.
- [ ] Si los repos pasan a privados: evaluar GitHub Pro (sin Pro los rulesets no se aplican) y el
  costo de SonarCloud y CodeQL, o ir a SonarQube self-hosted y Semgrep.

## Producto y técnica

- [ ] **Dinelco real:** API key propia, dominio autorizado para el iframe y callback público.
  Requiere antes S2-A08 (verificación del callback).
- [x] **Mobile:** secret de Basic Auth fuera del binario (`X-Client-Id`).
- [ ] **Mobile:** cupón con el precio del servidor y migración de `material.dart` a `material_ui`
  (hoy el CI está fijado en Flutter 3.44.8). Al final (decisión de José).
- [ ] **Web**, mejoras de UI que quedaron a medias:
  - [ ] UI-WEB-005: autocompletado de dirección con geocoding pago (decisión de José).
  - [ ] UI-WEB-007: accesos de modo y admin en la home.
  - [ ] UI-WEB-008: nombres en el detalle del pago (falta el endpoint en el backend).
  - [ ] UI-WEB-010: serie histórica para el gráfico del dashboard.

## Facturación electrónica (SIFEN / e-Kuatia)

Obligatoria para facturar en Paraguay. Hoy `TaxConfig` tiene el IVA en 0 y no hay integración.

**Referencias**

- Librería de referencia:
  [roshkadev/rshk-jsifenlib](https://github.com/roshkadev/rshk-jsifenlib). Es open source
  y está en Java: integración con SIFEN de la SET (DNIT).
- [*Guía de Pruebas para el Sistema e-Kuatia*](https://www.dnit.gov.py/documents/20123/424160/Guia+de+Pruebas+para+e-kuatia.pdf/715a15bf-d866-afe3-49e2-c10e05242c95?t=1770659877488),
  DNIT, febrero de 2026.
- [Documentación técnica](https://www.dnit.gov.py/web/e-kuatia/documentacion-tecnica): Manual
  Técnico versión 150, notas técnicas, recomendaciones del servicio asincrónico, estructura y XSD
  del DE.
- [Guías](https://www.dnit.gov.py/web/e-kuatia/guias), entre ellas *Habilitación como Facturador
  Electrónico*. Soporte: [Contáctenos](https://www.dnit.gov.py/web/e-kuatia/contactenos).

**Resumen de la guía de pruebas**

- Hay dos ambientes. En el de pruebas los documentos no tienen valor jurídico; en el de producción
  los DTE aprobados sí tienen valor tributario.
- Datos que hay que usar en pruebas:
  - timbrado, establecimiento y punto de expedición reales, generados en Marangatu al habilitarse;
  - datos reales del emisor y del receptor, tal como figuran en Marangatu;
  - razón social del emisor y primer ítem con la leyenda "DOCUMENTO ELECTRÓNICO SIN VALOR
    COMERCIAL NI FISCAL - GENERADO EN AMBIENTE DE PRUEBA";
  - CSC genérico de prueba (IdCSC 0001 y 0002) publicado en la guía, para el hash del QR.
- Autenticación mutua (TLS) con un certificado cualificado de firma electrónica de un prestador
  habilitado por el MIC. El certificado debe llevar el RUC del emisor y el uso extendido
  `clientAuth`. También se prueba con un certificado no válido (puede ser autogenerado).
- Servicios web a probar: recepción sincrónica, recepción asincrónica por lotes, consulta de
  resultado de lote, consulta de DE, recepción de eventos y consulta de RUC.
- Pruebas mínimas por tipo de documento (FE, NCE, NDE, AFE y NRE; la FE con al menos 2 ítems):

  | Escenario | Mínimo |
  |---|---|
  | Sincrónico, datos correctos (aprobados) | 5 por tipo |
  | Sincrónico, datos incorrectos (rechazados, errores distintos) | 5 por tipo |
  | Asincrónico, correctos | 5 por tipo en 1 lote (sugiere lotes de 30 a 50) |
  | Asincrónico, incorrectos | 5 por tipo en 1 lote (sugiere lotes de 3 a 5) |
  | Eventos como emisor | 5 cancelaciones; inutilización: 2 de FE y 1 de NCE, NDE y AFE |
  | Eventos como receptor | 3 de cada uno: conformidad, disconformidad, desconocimiento, notificación de recepción y ajuste de evento |
  | Consulta de DTE | 3 por tipo |
  | KuDE (PDF) | 1 por tipo |
  | Consulta por QR | 2 por tipo |

- La guía no fija plazos ni el trámite de habilitación: eso está en la guía de habilitación.

**Qué implica para TekoApp**

- Hacen falta RUC real, timbrado electrónico y certificado cualificado **antes** de poder probar.
  No se puede adelantar en el ambiente de pruebas con datos ficticios.
- La guía pide los 5 tipos de documento, aunque TekoApp probablemente solo use factura y nota de
  crédito (reembolsos). Hay que confirmar si la habilitación exige los 5 o solo los que se emiten.
- El certificado es para autenticación TLS y para firmar el XML. Se guarda como secreto, nunca en
  el repo ni en la imagen.

**Pasos**

- [x] Guía de pruebas conseguida y resumida (arriba).
- [ ] Leer la guía de habilitación y el Manual Técnico vigente (v150) con sus notas técnicas y XSD.
- [ ] Leer la documentación y la librería y resumir el flujo: timbrado, firma digital, envío
  (sincrónico y por lotes), consulta, eventos de cancelación e inutilización, KuDE y CDC.
- [ ] Decidir la arquitectura. La librería es Java y el backend es NestJS, así que hay que elegir
  entre:
  - un microservicio Java que use la librería;
  - una implementación propia en Node tomando la librería como referencia (respetando su licencia);
  - un proveedor externo.

  Decisión de José, con criterio de costo y mantenimiento.
- [ ] Certificado digital y timbrado de la empresa (José con un contador).
- [ ] Definir con un contador `TaxConfig`: IVA 10 %, 5 % y exento, y a quién se le factura (al
  cliente, la comisión de la plataforma, etc.).
- [ ] Diseñar con seguridad desde el inicio: el certificado como secreto, nunca en el repo, y
  auditoría de cada documento emitido.
- [ ] Recorrer la guía de pruebas de la DNIT en su ambiente de pruebas y documentar cada caso en
  `test/qa/` según el estándar QA.

## Decisiones de José o de terceros

- [ ] **Legal:** (`USER_CONTENT_LIABILITY` ya se exige por defecto desde 2026-12-21; falta el texto legal real), más una política de privacidad y retención
  alineada con los datos sensibles de S0.
- [ ] **Producto:** permiso del rol compliance para listar usuarios.
- [ ] **Fiscal:** `TaxConfig` y SIFEN (sección anterior).
- [ ] **Infra:** separar los entornos de qa y producción.
- [ ] **Tiendas (Google y Apple):** publicar la app. Al final (decisión de José).
- [ ] **Costos de herramientas:** SonarCloud o SonarQube, CodeQL o Semgrep, pentest externo.
