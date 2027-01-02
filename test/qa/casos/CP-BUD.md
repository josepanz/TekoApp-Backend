# CP-BUD — M5 Presupuesto multi-opción y catálogo de materiales (Backend)

Especificación según `openspec/ecosystem/qa-doc-standard.md` §2. Casos CP-BE-BUD-001..017 de la ola W3 (Tier 4 del plan e2e). Los marcados `(corregido)` tuvieron un `it.failing` que pasó a `it` al cerrarse el defecto.

## Ids de la ruta (recordatorio)

En `/services/**` el `:id` es `Services.referenceId` y `:requestId` es la oferta (`ServiceRequests.referenceId`). `BudgetOptions.serviceRequestId` (Int) es la oferta (`ServiceRequests.id`). El PATCH de selección usa el `referenceId` de la opción.

## Decisiones y notas

- **Elegir es exactamente-uno-gana:** `PATCH .../select` es una transacción condicional (servicio PENDING -> ACCEPTED, oferta PENDING -> ACCEPTED). Se prueba en secuencia, en paralelo con la misma opción y con dos opciones distintas, 20 repeticiones cada una (CP-BE-BUD-012/013): 200/409 en 20/20.
- **finalAmount:** con tarifa por hora gana la tarifa (horas reales x tarifa); sin ella gana `totalPrice` de la opción elegida (CP-BE-BUD-009/010). Observación: si el servicio tiene tarifa por hora Y presupuesto elegido, el presupuesto se ignora al completar (regla vigente de `completeService`; no se cambió: decisión de producto).
- **`actualHours` se persiste con pocos decimales:** en un trabajo de segundos queda 0; el test de tarifa por hora verifica `finalAmount`, que conserva precisión.
- **DEF-BE-032 (corregido):** elegir una opción de una oferta ya RECHAZADA por el cliente dejaba el servicio ACCEPTED con el profesional descartado.
- **Catálogo de materiales:** el alta exige `material-catalog:manage` o `admin:all`; el listado exige sesión.


### CP-BE-BUD-001 — El catálogo de materiales lista ítems y requiere sesión

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-001 |
| Título | El catálogo de materiales lista ítems y requiere sesión |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El catálogo de materiales lista ítems y requiere sesión |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `el catálogo de materiales lista ítems y requiere sesión` |

### CP-BE-BUD-002 — Admin da de alta un ítem de catálogo, un cliente común no puede (403) y el ítem aparece en el listado

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-002 |
| Título | Admin da de alta un ítem de catálogo, un cliente común no puede (403) y el ítem aparece en el listado |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Admin da de alta un ítem de catálogo, un cliente común no puede (403) y el ítem aparece en el listado |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `admin da de alta un ítem de catálogo, un cliente común no puede (403) y el ítem aparece en el listado` |

### CP-BE-BUD-003 — El pro arma un presupuesto de 2 opciones: totalPrice recalculado server-side y el cliente las compara

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-003 |
| Título | El pro arma un presupuesto de 2 opciones: totalPrice recalculado server-side y el cliente las compara |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | El pro arma un presupuesto de 2 opciones.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | TotalPrice recalculado server-side y el cliente las compara |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `el pro arma un presupuesto de 2 opciones: totalPrice recalculado server-side y el cliente las compara` |

### CP-BE-BUD-004 — El cliente elige una opción: queda isSelected, el servicio ACCEPTED con el pro y las demás sin seleccionar

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-004 |
| Título | El cliente elige una opción: queda isSelected, el servicio ACCEPTED con el pro y las demás sin seleccionar |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | El cliente elige una opción.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Queda isSelected, el servicio ACCEPTED con el pro y las demás sin seleccionar |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `el cliente elige una opción: queda isSelected, el servicio ACCEPTED con el pro y las demás sin seleccionar` |

### CP-BE-BUD-005 — Reemplazar el presupuesto antes de elegir sustituye el set completo; sobre el máximo de la categoría -> 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-005 |
| Título | Reemplazar el presupuesto antes de elegir sustituye el set completo; sobre el máximo de la categoría -> 400 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Reemplazar el presupuesto antes de elegir sustituye el set completo; sobre el máximo de la categoría.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 400 |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `reemplazar el presupuesto antes de elegir sustituye el set completo; sobre el máximo de la categoría -> 400` |

