import { Inject, Injectable } from '@nestjs/common';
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
  IMfaSecondFactor,
  MfaMethod,
} from '@modules/auth/interfaces/mfa.interface';
import { UserMfaDbService } from '@modules/user-mfa-db/services/user-mfa-db.service';

/**
 * MFA TOTP de usuarios finales. Sin `MFA_ENCRYPTION_KEY` no se puede dar de alta ni verificar:
 * responde 503, así que una cuenta con MFA nunca entra sin el segundo factor.
 */
@Injectable()
export class MfaService {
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

    const step = this.matchStep(mfa, code, key);
    if (step === null) throw new MfaInvalidCodeException();

    const { codes, hashes } = this.newRecoveryCodes(key);
    const enabled = await this.mfaDb.enable({
      mfaId: mfa.id,
      secretEncrypted: mfa.secretEncrypted,
      step,
      codeHashes: hashes,
    });
    if (!enabled) throw new MfaNotPendingException();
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
    await this.mfaDb.replaceRecoveryCodes(mfa.id, hashes);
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
    const key = this.requireKey();
    if (factor.recoveryCode) {
      const consumed = await this.mfaDb.consumeRecoveryCode(
        mfa.id,
        MfaCryptoHelper.hashRecoveryCode(factor.recoveryCode, key),
        actor,
      );
      return consumed ? 'RECOVERY_CODE' : null;
    }
    const step = this.matchStep(mfa, factor.code ?? '', key);
    if (step === null) return null;
    return (await this.mfaDb.advanceStep(mfa.id, step)) ? 'TOTP' : null;
  }

  async disable(mfaId: number): Promise<void> {
    await this.mfaDb.delete(mfaId);
  }

  private matchStep(mfa: UserMfa, code: string, key: Buffer): number | null {
    return TotpHelper.matchStep(
      MfaCryptoHelper.decrypt(mfa.secretEncrypted, key),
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
}
