# Cómo contribuir a TekoApp Backend

> Repositorio propietario (ver [LICENSE](../LICENSE)). Las contribuciones son por invitación.

## Antes de empezar

- Visión y estado del ecosistema: [`openspec/ecosystem/`](../openspec/ecosystem/README.md).
- Convenciones del proyecto: [`CLAUDE.md`](../CLAUDE.md) y [`openspec/`](../openspec/).
- Seguridad: [SECURITY.md](SECURITY.md). Nunca versiones credenciales; el `.env` es local.

## Flujo

1. Rama desde `develop`: `feat/...`, `fix/...`, `docs/...`, `test/...`.
2. Commits en Conventional Commits, en español (`commitlint` los valida).
3. Antes del PR:
   ```bash
   pnpm lint && pnpm check:types && pnpm test
   ```
4. Si el cambio toca flujos de negocio, corré el e2e contra el stack local (`docker-compose.e2e.yml`), **nunca** contra una base compartida o con datos reales.
5. Cada ejecución de pruebas lleva su documento QA en `test/qa/` según [`qa-doc-standard.md`](../openspec/ecosystem/qa-doc-standard.md).
6. PR contra `develop` con la plantilla. Se mergea con squash: el título define la versión (`feat:` → minor, `fix:` → patch; `docs:`/`test:`/`chore:` no generan versión).

## Reglas técnicas

- NestJS con providers por módulo y guards para autorización.
- Prisma: transacciones en escrituras multi-tabla; SQL crudo solo con justificación.
- Las migraciones se prueban primero contra el stack e2e local.
- Errores de negocio con el envelope uniforme (`errorCode` + `details`).