### CP-BE-BUD-006 — Validación del presupuesto: sin opciones, sin ítems, cantidad 0, precio negativo, catálogo inexistente -> 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-006 |
| Título | Validación del presupuesto: sin opciones, sin ítems, cantidad 0, precio negativo, catálogo inexistente -> 400 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Validación del presupuesto.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Sin opciones, sin ítems, cantidad 0, precio negativo, catálogo inexistente -> 400 |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `validación del presupuesto: sin opciones, sin ítems, cantidad 0, precio negativo, catálogo inexistente -> 400` |

### CP-BE-BUD-007 — Un ítem referenciando el catálogo se acepta y el precio unitario puede diferir del sugerido

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-007 |
| Título | Un ítem referenciando el catálogo se acepta y el precio unitario puede diferir del sugerido |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Un ítem referenciando el catálogo se acepta y el precio unitario puede diferir del sugerido |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `un ítem referenciando el catálogo se acepta y el precio unitario puede diferir del sugerido` |

### CP-BE-BUD-008 — Redondeo: cantidades decimales con total a 2 decimales (subtotal = qty x unitPrice redondeado)

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-008 |
| Título | Redondeo: cantidades decimales con total a 2 decimales (subtotal = qty x unitPrice redondeado) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Redondeo.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Cantidades decimales con total a 2 decimales (subtotal = qty x unitPrice redondeado) |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `redondeo: cantidades decimales con total a 2 decimales (subtotal = qty x unitPrice redondeado)` |

### CP-BE-BUD-009 — Sin tarifa por hora, finalAmount es el totalPrice de la opción elegida

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-009 |
| Título | Sin tarifa por hora, finalAmount es el totalPrice de la opción elegida |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Sin tarifa por hora, finalAmount es el totalPrice de la opción elegida |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `sin tarifa por hora, finalAmount es el totalPrice de la opción elegida` |

### CP-BE-BUD-010 — Con tarifa por hora, finalAmount sale de horas reales x tarifa (no del presupuesto)

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-010 |
| Título | Con tarifa por hora, finalAmount sale de horas reales x tarifa (no del presupuesto) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Con tarifa por hora, finalAmount sale de horas reales x tarifa (no del presupuesto) |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `con tarifa por hora, finalAmount sale de horas reales x tarifa (no del presupuesto)` |

### CP-BE-BUD-011 — Elegir la misma opción dos veces o dos opciones distintas en secuencia -> la segunda 409

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-011 |
| Título | Elegir la misma opción dos veces o dos opciones distintas en secuencia -> la segunda 409 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Elegir la misma opción dos veces o dos opciones distintas en secuencia.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | La segunda 409 |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `elegir la misma opción dos veces o dos opciones distintas en secuencia -> la segunda 409` |

### CP-BE-BUD-012 — Dos selecciones de la misma opción en paralelo: 20/20 un solo 200 y un 409

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-012 |
| Título | Dos selecciones de la misma opción en paralelo: 20/20 un solo 200 y un 409 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Dos selecciones de la misma opción en paralelo.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 20/20 un solo 200 y un 409 |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `dos selecciones de la misma opción en paralelo: 20/20 un solo 200 y un 409` |

### CP-BE-BUD-013 — Dos opciones distintas en paralelo: 20/20 un solo 200 y un 409, una sola opción isSelected

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-013 |
| Título | Dos opciones distintas en paralelo: 20/20 un solo 200 y un 409, una sola opción isSelected |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Dos opciones distintas en paralelo.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 20/20 un solo 200 y un 409, una sola opción isSelected |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `dos opciones distintas en paralelo: 20/20 un solo 200 y un 409, una sola opción isSelected` |

### CP-BE-BUD-014 — Elegir una opción de una oferta ya RECHAZADA por el cliente no debe aceptar el servicio

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-014 |
| Título | Elegir una opción de una oferta ya RECHAZADA por el cliente no debe aceptar el servicio |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4; DEF-BE-032 (corregido) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Elegir una opción de una oferta ya RECHAZADA por el cliente no debe aceptar el servicio |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `DEF-BE-032: elegir una opción de una oferta ya RECHAZADA por el cliente no debe aceptar el servicio` |

