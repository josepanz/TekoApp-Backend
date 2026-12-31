import { applyDecorators, HttpCode } from '@nestjs/common';
import {
  ApiOperation,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiResponse,
  ApiAcceptedResponse,
} from '@nestjs/swagger';
import { UnauthorizedException } from '@nestjs/common';

import * as DTO from '@api/auth/dtos';

export const AuthApiDocs = {
  captchaConfig: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Configuración pública del captcha.',
      description:
        'Modo, sitekey, URL del emisor y acción de cada formulario. Con `mode=off`, `siteKey` e `issuer` son null. Con `enforce`, login, cambio de contraseña expirada, registro y los `send-*` exigen la cabecera `X-Captcha-Token`.',
    }),
    ApiOkResponse({ type: DTO.CaptchaConfigResponseDTO }),
  ),

  login: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Login del usuario con hash dinámico y nonce.',
      description:
        'Correo inexistente, contraseña incorrecta, cuenta sin contraseña y correo sin verificar responden el mismo 401 (errorCode INVALID_CREDENTIALS). Después de responder, a una cuenta sin contraseña se le envía el link para crearla y, con la contraseña correcta, a una sin verificar se le reenvía la verificación. Los estados de la cuenta solo se informan con la contraseña correcta. El bloqueo temporal (429 ACCOUNT_TEMPORARILY_LOCKED) aplica por correo, exista o no.',
    }),
    ApiOkResponse({
      description: 'Usuario logueado exitosamente.',
      type: DTO.LoginUserResponseDTO,
    }),
    ApiUnauthorizedResponse({
      description: 'Credenciales inválidas.',
      type: UnauthorizedException,
    }),
    ApiResponse({
      status: 429,
      description:
        'ACCOUNT_TEMPORARILY_LOCKED (con retryAfter) o límite por IP.',
    }),
  ),

  loginMfa: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Segundo paso del login con MFA.',
      description:
        'Completa el login con el `mfaToken` y un código TOTP o de recuperación. Responde como el login (cookies y accessToken). Cada desafío admite 5 intentos y vence a los 5 minutos; solo vale el último emitido por usuario. Cada código incorrecto suma al bloqueo temporal del login.',
    }),
    ApiOkResponse({ type: DTO.LoginUserResponseDTO }),
    ApiUnauthorizedResponse({
      description:
        'MFA_INVALID_CODE, o MFA_CHALLENGE_EXPIRED (volver a iniciar sesión).',
    }),
    ApiResponse({ status: 429, description: 'Límite por IP.' }),
    ApiResponse({ status: 503, description: 'MFA_UNAVAILABLE.' }),
  ),

  mfaStatus: applyDecorators(
    HttpCode(200),
    ApiOperation({ summary: 'Estado del MFA del usuario autenticado.' }),
    ApiOkResponse({ type: DTO.MfaStatusResponseDTO }),
    ApiUnauthorizedResponse({
      description: 'Token inválido o expirado, o sesión ya cerrada.',
    }),
  ),

  mfaEnroll: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Inicia el alta del MFA (TOTP).',
      description:
        'Exige la contraseña (cifrada como en el login, con un nonce nuevo). Crea o reemplaza un secreto pendiente; no queda activo hasta confirmarlo.',
    }),
    ApiOkResponse({ type: DTO.MfaEnrollmentResponseDTO }),
    ApiBadRequestResponse({ description: 'MFA_INVALID_CREDENTIALS.' }),
    ApiResponse({ status: 429, description: 'MFA_TOO_MANY_ATTEMPTS.' }),
    ApiConflictResponse({ description: 'MFA_ALREADY_ENABLED.' }),
    ApiResponse({ status: 503, description: 'MFA_UNAVAILABLE.' }),
  ),

  mfaConfirm: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary:
        'Confirma el alta del MFA y entrega los códigos de recuperación.',
      description:
        'Cierra las demás sesiones del usuario (no se pueden renovar) y conserva la actual.',
    }),
    ApiOkResponse({ type: DTO.MfaRecoveryCodesResponseDTO }),
    ApiBadRequestResponse({ description: 'MFA_INVALID_CODE.' }),
    ApiConflictResponse({ description: 'MFA_NOT_PENDING.' }),
    ApiResponse({ status: 429, description: 'MFA_TOO_MANY_ATTEMPTS.' }),
    ApiResponse({ status: 503, description: 'MFA_UNAVAILABLE.' }),
  ),

  mfaDisable: applyDecorators(
    HttpCode(204),
    ApiOperation({
      summary: 'Desactiva el MFA.',
      description:
        'Exige la contraseña (cifrada como en el login, con un nonce nuevo) y un código TOTP o de recuperación.',
    }),
    ApiNoContentResponse({ description: 'MFA desactivado.' }),
    ApiBadRequestResponse({
      description: 'MFA_INVALID_CREDENTIALS: contraseña o código incorrectos.',
    }),
    ApiResponse({ status: 429, description: 'MFA_TOO_MANY_ATTEMPTS.' }),
    ApiResponse({ status: 503, description: 'MFA_UNAVAILABLE.' }),
  ),

  mfaRecoveryCodes: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Regenera los códigos de recuperación.',
      description: 'Invalida los anteriores. Solo con un código TOTP.',
    }),
    ApiOkResponse({ type: DTO.MfaRecoveryCodesResponseDTO }),
    ApiBadRequestResponse({ description: 'MFA_INVALID_CODE.' }),
    ApiConflictResponse({ description: 'MFA_NOT_ENABLED.' }),
    ApiResponse({ status: 429, description: 'MFA_TOO_MANY_ATTEMPTS.' }),
    ApiResponse({ status: 503, description: 'MFA_UNAVAILABLE.' }),
  ),

  createPassword: applyDecorators(
    HttpCode(201),
    ApiOperation({
      summary: 'Creación de credenciales y password del usuario.',
      description: 'Creación de credenciales y password del usuario.',
    }),
    ApiOkResponse({
      description: 'Credenciales creadas correctamente.',
    }),
  ),

  changePassword: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Cambio de credenciales y password del usuario.',
      description: 'Cambio de credenciales y password del usuario.',
    }),
  ),

  changeExpiredPassword: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Cambio de contraseña expirada (pre-login).',
      description:
        'Permite cambiar la contraseña cuando ya expiró y el usuario no puede loguearse. Valida la contraseña vieja contra la credencial activa más reciente, aplica complejidad a la nueva y rota manteniendo el histórico.',
    }),
    ApiOkResponse({
      description: 'Contraseña actualizada correctamente.',
      type: DTO.PasswordResponseDTO,
    }),
    ApiUnauthorizedResponse({
      description:
        'INVALID_CREDENTIALS: mismo 401 para usuario inexistente, sin contraseña, sin verificar (se reenvía la verificación) o contraseña actual incorrecta.',
    }),
    ApiBadRequestResponse({
      description: 'La nueva contraseña no cumple la política de complejidad.',
    }),
  ),

  forgotPassword: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary:
        'Olvidé mi contraseña. Cambio de credenciales y password del usuario.',
      description:
        'Olvidé mi contraseña. Cambio de credenciales y password del usuario.',
    }),
  ),

  nonce: applyDecorators(
    HttpCode(201),
    ApiOperation({
      summary: 'Genera un nonce anti-replay para el login.',
      description:
        'Devuelve un nonce de uso único con TTL corto que el frontend debe incluir dentro del payload cifrado del login ({ password, nonce }).',
    }),
    ApiOkResponse({
      description: 'Nonce generado correctamente.',
      type: DTO.NonceResponseDTO,
    }),
  ),

  publicKey: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Clave pública RSA para cifrar el login (pre-login).',
      description:
        'Devuelve la clave pública (PEM) usada para cifrar {password, nonce} con OAEP-SHA256 antes de POST /auth/login. Pensado para clientes sin servidor propio (ej. mobile) que no pueden llevar la clave hardcodeada.',
    }),
    ApiOkResponse({
      description: 'Clave pública obtenida correctamente.',
      type: DTO.PublicKeyResponseDTO,
    }),
  ),

  me: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Perfil del usuario autenticado.',
      description:
        'Devuelve el perfil del usuario logueado (identificador público referenceId, nunca el id interno), roles y permisos.',
    }),
    ApiOkResponse({
      description: 'Perfil obtenido con éxito.',
      type: DTO.MeResponseDTO,
    }),
    ApiUnauthorizedResponse({ description: 'Token inválido o expirado.' }),
  ),

  updateMe: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Autoedición de perfil del usuario autenticado.',
      description:
        'El propio usuario actualiza sus datos básicos (nombre, teléfono, avatar) — nunca email, status ni campos administrativos, eso sigue en PUT /users/:id (requiere permiso de admin).',
    }),
    ApiOkResponse({
      description: 'Perfil actualizado con éxito.',
      type: DTO.MeResponseDTO,
    }),
    ApiUnauthorizedResponse({ description: 'Token inválido o expirado.' }),
    ApiBadRequestResponse({ description: 'Datos inválidos.' }),
  ),

  refreshToken: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Refresca el token de acceso usando el token de refresco.',
      description:
        'Requiere identificar la aplicación cliente y la cookie refreshToken. Devuelve un access token nuevo y rota el refresh token (cookie refreshToken nueva, que el cliente debe conservar). Exige el correo verificado. Reusar un refresh ya rotado fuera de la ventana de gracia (REFRESH_REUSE_GRACE_SECONDS) revoca la sesión.',
    }),
    ApiResponse({
      status: 200,
      description: 'Tokens renovados con éxito.',
      type: DTO.RefreshTokenResponseDTO,
    }),
    ApiUnauthorizedResponse({
      description: 'Refresh token inválido, expirado o sesión revocada.',
    }),
  ),

  logout: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Cierra la sesión del usuario.',
      description:
        'Revoca el token de refresco, invalidando la sesión en el dispositivo actual.',
    }),
  ),

  listSessions: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Sesiones (dispositivos) abiertas del usuario autenticado.',
      description:
        'Solo las vigentes, ordenadas por último uso. `current` marca la sesión del access token usado; es false en todas si el token no tiene `sid`.',
    }),
    ApiOkResponse({
      description: 'Sesiones obtenidas con éxito.',
      type: [DTO.SessionResponseDTO],
    }),
    ApiUnauthorizedResponse({
      description: 'Token inválido o expirado, o sesión ya cerrada.',
    }),
  ),

  revokeSession: applyDecorators(
    HttpCode(204),
    ApiOperation({
      summary: 'Cierra una sesión propia.',
      description:
        'Impide renovar esa sesión (puede ser la actual). Sus access token ya emitidos siguen valiendo hasta vencer, salvo en /auth/sessions.',
    }),
    ApiNoContentResponse({ description: 'Sesión cerrada.' }),
    ApiNotFoundResponse({
      description: 'No existe, no es del usuario o ya no está vigente.',
    }),
    ApiUnauthorizedResponse({
      description: 'Token inválido o expirado, o sesión ya cerrada.',
    }),
  ),

  revokeOtherSessions: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Cierra todas las demás sesiones del usuario.',
      description:
        'Impide renovar las otras sesiones. Sus access token ya emitidos siguen valiendo hasta vencer, salvo en /auth/sessions.',
    }),
    ApiOkResponse({
      description: 'Cantidad de sesiones cerradas.',
      type: DTO.RevokedSessionsResponseDTO,
    }),
    ApiConflictResponse({
      description:
        'CURRENT_SESSION_UNKNOWN: el access token no identifica la sesión actual.',
    }),
    ApiUnauthorizedResponse({
      description: 'Token inválido o expirado, o sesión ya cerrada.',
    }),
  ),

  scope: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Obtiene el scope del usuario.',
      description:
        'Obtiene el scope del usuario, sus roles y permisos asignados.',
    }),
    ApiOkResponse({
      description: 'Scope del usuario obtenido con éxito.',
      type: DTO.UserScopeResponseDTO,
    }),
  ),

  verifyEmail: applyDecorators(
    HttpCode(200),
    ApiOperation({
      summary: 'Verifica el email con el token del link enviado por correo.',
      description:
        'Consume el link (un solo uso) y activa al usuario pendiente. No requiere sesión.',
    }),
  ),

  sendVerificationEmail: applyDecorators(
    ApiOperation({
      summary: 'Enviar email de verificación',
      description:
        'Responde siempre lo mismo, exista o no la cuenta. La búsqueda y el envío ocurren después de responder; al superar el cupo por dirección el correo se descarta en silencio. El 429 solo aplica por IP.',
    }),
    ApiAcceptedResponse({ type: DTO.AccountEmailAcceptedResponseDTO }),
    ApiBadRequestResponse({ description: 'Solicitud inválida.' }),
  ),

  sendPasswordResetEmail: applyDecorators(
    ApiOperation({
      summary: 'Enviar email para recuperación de contraseña',
      description:
        'Responde siempre lo mismo, exista o no la cuenta. La búsqueda y el envío ocurren después de responder; al superar el cupo por dirección el correo se descarta en silencio. El 429 solo aplica por IP.',
    }),
    ApiAcceptedResponse({ type: DTO.AccountEmailAcceptedResponseDTO }),
    ApiBadRequestResponse({ description: 'Solicitud inválida.' }),
  ),

  sendCreatePasswordEmail: applyDecorators(
    ApiOperation({
      summary: 'Enviar email para crear la contraseña',
      operationId: 'sendCreatePasswordEmail',
      description:
        'Responde siempre lo mismo, exista o no la cuenta. La búsqueda y el envío ocurren después de responder; al superar el cupo por dirección el correo se descarta en silencio. El 429 solo aplica por IP.',
    }),
    ApiAcceptedResponse({ type: DTO.AccountEmailAcceptedResponseDTO }),
    ApiBadRequestResponse({ description: 'Solicitud inválida.' }),
  ),
};

export function AuthDocs(key: keyof typeof AuthApiDocs) {
  return AuthApiDocs[key];
}
