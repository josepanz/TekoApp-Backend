// src/modules/payments/services/payment-db.service.ts
import { StaffActor } from '@modules/auth/staff/staff-principal';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaDatasource } from '@core/database/services/prisma.service'; // Ajusta la ruta a tu PrismaService
import {
  Payments,
  PaymentTransaction,
  PaymentStatus,
  TransactionStatus,
  TransactionType,
  Prisma,
  PaymentMethodEntity,
  ServiceStatus,
  RequestStatus,
} from '@prisma/client';

import { t } from '@common/i18n/i18n.helper';
import { PrismaPaginationUtil } from '@common/utils/prisma-pagination.util';
import { PaginationQueryDTO } from '@common/dtos/pagination.dto';
import {
  RefundDecisionContext,
  RefundPlan,
} from '../helpers/refund-plan.helper';
// Include que trae el referenceId (UUID público) del servicio, y la propina (si existe) para
// exponerla en detalle/listado — ver openspec/changes/0010-tips.md. Nunca filtra la PK interna
// (Int) de ninguna relación.
// Las partes viajan por referenceId: la API nunca expone los ids internos del pago.
const serviceRefInclude = {
  service: { select: { referenceId: true } },
  users: { select: { referenceId: true } },
  professionals: { select: { referenceId: true } },
  tip: true,
} satisfies Prisma.PaymentsInclude;