### CP-BE-BUD-015 — El presupuesto no se reemplaza una vez aceptada la oferta (400/409) ni por un pro ajeno (403)

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-015 |
| Título | El presupuesto no se reemplaza una vez aceptada la oferta (400/409) ni por un pro ajeno (403) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El presupuesto no se reemplaza una vez aceptada la oferta (400/409) ni por un pro ajeno (403) |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `el presupuesto no se reemplaza una vez aceptada la oferta (400/409) ni por un pro ajeno (403)` |

### CP-BE-BUD-016 — Otro cliente u otro pro no ven las opciones (403) ni eligen (403); nada cambia

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-016 |
| Título | Otro cliente u otro pro no ven las opciones (403) ni eligen (403); nada cambia |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Otro cliente u otro pro no ven las opciones (403) ni eligen (403); nada cambia |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `otro cliente u otro pro no ven las opciones (403) ni eligen (403); nada cambia` |

### CP-BE-BUD-017 — Opción inexistente o de otra oferta -> 404; id mal formado -> 400; sin JWT -> 401

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-017 |
| Título | Opción inexistente o de otra oferta -> 404; id mal formado -> 400; sin JWT -> 401 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/multi-option-quotes.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Opción inexistente o de otra oferta.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 404; id mal formado -> 400; sin JWT -> 401 |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `opción inexistente o de otra oferta -> 404; id mal formado -> 400; sin JWT -> 401` |

## Ampliación 2026-11-21 — DEF-BE-053/054 corregidos

- **DEF-BE-053:** `GET /services/:id/requests` lo ve el cliente dueño y admin (todas las ofertas) y ahora **un profesional ve solo sus propias ofertas** sobre ese servicio (nunca las de la competencia); quien no es dueño, admin ni profesional sigue con 403.
- **DEF-BE-054:** cada oferta del listado incluye `professional.user` con `id`, `referenceId`, `firstName` y `lastName` (select acotado: sin email ni teléfono).

### CP-BE-BUD-018 — DEF-BE-053: el profesional que ofertó lista SU oferta y no ve las de otros

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-018 |
| Título | DEF-BE-053: el profesional que ofertó lista SU oferta y no ve las de otros |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-053 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Dos profesionales ofertan sobre el mismo servicio.<br>Cada uno hace GET /services/:id/requests.<br>Un cliente que no es dueño ni profesional hace el mismo GET. |
| Datos de prueba | servicio sin tarifa; proX y proY; cliente_b |
| Resultado esperado | 200 con exactamente la propia oferta de cada profesional (el `referenceId` que necesita para editar el presupuesto); el tercero -> 403. |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `DEF-BE-053: el profesional que ofertó lista SU oferta (200) y no ve las de otros; un tercero sin perfil 403` |

### CP-BE-BUD-019 — DEF-BE-054: la oferta trae professional.user (nombre y apellido) sin datos de contacto

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-019 |
| Título | DEF-BE-054: la oferta trae professional.user (nombre y apellido) sin datos de contacto |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-054 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Un profesional oferta.<br>El cliente dueño hace GET /services/:id/requests. |
| Datos de prueba | servicio sin tarifa; proX |
| Resultado esperado | `professional.user.firstName/lastName` presentes; sin `email`, `phoneNumber` ni `passwordHash`. |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `DEF-BE-054: la oferta trae professional.user con nombre y apellido, sin email ni teléfono` |

## H-06 — Presupuesto con ítems a elección y adicionales (2027-01-02)

### CP-BE-BUD-020 — el profesional arma ítems obligatorios/opcionales/alternativos; el servidor informa total por defecto y rango

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-020 |
| Título | el profesional arma ítems obligatorios/opcionales/alternativos; el servidor informa total por defecto y rango |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | Matriz S2 H-06; DEF-BE-058 (montos calculados por el servidor) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`). Clientes, profesionales, servicios y presupuestos se crean por API (sufijo único por corrida). |
| Pasos | Un profesional oferta y carga una opción con mano de obra base (obligatoria), repuesto en 3 alternativas (grupo `repuesto`) y limpieza opcional.<br>El cliente lista las opciones. |
| Datos de prueba | base 100000; repuestos 20000/50000/80000; opcional 30000 |
| Resultado esperado | `selectionType` por ítem; `totalPrice` 120000 (obligatorio + primera alternativa); `minTotalPrice` 120000; `maxTotalPrice` 210000. |
| Automatizado en | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` — `el profesional arma ítems obligatorios/opcionales/alternativos; el servidor informa total por defecto y rango` |

