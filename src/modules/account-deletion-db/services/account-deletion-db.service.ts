import { Injectable } from '@nestjs/common';
import {
  ContractStatus,
  Prisma,
  ProfessionalStatus,
  RatingType,
  UserStatus,
} from '@prisma/client';
import { PrismaDatasource } from '@core/database/services/prisma.service';

const userDueForAnonymizationInclude = {
  professionals: { include: { professionalDocuments: true } },
} satisfies Prisma.UsersInclude;

export type UserDueForAnonymization = Prisma.UsersGetPayload<{
  include: typeof userDueForAnonymizationInclude;
}>;

/** Lo que queda por borrar fuera de Postgres una vez confirmada la transacción. Sin PII. */
export interface AccountPurgeData {
  userId: number;
  /** Para purgar la ubicación en Redis y Mongo; ausente si la cuenta no era profesional. */
  professionalId?: number;
  referenceId: string;
  s3Keys: string[];
  s3Prefixes: string[];
}

// El `tx` del cliente extendido no es asignable a `Prisma.TransactionClient`.
type Tx = Omit<
  PrismaDatasource['extended'],
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

type AuditRecords = [table: string, ids: (number | string)[]];

// La anonimización recorre muchas tablas y el historial de auditoría: el límite por defecto de una
// transacción interactiva (5s) no alcanza.
const ANONYMIZATION_TIMEOUT = { maxWait: 10_000, timeout: 120_000 };

// Columnas de autoría que en algunos flujos guardan el email del usuario.
const AUTHOR_FIELDS = ['createdBy', 'lastChangedBy'];

@Injectable()
export class AccountDeletionDbService {
  constructor(private readonly prisma: PrismaDatasource) {}

  /**
   * Solo escribe si el usuario sigue `ACTIVE` — evita pisar un estado que cambió entre la
   * verificación de bloqueantes y esta escritura (ver `.agents/rules/typescript.md`, convención
   * de `updateMany` condicional).
   */
  async requestDeletion(
    userId: number,
    requestedAt: Date,
    scheduledAt: Date,
  ): Promise<number> {
    const result = await this.prisma.extended.users.updateMany({
      where: { id: userId, status: UserStatus.ACTIVE },
      data: {
        status: UserStatus.PENDING_DELETION,
        deletionRequestedAt: requestedAt,
        deletionScheduledAt: scheduledAt,
      },
    });
    return result.count;
  }

  /** Estado actual de la cuenta (para explicar por qué no se pudo escribir el pedido). */
  async findStatus(userId: number): Promise<UserStatus | null> {
    const user = await this.prisma.extended.users.findUnique({
      where: { id: userId },
      select: { status: true },
    });
    return user?.status ?? null;
  }

  /** Solo escribe si el usuario sigue `PENDING_DELETION` — mismo criterio que `requestDeletion`. */
  async cancelDeletion(userId: number): Promise<number> {
    const result = await this.prisma.extended.users.updateMany({
      where: { id: userId, status: UserStatus.PENDING_DELETION },
      data: {
        status: UserStatus.ACTIVE,
        deletionRequestedAt: null,
        deletionScheduledAt: null,
      },
    });
    return result.count;
  }

  async findDueForAnonymization(): Promise<UserDueForAnonymization[]> {
    return this.prisma.extended.users.findMany({
      where: {
        status: UserStatus.PENDING_DELETION,
        deletionScheduledAt: { lte: new Date() },
      },
      include: userDueForAnonymizationInclude,
    });
  }

  /**
   * Anonimiza una cuenta vencida en una sola transacción. Cruza muchas tablas que en el resto del
   * repo viven cada una en su módulo `-db`: acá se hace directo porque es una operación atómica
   * única de este feature (partirla entre servicios no es practicable con Prisma). Se conservan los
   * registros contables y legales (pagos, contratos, aceptaciones) sin los datos personales que
   * los acompañan — ver openspec/decisions.md, "Baja de cuenta: anonimización completa".
   *
   * Devuelve `null` si el usuario ya no está `PENDING_DELETION` (se canceló entre el barrido y
   * esta llamada): en ese caso el caller NO debe borrar nada fuera de Postgres.
   */
  async anonymizeUser(
    user: UserDueForAnonymization,
  ): Promise<AccountPurgeData | null> {
    return this.applyAnonymization(user, UserStatus.PENDING_DELETION);
  }

  /**
   * DEF-BE-077: borrado lógico de una cuenta que nunca se verificó (`PENDING_VERIFICATION`).
   * No tiene ventana de gracia (nunca operó) y reutiliza la misma anonimización que una cuenta
   * verificada. Devuelve `null` si la cuenta ya no está `PENDING_VERIFICATION`.
   */
  async deleteUnverifiedUser(userId: number): Promise<AccountPurgeData | null> {
    const user = await this.prisma.extended.users.findFirst({
      where: { id: userId, status: UserStatus.PENDING_VERIFICATION },
      include: userDueForAnonymizationInclude,
    });
    if (!user) return null;
    return this.applyAnonymization(user, UserStatus.PENDING_VERIFICATION);
  }

