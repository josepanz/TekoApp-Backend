# Política de seguridad

## Reportar una vulnerabilidad

**No abras un issue público** para reportar vulnerabilidades.

Usá el reporte privado de GitHub: pestaña **Security** → **Report a vulnerability** del repositorio. Si no está disponible, contactá al mantenedor en https://github.com/josepanz.

Incluí, si es posible:

- descripción y tipo de vulnerabilidad (inyección, bypass de autorización, IDOR, exposición de datos, etc.);
- pasos para reproducirla y endpoint, pantalla o archivo afectado;
- impacto estimado.

## Qué esperar

- Acuse de recibo en un plazo de 5 días hábiles.
- Evaluación y plan de corrección comunicados al reportante.
- Divulgación coordinada después de publicar la corrección.

## Alcance

Rama `develop` y la última versión publicada. Las credenciales nunca se versionan: si encontrás un secreto en el historial, reportalo por este mismo canal.

## Controles automáticos

Cada PR y cada push a `develop`, `qa` y `master` pasan por estos chequeos, y los de análisis
estático además corren todos los lunes (`.github/workflows/security.yml`):

| Control                  | Herramienta                                                                    | Falla el pipeline cuando                                         |
| ------------------------ | ------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Análisis estático (SAST) | CodeQL (`security-extended`)                                                   | solo informa en Security → Code scanning                         |
| Análisis estático (SAST) | Semgrep (`p/owasp-top-ten`, `p/nodejs`, `p/typescript`, `p/secrets`, `p/jwt`)  | hay hallazgos de severidad ERROR                                 |
| Secretos                 | gitleaks sobre toda la historia (`.gitleaks.toml`)                             | encuentra un secreto                                             |
| Dependencias             | `pnpm audit --prod` y Trivy sobre `pnpm-lock.yaml`                             | hay una vulnerabilidad HIGH o CRITICAL con corrección disponible |
| Imagen Docker            | Trivy (`pipeline.yml`, job "Security Scan")                                    | hay una vulnerabilidad HIGH o CRITICAL con corrección disponible |
| Infraestructura          | Hadolint (Dockerfile), kube-linter (`ci/*/1_deployment.yml`) y Trivy misconfig | hay un hallazgo de nivel warning o superior                      |
| SBOM                     | CycloneDX (Trivy)                                                              | no falla: se guarda como artefacto y se adjunta a cada release   |

Dependabot abre PR semanales para npm (pnpm), GitHub Actions y Docker, con minors y patches
agrupados. Las excepciones puntuales viven en `.trivyignore`, `.gitleaks.toml`, `pnpm.auditConfig`
(`package.json`) y en comentarios `nosemgrep`, siempre con el motivo escrito junto a la excepción.

Excepciones temporales de `pnpm.auditConfig` (JSON no admite comentarios):

| Advisory                                                                                                                     | Paquete                             | Motivo                                                                                                                                                                         | Revisar    |
| ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| GHSA-9qhm-wq3j-j774, GHSA-q5xr-2c22-5qfr, GHSA-6jp5-wpxx-g65c, GHSA-wh4r-fjr5-fj52, GHSA-7v6x-962f-pq9p, GHSA-54mv-5qqw-jjmg | `node-forge` (vía `firebase-admin`) | La versión corregida (1.5.0) se publicó el 2026-12-27 y la política local de instalación exige 7 días de antigüedad. Se fuerza con `pnpm.overrides` en cuanto cumpla el plazo. | 2027-01-03 |
