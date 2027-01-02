import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { UserMfa } from '@prisma/client';

import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { MFA_ISSUER, TOTP_SECRET_BYTES } from '@modules/auth/constants';
import {
  MfaAlreadyEnabledException,
  MfaInvalidCodeException,
  MfaNotEnabledException,
  MfaNotPendingException,
  MfaUnavailableException,
} from '@modules/auth/exceptions/mfa.exceptions';
import { MfaCryptoHelper } from '@modules/auth/helpers/mfa-crypto.helper';
import { TotpHelper } from '@modules/auth/helpers/totp.helper';
import {
  IMfaReencryptSummary,
  IMfaSecondFactor,
  MfaMethod,
} from '@modules/auth/interfaces/mfa.interface';
import {
  IMfaSecretRow,
  ISupportResetMfa,
} from '@modules/user-mfa-db/interfaces/user-mfa-db.interface';
import { UserMfaDbService } from '@modules/user-mfa-db/services/user-mfa-db.service';

const REENCRYPT_BATCH = 100;

/**
 * MFA TOTP de usuarios finales. Sin `MFA_ENCRYPTION_KEY` no se puede dar de alta ni verificar:
 * responde 503, así que una cuenta con MFA nunca entra sin el segundo factor.
 */
@Injectable()
export class MfaService {
  private readonly logger = new Logger(MfaService.name);

  constructor(
    private readonly mfaDb: UserMfaDbService,
    @Inject(APP_CONFIG.KEY)
    private readonly configService: ConfigType<AppConfigType>,
  ) {}

  /** Configuración activa del usuario, o `null` (sin MFA o alta sin confirmar). */
  async findEnabled(userId: number): Promise<UserMfa | null> {
    const mfa = await this.mfaDb.findByUserId(userId);
    return mfa?.enabledAt ? mfa : null;
  }

  async status(userId: number): Promise<{
    enabled: boolean;
    enabledAt: Date | null;
    recoveryCodesRemaining: number;
  }> {
    const mfa = await this.findEnabled(userId);
    return {
      enabled: !!mfa,
      enabledAt: mfa?.enabledAt ?? null,
      recoveryCodesRemaining: mfa
        ? await this.mfaDb.countUnusedRecoveryCodes(mfa.id)
        : 0,
    };
  }

  /** Genera un secreto pendiente de confirmar (reemplaza el pendiente anterior). */
  async enroll(
    userId: number,
    email: string,
  ): Promise<{ secret: string; otpauthUri: string }> {
    const key = this.requireKey();
    const raw = randomBytes(TOTP_SECRET_BYTES);
    const saved = await this.mfaDb.savePending(
      userId,
      MfaCryptoHelper.encrypt(raw, key),
    );
    if (!saved) throw new MfaAlreadyEnabledException();

    const secret = TotpHelper.base32Encode(raw);
    const label = `${MFA_ISSUER}:${encodeURIComponent(email)}`;
    return {
      secret,
      otpauthUri: `otpauth://totp/${label}?secret=${secret}&issuer=${MFA_ISSUER}`,
    };
  }

  /** Activa el MFA con el primer código y devuelve los códigos de recuperación. */
  async confirm(userId: number, code: string): Promise<string[]> {
    const key = this.requireKey();
    const mfa = await this.mfaDb.findByUserId(userId);
    if (!mfa || mfa.enabledAt) throw new MfaNotPendingException();

    const step = this.matchStep(mfa, code);
    if (step === null) throw new MfaInvalidCodeException();

    const { codes, hashes } = this.newRecoveryCodes(key);
    const enabled = await this.mfaDb.enable({
      mfaId: mfa.id,
      secretEncrypted: mfa.secretEncrypted,
      step,
      codeHashes: hashes,
      recoveryKeyId: MfaCryptoHelper.keyId(key),
    });
    if (!enabled) throw new MfaNotPendingException();
    await this.reencrypt(mfa);
    return codes;
  }

  /** Solo con TOTP: un código de recuperación no puede generar otros. */
  async regenerateRecoveryCodes(
    userId: number,
    code: string,
  ): Promise<string[]> {
    const key = this.requireKey();
    const mfa = await this.findEnabled(userId);
    if (!mfa) throw new MfaNotEnabledException();
    if (!(await this.verify(mfa, { code }, ''))) {
      throw new MfaInvalidCodeException();
    }
    const { codes, hashes } = this.newRecoveryCodes(key);
    await this.mfaDb.replaceRecoveryCodes(
      mfa.id,
      hashes,
      MfaCryptoHelper.keyId(key),
    );
    return codes;
  }

