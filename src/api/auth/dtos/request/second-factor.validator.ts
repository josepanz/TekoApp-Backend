import {
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

import { t } from '@common/i18n/i18n.helper';

/** Exige `code` o `recoveryCode`, exactamente uno. */
@ValidatorConstraint({ name: 'exactlyOneSecondFactor' })
export class ExactlyOneSecondFactorConstraint implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    const { code, recoveryCode } = args.object as {
      code?: unknown;
      recoveryCode?: unknown;
    };
    return (code === undefined) !== (recoveryCode === undefined);
  }

  defaultMessage(): string {
    return t('auth.MFA_SECOND_FACTOR_REQUIRED');
  }
}
