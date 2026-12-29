# CP-RR — Solicitudes de reembolso (Backend)

Comunes: tipo e2e, prioridad P0, trazabilidad `openspec/decisions.md` ("Solicitudes de reembolso").
Precondiciones: stack e2e con seed, `PAYMENT_GATEWAY_PROVIDER=fake`, pago `COMPLETED` del cliente.
Automatizados en `test/e2e-real/solicitudes-reembolso.e2e-real-spec.ts`.

| ID | Título | Pasos | Resultado esperado |
|---|---|---|---|
| CP-BE-RR-001 | Aprueba y reembolsa una sola vez | solicitar, repetir, aprobar, decidir de nuevo | 201; 409; 200 `APPROVED`, pago `REFUNDED`; 409 |
| CP-BE-RR-002 | Aprueba un reembolso parcial | solicitar 1000 Gs, aprobar, pedir de más, pedir el saldo | `PARTIAL_REFUNDED`; 400; 201 |
| CP-BE-RR-003 | Rechaza con motivo | solicitar, rechazar sin motivo, rechazar | 400; `REJECTED`, el usuario ve el motivo, pago `COMPLETED` |
| CP-BE-RR-004 | Cancela solo pendiente | solicitar, cancelar dos veces, aprobar | 200; 409; 409 |
| CP-BE-RR-005 | Aísla entre usuarios | otro usuario solicita, cancela y lista | 404; 404; lista vacía |
| CP-BE-RR-006 | Limita la decisión a staff | cliente aprueba, rechaza y lista | 401/403; pago sin cambios |
| CP-BE-RR-007 | Filtra por pago | dos pagos con solicitud; listar propias y de staff con `paymentReferenceId`; otro usuario; valor no UUID | solo la del pago pedido; lista vacía; 400 |
| CP-BE-RR-008 | Avisa la decisión con el pago | aprobar o rechazar y leer `/notifications` | `data.referenceId` del pago y `refundRequestReferenceId` |
| CP-BE-RR-009 | Avisa el reembolso directo | staff reembolsa 1000 Gs y leer `/notifications` | `payment_refunded` con `data.referenceId` del pago |
