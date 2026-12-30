import { applyDecorators } from '@nestjs/common';
import {
  ApiOperation,
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
} from '@nestjs/swagger';
import { OnboardingUserResponseDTO } from '../dtos/response';
import { UnauthorizedException } from '@nestjs/common';

export const OnboardingApiDocs = {
  onboarding: applyDecorators(
    ApiOperation({
      summary: 'Onboarding de un nuevo usuario',
      description:
        'Responde lo mismo si el correo es nuevo o ya estaba registrado. En el segundo caso la cuenta no se modifica y se avisa a su dueño por correo.',
    }),
    ApiAcceptedResponse({
      description: 'Registro aceptado.',
      type: OnboardingUserResponseDTO,
    }),
    ApiBadRequestResponse({
      description:
        'Solicitud mal formada, verifique los datos y/o parametros enviados.',
    }),
    ApiUnauthorizedResponse({
      description: 'Credenciales inválidas.',
      type: UnauthorizedException,
    }),
    ApiForbiddenResponse({
      description: 'Usuario bloqueado.',
    }),
    ApiInternalServerErrorResponse({
      description: 'Error interno del servidor al procesar la solicitud.',
    }),
  ),
};

export function OnboardingDocs(key: keyof typeof OnboardingApiDocs) {
  return OnboardingApiDocs[key];
}