// Detalle para staff: partes con su referenceId y los reembolsos del pago.
const staffDetailInclude = {
  service: { select: { referenceId: true } },
  users: {
    select: {
      referenceId: true,
      firstName: true,
      lastName: true,
      email: true,
    },
  },
  professionals: {
    select: {
      referenceId: true,
      user: { select: { firstName: true, lastName: true } },
    },
  },
  transactions: {
    where: { type: TransactionType.REFUND },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.PaymentsInclude;

export type StaffPaymentDetail = Prisma.PaymentsGetPayload<{
  include: typeof staffDetailInclude;
}>;

export type ReceivedPaymentWithRelations = Prisma.PaymentsGetPayload<{
  include: typeof serviceRefInclude;
}>;

// Namespace (primer int) de los advisory locks transaccionales de este servicio; el segundo int
// es el id del recurso serializado (usuario, pago, etc.).
const LOCK_PAYMENT_METHODS_BY_USER = 7101;
const LOCK_PAYMENT_BY_SERVICE = 7102;

// DEF-BE-055: un pago en estos estados terminó SIN cobrar, así que no bloquea crear uno nuevo para
// el mismo servicio (reintento tras un rechazo o una cancelación). Cualquier otro estado
// (PENDING, PROCESSING, PAID, COMPLETED, REFUNDED, PARTIAL_REFUNDED) sigue bloqueando.
const NON_BLOCKING_PAYMENT_STATUSES: PaymentStatus[] = [
  PaymentStatus.FAILED,
  PaymentStatus.CANCELLED,
];

@Injectable()
export class PaymentDbService {
  constructor(private readonly prisma: PrismaDatasource) {}

  // ==================== RESOLUCIÓN DE REFERENCIAS ====================

  /**
   * Resuelve el UUID público de un servicio a su PK interna (Int), o null si no existe. Trae
   * también dueño, estado y profesional asignado: `createPayment` los valida (DEF-BE-034/036).
   */
  async findServiceByReferenceId(referenceId: string): Promise<{
    id: number;
    userId: number;
    status: ServiceStatus;
    professionalId: number | null;
    finalAmount: Prisma.Decimal | null;
    fixedPrice: Prisma.Decimal | null;
    totalAmount: Prisma.Decimal | null;
  } | null> {
    return this.prisma.extended.services.findUnique({
      where: { referenceId },
      select: {
        id: true,
        userId: true,
        status: true,
        professionalId: true,
        finalAmount: true,
        fixedPrice: true,
        totalAmount: true,
      },
    });
  }

  /**
   * Precio de la oferta ACEPTADA del servicio (`ServiceRequests.proposedPrice`), o null si no hay
   * oferta aceptada o no declaró precio. Fuente del monto de `createPayment` (DEF-BE-058).
   */
  async findAcceptedOfferPrice(serviceId: number): Promise<number | null> {
    const request = await this.prisma.extended.serviceRequests.findFirst({
      where: { serviceId, status: RequestStatus.ACCEPTED },
      select: { proposedPrice: true },
      orderBy: { createdAt: 'desc' },
    });
    return request?.proposedPrice != null
      ? Number(request.proposedPrice)
      : null;
  }

  /**
   * Último uso de la promoción `code` que `userId` aplicó sobre el servicio `serviceRef` (UUID
   * público, tal como lo guarda `POST /promotions/apply`). Fuente del descuento de `createPayment`.
   */
  async findPromotionUsageForService(
    userId: number,
    serviceRef: string,
    code: string,
  ): Promise<{ originalAmount: number; discountAmount: number } | null> {
    const usage = await this.prisma.extended.promotionUsage.findFirst({
      where: { userId, serviceId: serviceRef, promotion: { code } },
      orderBy: { usedAt: 'desc' },
      select: { originalAmount: true, discountAmount: true },
    });
    return usage
      ? {
          originalAmount: Number(usage.originalAmount),
          discountAmount: Number(usage.discountAmount),
        }
      : null;
  }

  /** Resuelve el UUID público de un profesional a su PK interna (Int), o null si no existe. */
  async findProfessionalByReferenceId(
    referenceId: string,
  ): Promise<{ id: number } | null> {
    return this.prisma.extended.professionals.findUnique({
      where: { referenceId },
      select: { id: true },
    });
  }

  // ==================== PAGOS ====================

  async findExistingPayment(
    userId: number,
    serviceId: number,
  ): Promise<Payments | null> {
    return this.prisma.extended.payments.findFirst({
      where: {
        userId,
        serviceId,
        status: { notIn: NON_BLOCKING_PAYMENT_STATUSES },
      },
    });
  }

  async createPaymentWithTransaction(
    data: Omit<
      Prisma.PaymentsUncheckedCreateInput,
      'id' | 'referenceId' | 'createdAt' | 'updatedAt'
    >,
    transactionId: string,
  ) {
    // Usamos transacción ACID de Prisma para asegurar que el pago y su registro histórico se creen juntos
    return this.prisma.extended.$transaction(async (tx) => {
      // DEF-BE-035: no hay idempotency key ni unicidad (usuario, servicio) en la DB, y el chequeo
      // previo de la capa API no es atómico: dos envíos simultáneos del mismo pago pasaban ambos
      // y quedaban dos cargos. El advisory lock por servicio + la relectura acá adentro serializan
      // el doble submit (el segundo recibe el mismo 400 que un reintento secuencial).
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_PAYMENT_BY_SERVICE}::int, ${data.serviceId}::int)`;
      const duplicate = await tx.payments.findFirst({
        where: {
          userId: data.userId,
          serviceId: data.serviceId,
          status: { notIn: NON_BLOCKING_PAYMENT_STATUSES },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new BadRequestException(t('payments.ALREADY_EXISTS_FOR_SERVICE'));
      }

      const payment = await tx.payments.create({
        data,
        include: serviceRefInclude,
      });

      await tx.paymentTransaction.create({
        data: {
          paymentId: payment.id,
          type: TransactionType.PAYMENT,
          amount: payment.totalAmount,
          status: TransactionStatus.PENDING,
          externalTransactionId: transactionId,
        },
      });

      return payment;
    });
  }

  /** `take` acota los listados; el export lo omite y lo acotan los filtros del staff. */
  async findAllPayments(
    userId?: number,
    professionalId?: number,
    status?: PaymentStatus,
    take?: number,
  ) {
    return this.prisma.extended.payments.findMany({
      where: {
        ...(userId && { userId }),
        ...(professionalId && { professionalId }),
        ...(status && { status }),
      },
      orderBy: { createdAt: 'desc' },
      ...(take ? { take } : {}),
      include: serviceRefInclude,
    });
  }

  async countPayments(where: Prisma.PaymentsWhereInput): Promise<number> {
    return this.prisma.extended.payments.count({ where });
  }

  /** Busca un pago por su PK interna (Int). Uso interno tras resolver el referenceId. */
  async findPaymentById(id: number) {
    return this.prisma.extended.payments.findUnique({
      where: { id },
      include: serviceRefInclude,
    });
  }

  /** Busca un pago por su referenceId (UUID público recibido en la URL). */
  async findPaymentByReferenceId(referenceId: string) {
    return this.prisma.extended.payments.findUnique({
      where: { referenceId },
      include: serviceRefInclude,
    });
  }

  async findPaymentDetailForStaff(
    referenceId: string,
  ): Promise<StaffPaymentDetail | null> {
    return this.prisma.extended.payments.findUnique({
      where: { referenceId },
      include: staffDetailInclude,
    });
  }

  async updatePayment(id: number, data: Prisma.PaymentsUpdateInput) {
    return this.prisma.extended.payments.update({
      where: { id },
      data,
      include: serviceRefInclude,
    });
  }

  /**
   * Actualiza el pago solo si su estado actual está entre `expectedStatuses` — evita
   * condiciones de carrera entre dos escrituras concurrentes (ej. cancelar + webhook de
   * confirmación corriendo al mismo tiempo). Devuelve la cantidad de filas afectadas: 0
   * significa que el estado cambió entre la lectura de validación y esta escritura.
   */
  async updatePaymentConditional(
    id: number,
    expectedStatuses: PaymentStatus[],
    data: Prisma.PaymentsUpdateInput,
  ): Promise<number> {
    const result = await this.prisma.extended.payments.updateMany({
      where: { id, status: { in: expectedStatuses } },
      data,
    });
    return result.count;
  }

  // ==================== COBROS DEL PROFESIONAL ====================

  /** PK del perfil profesional del usuario, o null si no tiene. */
  async findProfessionalIdByUserId(userId: number): Promise<number | null> {
    const professional = await this.prisma.extended.professionals.findUnique({
      where: { userId },
      select: { id: true },
    });
    return professional?.id ?? null;
  }

  /** `userId` de la cuenta de un profesional, o null si no existe. */
  async findProfessionalUserId(professionalId: number): Promise<number | null> {
    const professional = await this.prisma.extended.professionals.findUnique({
      where: { id: professionalId },
      select: { userId: true },
    });
    return professional?.userId ?? null;
  }

  /** Cobros paginados de un profesional. Sin relaciones del pagador. */
  async findReceivedPayments(
    professionalId: number,
    query: PaginationQueryDTO & Record<string, unknown>,
  ) {
    return PrismaPaginationUtil.paginate<ReceivedPaymentWithRelations>(
      this.prisma.extended.payments,
      query,
      {
        defaultOrderByField: 'createdAt',
        include: serviceRefInclude,
        where: { professionalId },
      },
    );
  }

  async findReceivedPayment(
    professionalId: number,
    referenceId: string,
  ): Promise<ReceivedPaymentWithRelations | null> {
    return this.prisma.extended.payments.findFirst({
      where: { referenceId, professionalId },
      include: serviceRefInclude,
    });
  }

  // ==================== PASARELA ====================

  /** Pagos PENDING con sesión de pasarela creada hace más de `olderThan` (conciliación). */
  async findPendingGatewayPayments(olderThan: Date, limit: number) {
    return this.prisma.extended.payments.findMany({
      where: {
        status: { in: [PaymentStatus.PENDING, PaymentStatus.PROCESSING] },
        gatewaySessionId: { not: null },
        createdAt: { lt: olderThan },
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
      include: serviceRefInclude,
    });
  }

  /**
   * Resultado de la pasarela sobre un pago PENDING/PROCESSING, de forma atómica e idempotente: el
   * `updateMany` condicional deja pasar UNA sola vez; si ya estaba resuelto devuelve false y no
   * se repiten efectos (recibo, notificación).
   */
  async finalizeGatewayPayment(
    paymentId: number,
    outcome:
      | {
          kind: 'APPROVED';
          operationNumber?: string;
          authorizationCode?: string;
          transactionDate?: string;
        }
      | { kind: 'REJECTED'; reason: string },
  ): Promise<boolean> {
    return this.prisma.extended.$transaction(async (tx) => {
      const now = new Date();
      const approved = outcome.kind === 'APPROVED';
      const res = await tx.payments.updateMany({
        where: {
          id: paymentId,
          status: { in: [PaymentStatus.PENDING, PaymentStatus.PROCESSING] },
        },
        data: approved
          ? {
              status: PaymentStatus.COMPLETED,
              paidAt: now,
              processedAt: now,
              failedAt: null,
              failureReason: null,
              gatewayOperationNumber: outcome.operationNumber ?? null,
              externalTransactionId: outcome.operationNumber ?? null,
              paymentDetails: {
                authorizationCode: outcome.authorizationCode ?? null,
                transactionDate: outcome.transactionDate ?? null,
              },
            }
          : {
              status: PaymentStatus.FAILED,
              failedAt: now,
              failureReason: outcome.reason,
            },
      });
      if (res.count === 0) return false;
      await tx.paymentTransaction.updateMany({
        where: {
          paymentId,
          type: TransactionType.PAYMENT,
          status: {
            in: [TransactionStatus.PENDING, TransactionStatus.PROCESSING],
          },
        },
        data: approved
          ? { status: TransactionStatus.COMPLETED, processedAt: now }
          : {
              status: TransactionStatus.FAILED,
              failedAt: now,
              failureReason:
                outcome.kind === 'REJECTED' ? outcome.reason : null,
            },
      });
      return true;
    });
  }

  /** Pasarela informó VOIDED (reversa total hecha fuera de TekoApp): COMPLETED -> REFUNDED. */
  async markPaymentVoided(
    paymentId: number,
    totalAmount: number,
  ): Promise<boolean> {
    const res = await this.prisma.extended.payments.updateMany({
      where: { id: paymentId, status: PaymentStatus.COMPLETED },
      data: {
        status: PaymentStatus.REFUNDED,
        refundDetails: {
          refundedAmount: totalAmount,
          refundReason: 'gateway_voided',
          refundedAt: new Date().toISOString(),
          lastRefundMethod: 'GATEWAY',
        },
      },
    });
    return res.count > 0;
  }

  // ==================== MÉTODOS DE PAGO ====================

  /**
   * Marca un método como default de forma atómica: limpia el default anterior y setea el nuevo
   * dentro de la misma transacción. Evita que dos "marcar default" concurrentes dejen dos
   * métodos con `isDefault=true` — el `updateMany` de ambas transacciones apunta a las mismas
   * filas candidatas, así que Postgres serializa la segunda detrás de la primera (bloqueo de
   * fila bajo READ COMMITTED, mismo mecanismo que `executeRefund`).
   */
  async setPaymentMethodAsDefault(
    id: number,
    userId: number,
    data: Prisma.PaymentMethodEntityUpdateInput,
  ): Promise<PaymentMethodEntity> {
    return this.prisma.extended.$transaction(async (tx) => {
      // DEF-BE-045: el `updateMany` de abajo no serializa dos "set default" concurrentes sobre
      // métodos DISTINTOS (cada uno limpia las filas que ve y luego marca la suya, y quedan dos
      // defaults). El advisory lock por usuario las pone en fila.
      await this.lockUserPaymentMethods(
        tx as unknown as Prisma.TransactionClient,
        userId,
      );
      await tx.paymentMethodEntity.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
      return tx.paymentMethodEntity.update({ where: { id }, data });
    });
  }

  /** Serializa las escrituras de default/baja de métodos de pago de un mismo usuario. */
  private async lockUserPaymentMethods(
    tx: Prisma.TransactionClient,
    userId: number,
  ): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_PAYMENT_METHODS_BY_USER}::int, ${userId}::int)`;
  }

  async createPaymentMethod(
    data: Prisma.PaymentMethodEntityUncheckedCreateInput,
  ): Promise<PaymentMethodEntity> {
    if (!data.isDefault) {
      return await this.prisma.extended.paymentMethodEntity.create({ data });
    }
    // DEF-BE-033: un alta con `isDefault=true` tiene que desmarcar el default anterior (antes
    // quedaban dos defaults, incluso en secuencia) y, bajo el mismo lock que "set default",
    // dos altas simultáneas tampoco pueden dejar dos.
    return this.prisma.extended.$transaction(async (tx) => {
      await this.lockUserPaymentMethods(
        tx as unknown as Prisma.TransactionClient,
        data.userId,
      );
      await tx.paymentMethodEntity.updateMany({
        where: { userId: data.userId, isDefault: true },
        data: { isDefault: false },
      });
      return tx.paymentMethodEntity.create({ data });
    });
  }

  async findAllPaymentMethods(userId: number): Promise<PaymentMethodEntity[]> {
    return await this.prisma.extended.paymentMethodEntity.findMany({
      where: { userId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
  }

  /** Busca un método de pago por su referenceId (UUID) validando pertenencia al usuario. */
  async findPaymentMethodByReferenceId(
    referenceId: string,
    userId: number,
  ): Promise<PaymentMethodEntity | null> {
    return await this.prisma.extended.paymentMethodEntity.findFirst({
      where: { referenceId, userId },
    });
  }

  async countActivePaymentMethods(userId: number): Promise<number> {
    return this.prisma.extended.paymentMethodEntity.count({
      where: { userId, isActive: true },
    });
  }

  /**
   * Desactiva un método de pago solo si no es el único activo del usuario — atómico vía
   * `SELECT ... FOR UPDATE` sobre todos los métodos activos del usuario dentro de una
   * transacción: fuerza a que una segunda baja concurrente del mismo usuario espere a que esta
   * transacción termine antes de contar, evitando que dos bajas simultáneas (sobre métodos
   * distintos) dejen al usuario con 0 métodos activos. Devuelve `false` sin efecto si era el
   * único activo.
   */
  async deactivatePaymentMethodIfNotLast(
    id: number,
    userId: number,
  ): Promise<boolean> {
    return this.prisma.extended.$transaction(async (tx) => {
      // DEF-BE-044: la tabla real es `payment_methods` (`@@map`); con el nombre del modelo el
      // `SELECT ... FOR UPDATE` fallaba (42P01) y DELETE /payments/methods/:id daba 500 siempre.
      const activeMethods = await tx.$queryRaw<{ id: number }[]>`
        SELECT id FROM payment_methods
        WHERE user_id = ${userId} AND is_active = true
        FOR UPDATE
      `;
      if (activeMethods.length <= 1) {
        return false;
      }
      await tx.paymentMethodEntity.update({
        where: { id },
        data: { isActive: false },
      });
      return true;
    });
  }

  async updatePaymentMethod(
    id: number,
    data: Prisma.PaymentMethodEntityUpdateInput,
  ): Promise<PaymentMethodEntity> {
    return await this.prisma.extended.paymentMethodEntity.update({
      where: { id },
      data,
    });
  }

  // ==================== TRANSACCIONES Y REEMBOLSOS ====================

  /**
   * Reembolsa un pago de forma atómica: bloquea la fila (`SELECT ... FOR UPDATE`) antes de
   * validar estado/monto disponible y escribir, dentro de la MISMA transacción. Sin este lock,
   * dos reembolsos concurrentes sobre el mismo pago pueden leer el mismo `refundedAmount`
   * acumulado antes de que ninguno escriba, y el segundo en confirmar pisa (no suma) el
   * resultado del primero — riesgo real de doble reembolso o de perder el registro de uno de
   * los dos. Son reembolsables los pagos en COMPLETED o PARTIAL_REFUNDED (para permitir
   * reembolsos parciales sucesivos sobre el mismo pago); cualquier otro estado (REFUNDED,
   * PENDING, PROCESSING, FAILED, CANCELLED) se rechaza con el mismo mensaje.
   *
   * `paymentId` es la PK interna (Int) ya resuelta en la capa API; el `SELECT ... FOR UPDATE`
   * usa el valor directamente (sin cast `::uuid`, que rompería contra una columna integer).
   *
   * `disputeReferenceId` (I-03): cuando el reembolso es consecuencia de adjudicar una disputa,
   * se persiste dentro del mismo `refundDetails` JSON para que el reembolso sea trazable hacia la
   * disputa que lo justificó (recorrido inverso: desde `PaymentDisputes` ya se llega al pago por
   * `paymentId`, no hace falta una FK nueva en `Payments`).
   *
   * `tx` (I-03): permite que `PaymentDisputesDbService.resolve` dispare este reembolso DENTRO de
   * la misma transacción que marca la disputa como resuelta (mismo patrón de
   * `UserRolesDBService.replaceUserRoles`/`UsersDbService`: `tx` opcional, cast
   * `as unknown as Prisma.TransactionClient` en el caller). Sin `tx`, se abre una transacción
   * propia — comportamiento sin cambios para los callers existentes (reembolso directo de staff).
   */
  async executeRefund(
    paymentId: number,
    refundAmount: number,
    reason: string,
    disputeReferenceId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<Payments> {
    const { payment } = await this.reserveRefund(
      paymentId,
      refundAmount,
      reason,
      {
        disputeReferenceId,
        tx,
      },
    );
    return payment;
  }

  /**
   * Núcleo del reembolso (misma lógica atómica de siempre, bajo `SELECT ... FOR UPDATE`) más la
   * decisión GATEWAY/MANUAL: `decide` se evalúa DENTRO del lock con los datos reales del pago
   * (reembolsado previo, aprobación, provider). Reserva el monto (estado + refundDetails) y crea la
   * transacción REFUND: MANUAL queda PENDING (pendiente de confirmación de staff), GATEWAY queda
   * PROCESSING hasta que el llamador ejecute `gateway.refund` y la complete o la revierta
   * (`completeRefundTransaction` / `rollbackRefund`).
   */
  async reserveRefund(
    paymentId: number,
    refundAmount: number,
    reason: string,
    opts: {
      disputeReferenceId?: string;
      tx?: Prisma.TransactionClient;
      decide?: (ctx: RefundDecisionContext) => RefundPlan;
    } = {},
  ): Promise<{
    payment: Payments;
    transaction: PaymentTransaction;
    plan: RefundPlan;
  }> {
    const { disputeReferenceId, tx, decide } = opts;
    const run = async (client: Prisma.TransactionClient) => {
      const locked = await client.$queryRaw<
        {
          id: number;
          status: PaymentStatus;
          total_amount: Prisma.Decimal;
          refund_details: Prisma.JsonValue | null;
          paid_at?: Date | null;
          processed_at?: Date | null;
          gateway_provider?: string | null;
          gateway_operation_number?: string | null;
        }[]
      >`SELECT id, status, total_amount, refund_details, paid_at, processed_at, gateway_provider, gateway_operation_number FROM payments WHERE id = ${paymentId} FOR UPDATE`;
      const payment = locked[0];

      if (!payment) {
        throw new NotFoundException(t('payments.NOT_FOUND'));
      }
      if (
        payment.status !== PaymentStatus.COMPLETED &&
        payment.status !== PaymentStatus.PARTIAL_REFUNDED
      ) {
        throw new BadRequestException(
          t('payments.ONLY_COMPLETED_CAN_BE_REFUNDED'),
        );
      }

      const currentRefundDetails = payment.refund_details as Record<
        string,
        unknown
      > | null;
      const currentlyRefunded =
        typeof currentRefundDetails?.refundedAmount === 'number'
          ? currentRefundDetails.refundedAmount
          : 0;
      const totalAmountNum = Number(payment.total_amount);
      const availableToRefund = totalAmountNum - currentlyRefunded;

      if (refundAmount > availableToRefund) {
        throw new BadRequestException(t('payments.REFUND_EXCEEDS_AVAILABLE'));
      }

      const plan: RefundPlan = decide
        ? decide({
            amount: refundAmount,
            totalAmount: totalAmountNum,
            alreadyRefunded: currentlyRefunded,
            paidAt: payment.paid_at ?? payment.processed_at ?? null,
            gatewayProvider: payment.gateway_provider ?? null,
            hasOperationNumber: Boolean(payment.gateway_operation_number),
          })
        : {
            method: 'MANUAL',
            reason: disputeReferenceId
              ? 'DISPUTE_RESOLUTION'
              : 'NOT_PROCESSED_BY_GATEWAY',
          };

      const newTotalRefunded = currentlyRefunded + refundAmount;
      const isFullRefund = newTotalRefunded >= totalAmountNum;

      const transaction = await client.paymentTransaction.create({
        data: {
          payment: { connect: { id: paymentId } },
          type: TransactionType.REFUND,
          amount: refundAmount,
          status:
            plan.method === 'MANUAL'
              ? TransactionStatus.PENDING
              : TransactionStatus.PROCESSING,
          description: `Reembolso: ${reason}`,
          externalTransactionId: `refund-${paymentId}-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}`,
          transactionDetails: {
            method: plan.method,
            ...(plan.reason ? { reason: plan.reason } : {}),
            refundReason: reason,
          },
        },
      });

      const updated = await client.payments.update({
        where: { id: paymentId },
        data: {
          status: isFullRefund
            ? PaymentStatus.REFUNDED
            : PaymentStatus.PARTIAL_REFUNDED,
          refundDetails: {
            refundedAmount: newTotalRefunded,
            refundReason: reason,
            refundedAt: new Date().toISOString(),
            lastRefundMethod: plan.method,
            ...(plan.reason ? { lastRefundReason: plan.reason } : {}),
            ...(disputeReferenceId ? { disputeReferenceId } : {}),
          },
        },
      });
      return { payment: updated, transaction, plan };
    };

    if (tx) return run(tx);
    return this.prisma.extended.$transaction((innerTx) =>
      run(innerTx as unknown as Prisma.TransactionClient),
    );
  }

  /**
   * Cierra una transacción de reembolso GATEWAY ya ejecutada por la pasarela. `false` si ya no
   * estaba PROCESSING.
   */
  async completeRefundTransaction(
    transactionId: number,
    gatewayReference: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const result = await (
      tx ?? this.prisma.extended
    ).paymentTransaction.updateMany({
      where: { id: transactionId, status: TransactionStatus.PROCESSING },
      data: {
        status: TransactionStatus.COMPLETED,
        processedAt: new Date(),
        externalReference: gatewayReference,
      },
    });
    return result.count === 1;
  }

  /**
   * Compensación cuando `gateway.refund` falla DESPUÉS de reservar el monto: devuelve el saldo
   * reembolsable (bajo lock) y marca la transacción FAILED, para no dejar un reembolso fantasma.
   * Solo actúa si la transacción sigue PROCESSING; `false` si ya estaba cerrada.
   */
  async rollbackRefund(
    paymentId: number,
    transactionId: number,
    amount: number,
    failureReason: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const run = async (client: Prisma.TransactionClient) => {
      const locked = await client.$queryRaw<
        {
          refund_details: Prisma.JsonValue | null;
          total_amount: Prisma.Decimal;
        }[]
      >`SELECT refund_details, total_amount FROM payments WHERE id = ${paymentId} FOR UPDATE`;
      const row = locked[0];
      if (!row) return false;
      const claimed = await client.paymentTransaction.updateMany({
        where: { id: transactionId, status: TransactionStatus.PROCESSING },
        data: {
          status: TransactionStatus.FAILED,
          failedAt: new Date(),
          failureReason,
        },
      });
      if (claimed.count === 0) return false;
      const details = (row.refund_details ?? {}) as Record<string, unknown>;
      const current =
        typeof details.refundedAmount === 'number' ? details.refundedAmount : 0;
      const next = Math.max(0, current - amount);
      await client.payments.update({
        where: { id: paymentId },
        data: {
          status:
            next <= 0
              ? PaymentStatus.COMPLETED
              : PaymentStatus.PARTIAL_REFUNDED,
          refundDetails:
            next <= 0 ? Prisma.DbNull : { ...details, refundedAmount: next },
        },
      });
      return true;
    };

    if (tx) return run(tx);
    return this.prisma.extended.$transaction((innerTx) =>
      run(innerTx as unknown as Prisma.TransactionClient),
    );
  }

  /** Reembolsos manuales a la espera de que staff confirme la transferencia. */
  async findPendingManualRefunds() {
    return this.prisma.extended.paymentTransaction.findMany({
      where: {
        type: TransactionType.REFUND,
        status: TransactionStatus.PENDING,
      },
      orderBy: { createdAt: 'asc' },
      include: { payment: { select: { referenceId: true } } },
    });
  }

  /**
   * Staff confirma un reembolso MANUAL (PENDING -> COMPLETED) con nota y autor. Condicional: si ya
   * estaba confirmado devuelve null (idempotente, sin doble registro).
   */
  async confirmManualRefund(
    paymentId: number,
    transactionReferenceId: string,
    confirmedBy: { actor: StaffActor; note: string },
  ): Promise<PaymentTransaction | null> {
    return this.prisma.extended.$transaction(async (client) => {
      const txn = await client.paymentTransaction.findFirst({
        where: {
          referenceId: transactionReferenceId,
          paymentId,
          type: TransactionType.REFUND,
        },
      });
      if (!txn) throw new NotFoundException(t('payments.REFUND_NOT_FOUND'));
      const details = (txn.transactionDetails ?? {}) as Record<string, unknown>;
      if (details.method !== 'MANUAL') {
        throw new BadRequestException(t('payments.REFUND_NOT_MANUAL'));
      }
      const res = await client.paymentTransaction.updateMany({
        where: { id: txn.id, status: TransactionStatus.PENDING },
        data: {
          status: TransactionStatus.COMPLETED,
          processedAt: new Date(),
          transactionDetails: {
            ...details,
            confirmedBy: confirmedBy.actor.referenceId,
            // Solo si quien confirma es un `Users`: un staff externo no tiene id numérico.
            ...(confirmedBy.actor.userId
              ? { confirmedByUserId: confirmedBy.actor.userId }
              : {}),
            confirmedAt: new Date().toISOString(),
            confirmationNote: confirmedBy.note,
          } as Prisma.InputJsonValue,
        },
      });
      if (res.count === 0) return null;
      return client.paymentTransaction.findUnique({ where: { id: txn.id } });
    });
  }

  async findTransactionByExternalId(
    externalTransactionId: string,
  ): Promise<PaymentTransaction | null> {
    return this.prisma.extended.paymentTransaction.findUnique({
      where: { externalTransactionId },
    });
  }

  async updateTransactionAndPaymentStatus(
    transactionId: number,
    paymentId: number,
    tStatus: TransactionStatus,
    pStatus: PaymentStatus,
    failureReason?: string,
  ): Promise<void> {
    await this.prisma.extended.$transaction(async (tx) => {
      await tx.paymentTransaction.update({
        where: { id: transactionId },
        data: {
          status: tStatus,
          processedAt:
            tStatus === TransactionStatus.COMPLETED ? new Date() : undefined,
          failedAt:
            tStatus === TransactionStatus.FAILED ? new Date() : undefined,
          failureReason,
        },
      });

      await tx.payments.update({
        where: { id: paymentId },
        data: {
          status: pStatus,
          processedAt:
            pStatus === PaymentStatus.COMPLETED ? new Date() : undefined,
          failedAt: pStatus === PaymentStatus.FAILED ? new Date() : undefined,
          failureReason,
        },
      });
    });
  }

  // ==================== ESTADÍSTICAS ====================

  async getPaymentSummary(userId?: number, professionalId?: number) {
    const whereClause: Prisma.PaymentsWhereInput = {
      ...(userId && { userId }),
      ...(professionalId && { professionalId }),
    };

    const [totalStats, completedStats, failedStats, pendingStats] =
      await Promise.all([
        this.prisma.extended.payments.aggregate({
          where: whereClause,
          _count: { id: true },
          _sum: { totalAmount: true },
        }),
        this.prisma.extended.payments.count({
          where: { ...whereClause, status: PaymentStatus.COMPLETED },
        }),
        this.prisma.extended.payments.count({
          where: { ...whereClause, status: PaymentStatus.FAILED },
        }),
        this.prisma.extended.payments.count({
          where: { ...whereClause, status: PaymentStatus.PENDING },
        }),
      ]);

    return {
      totalPayments: totalStats._count.id,
      totalAmount: Number(totalStats._sum.totalAmount || 0),
      successfulPayments: completedStats,
      failedPayments: failedStats,
      pendingPayments: pendingStats,
    };
  }

  async getPaymentTrends(days: number, userId?: number) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // En Prisma, los agrupamientos por fecha (DATE) requieren $queryRaw
    // Adaptado de forma segura contra inyecciones SQL
    const trends = await this.prisma.extended.$queryRaw`
      SELECT
        DATE(created_at) as date,
        COUNT(*)::int as "totalPayments",
        COALESCE(SUM(total_amount), 0)::float as "totalAmount",
        COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END)::int as "successfulPayments",
        COUNT(CASE WHEN status = 'FAILED' THEN 1 END)::int as "failedPayments"
      FROM payments
      WHERE created_at >= ${startDate}
      ${userId ? Prisma.sql`AND user_id = ${userId}` : Prisma.empty}
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `;
    return trends;
  }
}
