# Informe de ejecución QA — unit — dependabot-deps

| Campo | Valor |
|---|---|
| Fecha y hora | 2027-01-01 |
| Repo | TekoApp-Backend |
| Rama | `fix/dependabot-deps` |
| Commit | `873e25b` (base de la ejecución) |
| Entorno | local (Windows), Node 22.16.0, pnpm 10.18.0 |
| Comando | `pnpm jest --maxWorkers=2`, `pnpm build`, eslint sin --fix, `pnpm check:types` |
| Ejecutor | ejecución local automatizada |

## 1. Resumen

| Suites | Tests | Pasaron | Fallaron |
|---:|---:|---:|---:|
| 223 | 2924 | 2924 | 0 |

Build, lint y tipos: OK.

## 3. Defectos

Ninguno introducido. `pnpm docs:json` (compodoc) falla igual con y sin este cambio (preexistente).

## 4. Desvíos

- La corrida completa de tests se hizo con un override extra de `domutils` 4 que luego se quitó (rompe `cheerio`, solo lo usa compodoc); después se repitieron build, lint, tipos y una corrida parcial con cobertura.
- `node-forge` no se actualiza: las versiones corregidas no cumplen los 7 días de antigüedad.

## 6. Veredicto

Apto para `develop`.
