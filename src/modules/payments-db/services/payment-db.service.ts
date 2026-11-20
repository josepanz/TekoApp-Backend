// src/modules/payments/services/payment-db.service.ts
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
} from '@prisma/client';

import { t } from '@common/i18n/i18n.helper';
// Include que trae el referenceId (UUID público) del servicio, y la propina (si existe) para
// exponerla en detalle/listado — ver openspec/changes/0010-tips.md. Nunca filtra la PK interna
// (Int) de ninguna relación.
const serviceRefInclude = {
  service: { select: { referenceId: true } },
  tip: true,
} satisfies Prisma.PaymentsInclude;

// Namespace (primer int) de los advisory locks transaccionales de este servicio; el segundo int
// es el id del recurso serializado (usuario, pago, etc.).
const LOCK_PAYMENT_METHODS_BY_USER = 7101;
const LOCK_PAYMENT_BY_SERVICE = 7102;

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
  } | null> {
    return this.prisma.extended.services.findUnique({
      where: { referenceId },
      select: { id: true, userId: true, status: true, professionalId: true },
    });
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
      where: { userId, serviceId },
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
        where: { userId: data.userId, serviceId: data.serviceId },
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

  async findAllPayments(
    userId?: number,
    professionalId?: number,
    status?: PaymentStatus,
  ) {
    return this.prisma.extended.payments.findMany({
      where: {
        ...(userId && { userId }),
        ...(professionalId && { professionalId }),
        ...(status && { status }),
      },
      orderBy: { createdAt: 'desc' },
      include: { users: true, professionals: true, service: true, tip: true },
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
    const run = async (client: Prisma.TransactionClient): Promise<Payments> => {
      const locked = await client.$queryRaw<
        {
          id: number;
          status: PaymentStatus;
          total_amount: Prisma.Decimal;
          refund_details: Prisma.JsonValue | null;
        }[]
      >`SELECT id, status, total_amount, refund_details FROM payments WHERE id = ${paymentId} FOR UPDATE`;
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

      const newTotalRefunded = currentlyRefunded + refundAmount;
      const isFullRefund = newTotalRefunded >= totalAmountNum;

      await client.paymentTransaction.create({
        data: {
          payment: { connect: { id: paymentId } },
          type: TransactionType.REFUND,
          amount: refundAmount,
          status: TransactionStatus.PROCESSING,
          description: `Reembolso: ${reason}`,
          externalTransactionId: `refund-${paymentId}-${Date.now()}`,
        },
      });

      return client.payments.update({
        where: { id: paymentId },
        data: {
          status: isFullRefund
            ? PaymentStatus.REFUNDED
            : PaymentStatus.PARTIAL_REFUNDED,
          refundDetails: {
            refundedAmount: newTotalRefunded,
            refundReason: reason,
            refundedAt: new Date().toISOString(),
            ...(disputeReferenceId ? { disputeReferenceId } : {}),
          },
        },
      });
    };

    if (tx) return run(tx);
    return this.prisma.extended.$transaction((innerTx) =>
      run(innerTx as unknown as Prisma.TransactionClient),
    );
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
