# CP-CTR — M5 Contrato firmado desde el presupuesto (Backend)

Especificación según `openspec/ecosystem/qa-doc-standard.md` §2. Casos CP-BE-CTR-001..013 de la ola W3 (Tier 4 del plan e2e).

## Máquina de estados real

`ContractStatus` = DRAFT, PENDING_CLIENT_SIGNATURE, PENDING_PROFESSIONAL_SIGNATURE, SIGNED, CANCELLED. El contrato **nace en PENDING_CLIENT_SIGNATURE** (DRAFT y CANCELLED existen en el enum pero ningún endpoint los produce: CP-BE-CTR-011). Transiciones: el cliente firma -> PENDING_PROFESSIONAL_SIGNATURE; el profesional firma -> SIGNED (genera y guarda el PDF). Las firmas son `updateMany` condicionales: fuera de orden o repetidas -> 409; un tercero -> 403.

## Decisiones y notas

- **PDF:** `GET /contracts/:id/pdf` devuelve una URL presignada de MinIO; el test la descarga (200, `application/pdf`, `%PDF-`, tamaño > 0) y extrae el texto (pdfmake con Helvetica: streams Flate + cadenas hex latin1) para afirmar título, opción y nombre del firmante. Antes de SIGNED el PDF responde **403** `PDF_NOT_READY` (observación: 409 sería más coherente; no se cambia).
- **Texto legal:** `CONTRACT_LEGAL_DISCLAIMER_PLACEHOLDER` es un placeholder genérico: **bloqueante de producción** (no de test), ver `contracts.const.ts` y `openspec/decisions.md` Fase 0004.
- **Inmutabilidad:** no existen rutas PUT/PATCH/DELETE sobre `/contracts/:id` (404); un contrato SIGNED no se re-firma (409) y el snapshot queda congelado aunque el presupuesto cambie (CP-BE-CTR-010).
- **Concurrencia (x20):** generar el contrato dos veces en paralelo devuelve el mismo contrato (índice único + P2002 resuelto, CP-BE-CTR-003); doble firma simultánea de cada parte: un 201 y un 409, estado final SIGNED (CP-BE-CTR-007).


### CP-BE-CTR-001 — Generar contrato sobre una opción NO elegida -> 400; por quien no es el cliente -> 403; inexistente -> 404

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-001 |
| Título | Generar contrato sobre una opción NO elegida -> 400; por quien no es el cliente -> 403; inexistente -> 404 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/service-contracts.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Generar contrato sobre una opción NO elegida.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 400; por quien no es el cliente -> 403; inexistente -> 404 |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `generar contrato sobre una opción NO elegida -> 400; por quien no es el cliente -> 403; inexistente -> 404` |

### CP-BE-CTR-002 — Contrato desde la opción elegida: PENDING_CLIENT_SIGNATURE con snapshot congelado del presupuesto

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-002 |
| Título | Contrato desde la opción elegida: PENDING_CLIENT_SIGNATURE con snapshot congelado del presupuesto |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/service-contracts.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Contrato desde la opción elegida.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | PENDING_CLIENT_SIGNATURE con snapshot congelado del presupuesto |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `contrato desde la opción elegida: PENDING_CLIENT_SIGNATURE con snapshot congelado del presupuesto` |

### CP-BE-CTR-003 — Generar dos veces en paralelo (x20) devuelve el mismo contrato: uno solo por opción

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-003 |
| Título | Generar dos veces en paralelo (x20) devuelve el mismo contrato: uno solo por opción |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/service-contracts.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Generar dos veces en paralelo (x20) devuelve el mismo contrato.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Uno solo por opción |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `generar dos veces en paralelo (x20) devuelve el mismo contrato: uno solo por opción` |

### CP-BE-CTR-004 — Firma secuencial: cliente (PENDING_PROFESSIONAL_SIGNATURE) y luego pro (SIGNED) con PDF disponible

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-004 |
| Título | Firma secuencial: cliente (PENDING_PROFESSIONAL_SIGNATURE) y luego pro (SIGNED) con PDF disponible |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/service-contracts.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Firma secuencial.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Cliente (PENDING_PROFESSIONAL_SIGNATURE) y luego pro (SIGNED) con PDF disponible |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `firma secuencial: cliente (PENDING_PROFESSIONAL_SIGNATURE) y luego pro (SIGNED) con PDF disponible` |

### CP-BE-CTR-005 — Firma fuera de orden: el pro antes que el cliente -> 409; repetida -> 409; sin aceptar -> 400

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-005 |
| Título | Firma fuera de orden: el pro antes que el cliente -> 409; repetida -> 409; sin aceptar -> 400 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/service-contracts.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Firma fuera de orden.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El pro antes que el cliente -> 409; repetida -> 409; sin aceptar -> 400 |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `firma fuera de orden: el pro antes que el cliente -> 409; repetida -> 409; sin aceptar -> 400` |

### CP-BE-CTR-006 — Firma por un tercero (otro cliente u otro pro) -> 403 y el contrato no cambia; inexistente -> 404

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-006 |
| Título | Firma por un tercero (otro cliente u otro pro) -> 403 y el contrato no cambia; inexistente -> 404 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/service-contracts.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Firma por un tercero (otro cliente u otro pro).<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 403 y el contrato no cambia; inexistente -> 404 |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `firma por un tercero (otro cliente u otro pro) -> 403 y el contrato no cambia; inexistente -> 404` |