### CP-BE-BUD-021 — rechaza presupuestos mal armados: alternativa sin grupo, grupo de un solo ítem, solo opcionales

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-021 |
| Título | rechaza presupuestos mal armados: alternativa sin grupo, grupo de un solo ítem, solo opcionales |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | Matriz S2 H-06; DEF-BE-058 (montos calculados por el servidor) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`). Clientes, profesionales, servicios y presupuestos se crean por API (sufijo único por corrida). |
| Pasos | El profesional envía PUT budget-options con cada variante inválida. |
| Datos de prueba | 3 cuerpos inválidos |
| Resultado esperado | 400 en los tres; `BUDGET_ALTERNATIVE_GROUP_TOO_SMALL` y `BUDGET_ONLY_OPTIONAL_ITEMS` como errorCode (la alternativa sin grupo la corta la validación del DTO). |
| Automatizado en | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` — `rechaza presupuestos mal armados: alternativa sin grupo, grupo de un solo ítem, solo opcionales` |

### CP-BE-BUD-022 — valida la selección del cliente: falta alternativa, dos del mismo grupo, ítem ajeno y monto enviado por el cliente

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-022 |
| Título | valida la selección del cliente: falta alternativa, dos del mismo grupo, ítem ajeno y monto enviado por el cliente |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | Matriz S2 H-06; DEF-BE-058 (montos calculados por el servidor) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`). Clientes, profesionales, servicios y presupuestos se crean por API (sufijo único por corrida). |
| Pasos | El cliente hace PATCH .../select sin alternativa, con dos alternativas, con un ítem inexistente y con `totalPrice` en el body. |
| Datos de prueba | selecciones inválidas |
| Resultado esperado | 400 en todos (`BUDGET_SELECTION_MISSING_ALTERNATIVE`, `BUDGET_SELECTION_MULTIPLE_ALTERNATIVES`, `BUDGET_SELECTION_UNKNOWN_ITEM`; el monto del cliente se rechaza por campo no permitido); el servicio sigue PENDING. |
| Automatizado en | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` — `valida la selección del cliente: falta alternativa, dos del mismo grupo, ítem ajeno y monto enviado por el cliente` |

### CP-BE-BUD-023 — otro cliente no puede elegir la opción (IDOR) y el dueño acepta con su selección: total, contrato y monto final salen de lo elegido

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-023 |
| Título | otro cliente no puede elegir la opción (IDOR) y el dueño acepta con su selección: total, contrato y monto final salen de lo elegido |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | Matriz S2 H-06; DEF-BE-058 (montos calculados por el servidor) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`). Clientes, profesionales, servicios y presupuestos se crean por API (sufijo único por corrida). |
| Pasos | cliente_b intenta elegir.<br>cliente_a elige repuesto original + opcional (omitiendo el obligatorio).<br>Genera el contrato; el profesional inicia y completa. |
| Datos de prueba | repuesto original + limpieza |
| Resultado esperado | cliente_b 403; total 180000 con el obligatorio incluido; snapshot del contrato con solo los 3 ítems elegidos y total 180000; `finalAmount` 180000. |
| Automatizado en | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` — `otro cliente no puede elegir la opción (IDOR) y el dueño acepta con su selección: total, contrato y monto final salen de lo elegido` |

### CP-BE-BUD-024 — solo el profesional asignado envía un adicional, y solo con el servicio aceptado o en curso

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-024 |
| Título | solo el profesional asignado envía un adicional, y solo con el servicio aceptado o en curso |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | Matriz S2 H-06; DEF-BE-058 (montos calculados por el servidor) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`). Clientes, profesionales, servicios y presupuestos se crean por API (sufijo único por corrida). |
| Pasos | POST /services/:id/additional-budgets con servicio PENDING (profesional no asignado), con otro profesional, con el cliente y con el asignado. |
| Datos de prueba | servicio con `fixedPrice` 100000 aceptado directo |
| Resultado esperado | 403, 403, 403; el asignado 201 con `kind` ADDITIONAL, `additionalStatus` PENDING y sin `serviceId` interno. |
| Automatizado en | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` — `solo el profesional asignado envía un adicional, y solo con el servicio aceptado o en curso` |

