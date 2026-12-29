# CP-CFG — Validación de variables de entorno (Backend)

### CP-BE-CFG-001 — Arranca con solo las imprescindibles

| Campo | Contenido |
|---|---|
| ID | CP-BE-CFG-001 |
| Título | Arranca con solo las imprescindibles |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md "Validación de variables al arrancar" |
| Precondiciones | Ninguna |
| Pasos | Ejecutar `pnpm test -- env-validation` |
| Datos de prueba | Entorno armado en el test, sin secretos reales |
| Resultado esperado | No lanza error |
| Automatizado en | `src/core/config/env-validation.spec.ts` — `acepta un entorno con solo las imprescindibles` |

### CP-BE-CFG-002 — Rechaza el arranque nombrando las imprescindibles faltantes

| Campo | Contenido |
|---|---|
| ID | CP-BE-CFG-002 |
| Título | Rechaza el arranque nombrando las imprescindibles faltantes |
| Tipo / Nivel | unitaria |
| Prioridad | P0 |
| Trazabilidad | openspec/decisions.md "Validación de variables al arrancar" |
| Precondiciones | Ninguna |
| Pasos | Ejecutar `pnpm test -- env-validation` |
| Datos de prueba | Entorno armado en el test, sin secretos reales |
| Resultado esperado | Error con el nombre de la variable |
| Automatizado en | `src/core/config/env-validation.spec.ts` — `rechaza el arranque nombrando %s cuando falta` |

### CP-BE-CFG-003 — Arranca sin una integración opcional y advierte

| Campo | Contenido |
|---|---|
| ID | CP-BE-CFG-003 |
| Título | Arranca sin una integración opcional y advierte |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md "Validación de variables al arrancar" |
| Precondiciones | Ninguna |
| Pasos | Ejecutar `pnpm test -- env-validation` |
| Datos de prueba | Entorno armado en el test, sin secretos reales |
| Resultado esperado | Sin error; advertencia que nombra la variable |
| Automatizado en | `src/core/config/env-validation.spec.ts` — `arranca sin una integración opcional y advierte con su nombre` |

### CP-BE-CFG-004 — Rechaza un valor fuera del enum

| Campo | Contenido |
|---|---|
| ID | CP-BE-CFG-004 |
| Título | Rechaza un valor fuera del enum |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md "Validación de variables al arrancar" |
| Precondiciones | Ninguna |
| Pasos | Ejecutar `pnpm test -- env-validation` |
| Datos de prueba | Entorno armado en el test, sin secretos reales |
| Resultado esperado | Error que nombra la variable |
| Automatizado en | `src/core/config/env-validation.spec.ts` — `rechaza el valor fuera del enum en %s` |

### CP-BE-CFG-005 — No expone el valor recibido en el error

| Campo | Contenido |
|---|---|
| ID | CP-BE-CFG-005 |
| Título | No expone el valor recibido en el error |
| Tipo / Nivel | unitaria |
| Prioridad | P0 |
| Trazabilidad | openspec/decisions.md "Validación de variables al arrancar" |
| Precondiciones | Ninguna |
| Pasos | Ejecutar `pnpm test -- env-validation` |
| Datos de prueba | Entorno armado en el test, sin secretos reales |
| Resultado esperado | El mensaje nombra la variable sin su valor |
| Automatizado en | `src/core/config/env-validation.spec.ts` — `no incluye el valor recibido en el mensaje de error` |

### CP-BE-CFG-006 — Los archivos de ejemplo validan

| Campo | Contenido |
|---|---|
| ID | CP-BE-CFG-006 |
| Título | Los archivos de ejemplo validan |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md "Validación de variables al arrancar" |
| Precondiciones | Ninguna |
| Pasos | Ejecutar `pnpm test -- env-validation` |
| Datos de prueba | Entorno armado en el test, sin secretos reales |
| Resultado esperado | No lanza error |
| Automatizado en | `src/core/config/env-validation.spec.ts` — `valida .env.example` |

### CP-BE-CFG-007 — La validación está conectada al ConfigModule

| Campo | Contenido |
|---|---|
| ID | CP-BE-CFG-007 |
| Título | La validación está conectada al ConfigModule |
| Tipo / Nivel | unitaria |
| Prioridad | P1 |
| Trazabilidad | openspec/decisions.md "Validación de variables al arrancar" |
| Precondiciones | Ninguna |
| Pasos | Ejecutar `pnpm test -- env-validation` |
| Datos de prueba | Entorno armado en el test, sin secretos reales |
| Resultado esperado | El loader está registrado |
| Automatizado en | `src/core/config/env-validation.spec.ts` — `queda conectada al ConfigModule de la aplicación` |

## Configuración y query del backoffice (2026-12-29)

| ID | Título | Prio | Resultado esperado | Automatizado en |
|---|---|---|---|---|
| CP-BE-CFG-008..009 | `ADMIN_LEGACY_STAFF_TOKENS` booleano | P1 | `true/false/1/0` sin mayúsculas; otro valor no arranca | `src/core/config/env-validation.spec.ts` |
| CP-BE-CFG-010 | Varias claves de BFF | P1 | mínimo 32 caracteres cada una | `src/core/config/env-validation.spec.ts` |
| CP-BE-CFG-011 | Booleanos en query | P1 | `false`/`0` es falso; otro valor 400 | `src/common/decorators/boolean-query.decorator.spec.ts` |