  /**
   * Las listas de keys (fotos de servicios, bitácora, evidencias, avatar) las arma el cliente y
   * pueden apuntar a un archivo de otra cuenta: después de anonimizar, una key que algún registro
   * sigue referenciando no se borra.
   */
  async isKeyReferenced(key: string): Promise<boolean> {
    const db = this.prisma.extended;
    const counts = await Promise.all([
      db.professionalDocuments.count({ where: { fileKey: key } }),
      db.professionalPortfolioItems.count({ where: { fileKey: key } }),
      db.users.count({ where: { avatarKey: key } }),
      db.contracts.count({ where: { pdfKey: key } }),
      db.serviceProgressEntries.count({ where: { images: { has: key } } }),
      db.services.count({ where: { images: { has: key } } }),
      db.paymentDisputes.count({ where: { evidenceKeys: { has: key } } }),
    ]);
    return counts.some((count) => count > 0);
  }

  private async applyAnonymization(
    user: UserDueForAnonymization,
    fromStatus: UserStatus,
  ): Promise<AccountPurgeData | null> {
    const placeholder = `deleted+${user.referenceId}@invalid`;

    return this.prisma.extended.$transaction(async (tx) => {
      // Primera escritura y condicional: si la baja se canceló, no se toca nada.
      const updated = await tx.users.updateMany({
        where: { id: user.id, status: fromStatus },
        data: {
          email: placeholder,
          firstName: 'Usuario',
          lastName: 'eliminado',
          documentNumber: null,
          phoneNumber: null,
          unverifiedEmail: null,
          avatarKey: null,
          lastLogin: null,
          shareContactInfo: false,
          changedReason: null,
          status: UserStatus.DELETED,
        },
      });
      if (updated.count === 0) return null;

      const professional = await this.anonymizeProfessional(tx, user);
      const client = await this.anonymizeClientData(tx, user.id);
      const activity = await this.anonymizeActivity(
        tx,
        user.id,
        user.professionals?.id,
      );
      const account = await this.removeAccountData(tx, user.id);
      await this.replaceAuthorEmail(tx, user.email, placeholder);
      // Va al final: cada escritura anterior dejó en la auditoría la versión previa de la fila.
      await this.redactAuditLog(tx, user, placeholder, [
        ['users', [user.id]],
        ...professional.audit,
        ...client.audit,
        ...activity.audit,
        ...account.audit,
      ]);

      const s3Keys = [
        user.avatarKey,
        ...professional.keys,
        ...client.keys,
        ...activity.keys,
      ].filter((key): key is string => !!key);

      return {
        userId: user.id,
        professionalId: user.professionals?.id,
        referenceId: user.referenceId,
        s3Keys: [...new Set(s3Keys)],
        s3Prefixes: [`onboarding/merchants/${user.referenceId}/`],
      };
    }, ANONYMIZATION_TIMEOUT);
  }

  private async anonymizeProfessional(
    tx: Tx,
    user: UserDueForAnonymization,
  ): Promise<{ keys: (string | null)[]; audit: AuditRecords[] }> {
    const professional = user.professionals;
    if (!professional) return { keys: [], audit: [] };
    const professionalId = professional.id;

    const portfolio = await tx.professionalPortfolioItems.findMany({
      where: { professionalId },
      select: { id: true, fileKey: true },
    });
    const requests = await tx.serviceRequests.findMany({
      where: { professionalId },
      select: { id: true },
    });
    const budgets = await tx.budgetOptions.findMany({
      where: { serviceRequest: { professionalId } },
      select: { id: true },
    });

    await tx.professionals.update({
      where: { id: professionalId },
      data: {
        status: ProfessionalStatus.SUSPENDED,
        isActive: false,
        // La última ubicación es un dato personal: se borra y el perfil queda fuera del mapa
        // (DEF-BE-078).
        isOnline: false,
        isAvailable: false,
        currentLatitude: null,
        currentLongitude: null,
        lastLocationUpdate: null,
        description: '',
        skills: [],
        certifications: [],
      },
    });
    await tx.professionalDocuments.updateMany({
      where: { professionalId },
      data: { fileKey: null, metadata: Prisma.DbNull, rejectionReason: null },
    });
    await tx.professionalPortfolioItems.deleteMany({
      where: { professionalId },
    });
    await tx.serviceRequests.updateMany({
      where: { professionalId },
      data: { message: null },
    });
    await tx.budgetOptions.updateMany({
      where: { serviceRequest: { professionalId } },
      data: { description: null },
    });

    return {
      keys: [
        ...professional.professionalDocuments.map((d) => d.fileKey),
        ...portfolio.map((item) => item.fileKey),
      ],
      audit: [
        ['professionals', [professionalId]],
        [
          'professional_documents',
          professional.professionalDocuments.map((d) => d.id),
        ],
        ['professional_portfolio_items', portfolio.map((p) => p.id)],
        ['service_requests', requests.map((r) => r.id)],
        ['budget_options', budgets.map((b) => b.id)],
      ],
    };
  }