### CP-BE-CTR-007 — Doble firma simultánea de cada parte: 20/20 un 201 y un 409, y el contrato termina SIGNED

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-007 |
| Título | Doble firma simultánea de cada parte: 20/20 un 201 y un 409, y el contrato termina SIGNED |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/service-contracts.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Doble firma simultánea de cada parte.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | 20/20 un 201 y un 409, y el contrato termina SIGNED |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `doble firma simultánea de cada parte: 20/20 un 201 y un 409, y el contrato termina SIGNED` |

### CP-BE-CTR-008 — El PDF antes de estar SIGNED no se entrega (403), y un tercero tampoco

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-008 |
| Título | El PDF antes de estar SIGNED no se entrega (403), y un tercero tampoco |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/service-contracts.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El PDF antes de estar SIGNED no se entrega (403), y un tercero tampoco |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `el PDF antes de estar SIGNED no se entrega (403), y un tercero tampoco` |

### CP-BE-CTR-009 — El PDF firmado se descarga (application/pdf, > 0 bytes, %PDF) y contiene los datos del servicio

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-009 |
| Título | El PDF firmado se descarga (application/pdf, > 0 bytes, %PDF) y contiene los datos del servicio |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P0 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/service-contracts.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Ejecutar el escenario por API.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El PDF firmado se descarga (application/pdf, > 0 bytes, %PDF) y contiene los datos del servicio |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `el PDF firmado se descarga (application/pdf, > 0 bytes, %PDF) y contiene los datos del servicio` |

### CP-BE-CTR-010 — El contrato firmado es inmutable: sin rutas de edición, no se re-firma y el presupuesto no se reemplaza

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-010 |
| Título | El contrato firmado es inmutable: sin rutas de edición, no se re-firma y el presupuesto no se reemplaza |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/service-contracts.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | El contrato firmado es inmutable.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | Sin rutas de edición, no se re-firma y el presupuesto no se reemplaza |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `el contrato firmado es inmutable: sin rutas de edición, no se re-firma y el presupuesto no se reemplaza` |

### CP-BE-CTR-011 — DRAFT y CANCELLED existen en el enum pero ningún endpoint los produce: el contrato nace PENDING_CLIENT_SIGNATURE

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-011 |
| Título | DRAFT y CANCELLED existen en el enum pero ningún endpoint los produce: el contrato nace PENDING_CLIENT_SIGNATURE |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/service-contracts.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | DRAFT y CANCELLED existen en el enum pero ningún endpoint los produce.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El contrato nace PENDING_CLIENT_SIGNATURE |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `DRAFT y CANCELLED existen en el enum pero ningún endpoint los produce: el contrato nace PENDING_CLIENT_SIGNATURE` |

### CP-BE-CTR-012 — Admin/contracts: el staff lista y un cliente común recibe 403

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-012 |
| Título | Admin/contracts: el staff lista y un cliente común recibe 403 |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | M5 del plan maestro (§3); openspec/specs/service-contracts.md; openspec/specs/e2e-test-plan.md Tier 4 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); cliente público `tekoapp-mobile` (`X-Client-Id`). Fixtures admin, cliente_a y cliente_b. Profesional aprobado, servicios, ofertas, presupuestos y pagos se crean por API (sufijo único por corrida). |
| Pasos | Admin/contracts.<br>Verificar el estado resultante por la API (y por DB cuando el caso lo indica). |
| Datos de prueba | usuarios, profesionales y servicios creados por API; montos en PYG |
| Resultado esperado | El staff lista y un cliente común recibe 403 |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `admin/contracts: el staff lista y un cliente común recibe 403` |

## Ampliación 2026-11-21 — DEF-BE-056 corregido

- **DEF-BE-056:** el resumen de `GET /contracts` (`MyContractSummaryResponseDTO`) incluye `serviceReferenceId` (UUID público del servicio), para saber desde un servicio si ya tiene contrato.

### CP-BE-CTR-013 — DEF-BE-056: GET /contracts incluye serviceReferenceId

| Campo | Contenido |
|---|---|
| ID | CP-BE-CTR-013 |
| Título | DEF-BE-056: GET /contracts incluye serviceReferenceId |
| Tipo / Nivel | e2e real (stack docker-compose.e2e.yml) |
| Prioridad | P1 |
| Trazabilidad | DEF-BE-056 |
| Precondiciones | Stack e2e arriba y sembrado (`pnpm e2e:up` + `pnpm e2e:seed`, o `pnpm qa:e2e`); `.env.e2e` con `PAYMENT_GATEWAY_PROVIDER=fake`. Clientes, profesionales, servicios y pagos se crean por API (sufijo único por corrida). |
| Pasos | Generar un contrato.<br>El cliente hace GET /contracts. |
| Datos de prueba | servicio con presupuesto elegido y contrato generado |
| Resultado esperado | La fila del contrato trae `serviceReferenceId` = referenceId del servicio. |
| Automatizado en | `test/e2e-real/presupuesto-contrato.e2e-real-spec.ts` — `DEF-BE-056: GET /contracts incluye serviceReferenceId del servicio de cada contrato` |