### CP-BE-BUD-025 — otro cliente no ve, no acepta ni rechaza el adicional (IDOR)

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-025 |
| Título | otro cliente no ve, no acepta ni rechaza el adicional (IDOR) |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | Matriz S2 H-06; DEF-BE-058 (montos calculados por el servidor) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`). Clientes, profesionales, servicios y presupuestos se crean por API (sufijo único por corrida). |
| Pasos | cliente_b lista, acepta y rechaza el adicional de cliente_a; el profesional intenta aceptarlo. |
| Datos de prueba | adicional pendiente |
| Resultado esperado | 403 en todos. |
| Automatizado en | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` — `otro cliente no ve, no acepta ni rechaza el adicional (IDOR)` |

### CP-BE-BUD-026 — el cliente acepta un adicional parcialmente y rechaza otro: el monto final suma solo lo aceptado

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-026 |
| Título | el cliente acepta un adicional parcialmente y rechaza otro: el monto final suma solo lo aceptado |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | Matriz S2 H-06; DEF-BE-058 (montos calculados por el servidor) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`). Clientes, profesionales, servicios y presupuestos se crean por API (sufijo único por corrida). |
| Pasos | El profesional envía dos adicionales; el cliente acepta el primero solo con el repuesto económico y rechaza el segundo; reintenta aceptar el primero; el profesional intenta cambiar `fixedPrice`; se completa el servicio. |
| Datos de prueba | fixedPrice 100000; adicional 1 = 100000 + 20000; adicional 2 = 45000 |
| Resultado esperado | aceptado con total 120000; reintento 409; listado ACCEPTED/REJECTED; cambio de precio 409; `finalAmount` 220000. |
| Automatizado en | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` — `el cliente acepta un adicional parcialmente y rechaza otro: el monto final suma solo lo aceptado` |

### CP-BE-BUD-027 — con el servicio completado ya no se envían ni se responden adicionales

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-027 |
| Título | con el servicio completado ya no se envían ni se responden adicionales |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | Matriz S2 H-06; DEF-BE-058 (montos calculados por el servidor) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`). Clientes, profesionales, servicios y presupuestos se crean por API (sufijo único por corrida). |
| Pasos | Se completa un servicio con un adicional pendiente; el profesional envía otro y el cliente rechaza el pendiente. |
| Datos de prueba | adicional pendiente |
| Resultado esperado | 409 `ADDITIONAL_BUDGET_NOT_ALLOWED` y 409; el pendiente no suma (`finalAmount` nulo, precio pactado 100000). |
| Automatizado en | `test/e2e-real/presupuesto-variantes.e2e-real-spec.ts` — `con el servicio completado ya no se envían ni se responden adicionales` |

### CP-BE-BUD-028 — el catálogo de materiales devuelve solo los campos del ítem, sin identificadores internos ni auditoría

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-028 |
| Título | el catálogo de materiales devuelve solo los campos del ítem, sin identificadores internos ni auditoría |
| Tipo / Nivel | e2e |
| Prioridad | P2 |
| Trazabilidad | Matriz S2, S2-API3 (observación `GET /material-catalog` con fila cruda) |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`). Usuarios y datos se crean por API en cada corrida. |
| Pasos | 1. Admin da de alta un ítem.<br>2. Un cliente lista el catálogo de la categoría. |
| Datos de prueba | Ítem con nombre único por corrida, precio 8000 |
| Resultado esperado | El ítem trae exactamente referenceId, categoryId, countryId, name, unit, qualityTier, defaultPrice (número) e isActive. |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `el catálogo de materiales devuelve solo los campos del ítem, sin identificadores internos ni auditoría` |

### CP-BE-BUD-029 — el alta, la edición y el listado del catálogo de materiales devuelven el ítem con lista cerrada de campos

| Campo | Contenido |
|---|---|
| ID | CP-BE-BUD-029 |
| Título | el alta, la edición y el listado del catálogo de materiales devuelven el ítem con lista cerrada de campos |
| Tipo / Nivel | unitaria |
| Prioridad | P2 |
| Trazabilidad | Matriz S2, S2-API3 |
| Precondiciones | Ninguna (mocks) |
| Pasos | Ejecutar `pnpm test` sobre el spec indicado |
| Datos de prueba | Ítem con id, createdBy y lastChangedBy en la fila |
| Resultado esperado | La respuesta no trae `id`, `createdBy` ni `lastChangedBy`; `defaultPrice` numérico. |
| Automatizado en | `src/api/material-catalog/services/material-catalog.service.spec.ts` |