  /** Direcciones, ubicaciones y texto libre de lo que el usuario pidió como cliente. */
  private async anonymizeClientData(
    tx: Tx,
    userId: number,
  ): Promise<{ keys: string[]; audit: AuditRecords[] }> {
    const services = await tx.services.findMany({
      where: { userId },
      select: { id: true, images: true },
    });
    const requests = await tx.serviceRequests.findMany({
      where: { service: { userId } },
      select: { id: true },
    });

    await tx.services.updateMany({
      where: { userId },
      data: {
        title: 'Servicio eliminado',
        description: 'Contenido eliminado',
        address: 'Dirección eliminada',
        latitude: 0,
        longitude: 0,
        additionalNotes: null,
        images: [],
        cancellationReason: null,
      },
    });
    await tx.serviceRequests.updateMany({
      where: { service: { userId } },
      data: { message: null },
    });

    return {
      keys: services.flatMap((s) => s.images),
      audit: [
        ['services', services.map((s) => s.id)],
        ['service_requests', requests.map((r) => r.id)],
      ],
    };
  }

  /** Bitácora, reseñas, pagos, disputas, contratos y consentimientos, en cualquiera de los roles. */
  private async anonymizeActivity(
    tx: Tx,
    userId: number,
    professionalId: number | undefined,
  ): Promise<{ keys: string[]; audit: AuditRecords[] }> {
    const asProfessional = professionalId ? [{ professionalId }] : [];
    const progressWhere: Prisma.ServiceProgressEntriesWhereInput = {
      OR: [{ service: { userId } }, ...asProfessional],
    };
    const ratingWhere: Prisma.RatingWhereInput = {
      OR: [{ userId }, ...asProfessional],
    };

    const progress = await tx.serviceProgressEntries.findMany({
      where: progressWhere,
      select: { id: true, images: true },
    });
    const ratings = await tx.rating.findMany({
      where: ratingWhere,
      select: { id: true },
    });
    const disputes = await tx.paymentDisputes.findMany({
      where: { openedByUserId: userId },
      select: { id: true, evidenceKeys: true },
    });
    const payments = await tx.payments.findMany({
      where: { userId },
      select: { id: true },
    });

    await tx.serviceProgressEntries.updateMany({
      where: progressWhere,
      data: { note: null, images: [] },
    });
    // El puntaje se conserva (alimenta el promedio); el texto y el vínculo visible al autor, no.
    await tx.rating.updateMany({
      where: ratingWhere,
      data: { review: null, criteria: Prisma.DbNull, reportReason: null },
    });
    await tx.rating.updateMany({
      where: {
        OR: [
          { userId, type: RatingType.CLIENT_TO_PROFESSIONAL },
          ...(professionalId
            ? [{ professionalId, type: RatingType.PROFESSIONAL_TO_CLIENT }]
            : []),
        ],
      },
      data: { isAnonymous: true },
    });
    await tx.paymentDisputes.updateMany({
      where: { openedByUserId: userId },
      data: {
        description: 'Contenido eliminado',
        evidenceKeys: [],
        resolutionNotes: null,
      },
    });
    await tx.refundRequests.updateMany({
      where: { requestedByUserId: userId },
      data: { reason: 'Contenido eliminado' },
    });
    await tx.payments.updateMany({
      where: { userId },
      data: { paymentDetails: Prisma.DbNull, description: null },
    });
    await tx.paymentTransaction.updateMany({
      where: { payment: { userId } },
      data: { webhookData: Prisma.DbNull },
    });
    // Un contrato firmado conserva su contenido y firmas; el resto pierde el nombre tipeado.
    await tx.contracts.updateMany({
      where: { clientUserId: userId, status: { not: ContractStatus.SIGNED } },
      data: { clientSignatureName: null },
    });
    if (professionalId) {
      await tx.contracts.updateMany({
        where: { professionalId, status: { not: ContractStatus.SIGNED } },
        data: { professionalSignatureName: null },
      });
    }
    await tx.userConsents.updateMany({
      where: { userId },
      data: { ipAddress: null, userAgent: null },
    });
    await tx.contentConsentGrants.updateMany({
      where: { uploaderUserId: userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.aiContentDisclosures.updateMany({
      where: { declaredByUserId: userId },
      data: { note: null },
    });

    return {
      keys: [
        ...progress.flatMap((p) => p.images),
        ...disputes.flatMap((d) => d.evidenceKeys),
      ],
      audit: [
        ['service_progress_entries', progress.map((p) => p.id)],
        ['ratings', ratings.map((r) => r.id)],
        ['payment_disputes', disputes.map((d) => d.id)],
        // Los pagos conservan su historial contable: ver `redactAuditLog`.
        ['payments', payments.map((p) => p.id)],
      ],
    };
  }

  /**
   * Credenciales (hash activo e histórico, OBS-W4-03), canales de notificación y medios de pago
   * guardados: no tienen razón de conservarse.
   */
  private async removeAccountData(
    tx: Tx,
    userId: number,
  ): Promise<{ audit: AuditRecords[] }> {
    const where = { userId };
    const select = { id: true };
    const credentials = await tx.userCredentials.findMany({ where, select });
    const push = await tx.pushSubscriptions.findMany({ where, select });
    const fcm = await tx.fcmTokens.findMany({ where, select });
    const preferences = await tx.notificationPreferences.findMany({
      where,
      select,
    });
    const sessions = await tx.userSession.findMany({ where, select });
    const mfa = await tx.userMfa.findMany({ where, select });
    const mfaCodes = await tx.userMfaRecoveryCode.findMany({
      where: { mfa: where },
      select,
    });

    await tx.userCredentials.deleteMany({ where });
    await tx.userSession.deleteMany({ where });
    await tx.userMfaRecoveryCode.deleteMany({ where: { mfa: where } });
    await tx.userMfa.deleteMany({ where });
    await tx.pushSubscriptions.deleteMany({ where });
    await tx.fcmTokens.deleteMany({ where });
    await tx.paymentMethodEntity.deleteMany({ where });
    await tx.notificationPreferences.deleteMany({ where });

    return {
      audit: [
        ['user_credentials', credentials.map((c) => c.id)],
        ['user_sessions', sessions.map((s) => s.id)],
        ['user_mfa', mfa.map((m) => m.id)],
        ['user_mfa_recovery_codes', mfaCodes.map((c) => c.id)],
        ['push_subscriptions', push.map((p) => p.id)],
        ['fcm_tokens', fcm.map((f) => f.id)],
        ['notification_preferences', preferences.map((p) => p.id)],
      ],
    };
  }

  private async replaceAuthorEmail(
    tx: Tx,
    email: string,
    placeholder: string,
  ): Promise<void> {
    const delegates = tx as unknown as Record<
      string,
      { updateMany: (args: object) => Promise<unknown> }
    >;
    for (const model of Prisma.dmmf.datamodel.models) {
      const delegate = model.name[0].toLowerCase() + model.name.slice(1);
      for (const field of model.fields) {
        if (!AUTHOR_FIELDS.includes(field.name)) continue;
        await delegates[delegate].updateMany({
          where: { [field.name]: email },
          data: { [field.name]: placeholder },
        });
      }
    }
  }

  /**
   * El trigger de auditoría guarda cada fila completa antes y después de cambiarla. Se conserva
   * quién hizo qué y cuándo, sin el contenido. SQL directo (parametrizado) porque Prisma no puede
   * filtrar por texto dentro del JSON ni quitarle claves.
   */
  private async redactAuditLog(
    tx: Tx,
    user: UserDueForAnonymization,
    placeholder: string,
    records: AuditRecords[],
  ): Promise<void> {
    for (const [table, ids] of records) {
      if (ids.length === 0) continue;
      const recordIds = ids.map(String);
      if (table === 'payments') {
        await tx.$executeRaw`
          UPDATE audit_logs
          SET old_data = old_data - 'payment_details' - 'description',
              new_data = new_data - 'payment_details' - 'description'
          WHERE table_name = ${table} AND record_id = ANY(${recordIds})`;
        continue;
      }
      await tx.$executeRaw`
        UPDATE audit_logs SET old_data = NULL, new_data = NULL
        WHERE table_name = ${table} AND record_id = ANY(${recordIds})`;
    }

    // Copias del email en filas que no son del usuario (coincidencia del valor JSON completo).
    const quotedEmail = JSON.stringify(user.email);
    await tx.$executeRaw`
      UPDATE audit_logs SET old_data = NULL, new_data = NULL
      WHERE strpos(COALESCE(old_data::text, ''), ${quotedEmail}) > 0
         OR strpos(COALESCE(new_data::text, ''), ${quotedEmail}) > 0`;
    await tx.$executeRaw`
      UPDATE audit_logs
      SET changed_by = ${placeholder}, ip_address = NULL, user_agent = NULL
      WHERE changed_by IN (${user.email}, ${user.referenceId})`;
  }
}