  /**
   * Comprueba y consume el segundo factor (el paso TOTP o el código de recuperación no se pueden
   * volver a usar). Devuelve el método usado o `null`.
   */
  async verify(
    mfa: UserMfa,
    factor: IMfaSecondFactor,
    actor: string,
  ): Promise<MfaMethod | null> {
    const method = await this.consumeFactor(mfa, factor, actor);
    if (method) await this.reencrypt(mfa);
    return method;
  }

  async disable(mfaId: number): Promise<void> {
    await this.mfaDb.delete(mfaId);
  }

  /** Baja pedida a soporte: sin código. Devuelve cuántas sesiones se cerraron. */
  async supportReset(data: ISupportResetMfa): Promise<number> {
    return await this.mfaDb.supportReset(data);
  }

  /**
   * Recifra con la clave vigente todos los secretos que quedaron con otra. Idempotente: se puede
   * repetir o cortar a la mitad. Los códigos de recuperación no se pueden recalcular (solo se guarda
   * su HMAC): se informa cuántas cuentas todavía dependen de una clave anterior.
   */
  async reencryptAll(): Promise<IMfaReencryptSummary> {
    const key = this.requireKey();
    const summary = { scanned: 0, reencrypted: 0, failed: 0 };
    let afterId = 0;
    for (;;) {
      const batch = await this.mfaDb.findSecrets(afterId, REENCRYPT_BATCH);
      for (const row of batch) {
        summary.scanned += 1;
        if (!MfaCryptoHelper.isStale(row.secretEncrypted, key)) continue;
        try {
          if (await this.replaceSecret(row, key)) summary.reencrypted += 1;
        } catch (error) {
          summary.failed += 1;
          this.logger.error(
            `No se pudo recifrar el MFA ${row.id}: ${String(error)}`,
          );
        }
      }
      if (batch.length < REENCRYPT_BATCH) break;
      afterId = batch[batch.length - 1].id;
    }
    return {
      ...summary,
      staleRecoveryCodeAccounts: await this.mfaDb.countStaleRecoveryCodeOwners(
        MfaCryptoHelper.keyId(key),
      ),
    };
  }

  private async consumeFactor(
    mfa: UserMfa,
    factor: IMfaSecondFactor,
    actor: string,
  ): Promise<MfaMethod | null> {
    if (factor.recoveryCode) {
      const code = factor.recoveryCode;
      const consumed = await this.mfaDb.consumeRecoveryCode(
        mfa.id,
        this.keys().map((key) => MfaCryptoHelper.hashRecoveryCode(code, key)),
        actor,
      );
      return consumed ? 'RECOVERY_CODE' : null;
    }
    const step = this.matchStep(mfa, factor.code ?? '');
    if (step === null) return null;
    return (await this.mfaDb.advanceStep(mfa.id, step)) ? 'TOTP' : null;
  }

  /** Recifrado al paso tras un acierto; si falla, el ingreso sigue igual. */
  private async reencrypt(mfa: UserMfa): Promise<void> {
    const key = this.requireKey();
    if (!MfaCryptoHelper.isStale(mfa.secretEncrypted, key)) return;
    try {
      await this.replaceSecret(mfa, key);
    } catch (error) {
      this.logger.error(
        `No se pudo recifrar el MFA ${mfa.id}: ${String(error)}`,
      );
    }
  }

  private async replaceSecret(
    row: IMfaSecretRow,
    key: Buffer,
  ): Promise<boolean> {
    const plain = MfaCryptoHelper.decrypt(row.secretEncrypted, this.keys());
    return await this.mfaDb.replaceSecret(
      row.id,
      row.secretEncrypted,
      MfaCryptoHelper.encrypt(plain, key),
    );
  }

  private matchStep(mfa: UserMfa, code: string): number | null {
    return TotpHelper.matchStep(
      MfaCryptoHelper.decrypt(mfa.secretEncrypted, this.keys()),
      code,
      Date.now(),
      mfa.lastUsedStep,
    );
  }

  private newRecoveryCodes(key: Buffer): {
    codes: string[];
    hashes: string[];
  } {
    const codes = MfaCryptoHelper.generateRecoveryCodes();
    return {
      codes,
      hashes: codes.map((code) => MfaCryptoHelper.hashRecoveryCode(code, key)),
    };
  }

  private requireKey(): Buffer {
    const key = this.configService.authentication.mfaEncryptionKey;
    if (!key) throw new MfaUnavailableException();
    return Buffer.from(key, 'base64');
  }

  /** Clave vigente primero, después las anteriores. */
  private keys(): Buffer[] {
    const previous =
      this.configService.authentication.mfaPreviousEncryptionKeys ?? [];
    return [
      this.requireKey(),
      ...previous.map((key) => Buffer.from(key, 'base64')),
    ];
  }
}
