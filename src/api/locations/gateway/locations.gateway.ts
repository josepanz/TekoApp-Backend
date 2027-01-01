import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Inject, Logger, UseGuards } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { APP_CONFIG, AppConfigType } from '@core/config/config-loader';
import { t } from '@common/i18n/i18n.helper';
import { TokenType } from '@common/enum/token-type.enum';
import { WsJwtGuard } from '@auth/guards/ws-jwt.guard';
import { RealtimeTicketService } from '@modules/realtime-ticket/services/realtime-ticket.service';
import { IRealtimeTicketData } from '@modules/realtime-ticket/interfaces/realtime-ticket.interface';
import { LocationsService } from '../services/locations.service';
import { UpdateLocationRequestDTO } from '../dtos/request/update-location-request.dto';
import {
  LOCATION_ERROR_CODE,
  MAX_TIMER_DELAY_MS,
  UUID_PATTERN,
} from '../constants/locations-gateway.constants';
import {
  ILocationSocketData,
  ILocationUpdateError,
} from '../interfaces/location-socket.interface';

/** Contrato de eventos: openspec/decisions.md. El CORS lo aplica `RealtimeIoAdapter`. */
@WebSocketGateway({ namespace: '/locations' })
export class LocationsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(LocationsGateway.name);
  private readonly expiryTimers = new Map<Socket, NodeJS.Timeout>();
  /** Id interno del profesional -> último envío de su posición aproximada. */
  private readonly lastBroadcastAt = new Map<number, number>();

  constructor(
    private readonly locationsService: LocationsService,
    private readonly jwtService: JwtService,
    private readonly ticketService: RealtimeTicketService,
    @Inject(APP_CONFIG.KEY)
    private readonly configService: ConfigType<AppConfigType>,
  ) {}

  /**
   * La autenticación corre como middleware de socket.io, ANTES de que la conexión se establezca:
   * ningún evento del cliente puede llegar antes de que `client.data` esté resuelto.
   */
  afterInit(server: Server): void {
    server.use((client: Socket, next: (err?: Error) => void) => {
      this.authenticateHandshake(client).then(
        (authenticated) =>
          next(authenticated ? undefined : new Error('unauthorized')),
        () => next(new Error('unauthorized')),
      );
    });
  }

  /** Valida el ticket o el access token y deja usuario, sesión y profesional en `client.data`. */
  async authenticateHandshake(client: Socket): Promise<boolean> {
    try {
      const identity = await this.identify(client);
      // Solo cuentas activas (JwtStrategy hace lo mismo en HTTP).
      if (
        !identity ||
        !(await this.locationsService.isUserActive(identity.sub))
      ) {
        return false;
      }
      // Un usuario sin perfil profesional también se conecta, sin sala propia.
      const professional =
        await this.locationsService.findProfessionalByUserRef(identity.sub);
      const data = client.data as ILocationSocketData;
      data.user = { sub: identity.sub };
      data.accessExp = identity.accessExp;
      data.professionalId = professional?.id;
      data.professionalReferenceId = professional?.referenceId;
      return true;
    } catch {
      return false;
    }
  }

  async handleConnection(client: Socket): Promise<void> {
    const data = client.data as ILocationSocketData;
    if (!data.user || !data.accessExp) {
      // Defensa en profundidad: el middleware de `afterInit` ya rechazó estos handshakes.
      client.disconnect();
      return;
    }
    this.scheduleExpiry(client, data.accessExp);
    if (data.professionalId !== undefined) {
      await client.join(this.room(data.professionalId));
    }
  }

  handleDisconnect(client: Socket): void {
    clearTimeout(this.expiryTimers.get(client));
    this.expiryTimers.delete(client);
  }

  @SubscribeMessage('updateLocation')
  @UseGuards(WsJwtGuard)
  async handleUpdateLocation(
    @MessageBody() data: { location: UpdateLocationRequestDTO },
    @ConnectedSocket() client: Socket,
  ): Promise<{ success: boolean; error?: string }> {
    const state = client.data as ILocationSocketData;
    // El profesional sale del handshake: un id mandado por el cliente se ignora.
    const { professionalId, professionalReferenceId } = state;
    if (professionalId === undefined || !professionalReferenceId) {
      return this.rejectUpdate(client, {
        success: false,
        code: LOCATION_ERROR_CODE.NOT_PROFESSIONAL,
        error: t('locations.PROFESSIONAL_NOT_FOUND'),
      });
    }

    const now = Date.now();
    const retryAfterMs =
      (state.lastLocationUpdateAt ?? 0) +
      this.configService.realtime.locationMinIntervalMs -
      now;
    if (retryAfterMs > 0) {
      return this.rejectUpdate(client, {
        success: false,
        code: LOCATION_ERROR_CODE.THROTTLED,
        error: t('locations.UPDATE_THROTTLED'),
        retryAfterMs,
      });
    }

    try {
      // El ValidationPipe global no aplica a los gateways: se valida con el DTO del REST.
      const location = plainToInstance(
        UpdateLocationRequestDTO,
        (data as { location?: unknown } | undefined)?.location ?? {},
        { enableImplicitConversion: false },
      );
      const errors = await validate(location, {
        whitelist: true,
        forbidUnknownValues: true,
      });
      if (errors.length > 0) {
        return this.rejectUpdate(client, {
          success: false,
          code: LOCATION_ERROR_CODE.INVALID,
          error:
            errors
              .flatMap((e) => Object.values(e.constraints ?? {}))
              .join('; ') || t('locations.INVALID_LOCATION'),
        });
      }
      state.lastLocationUpdateAt = now;

      if (!(await this.stillAuthorized(client, professionalId))) {
        return { success: false };
      }

      const updated = await this.locationsService.updateLocation(
        professionalId,
        location,
      );
      const timestamp = new Date();
      const exact = {
        latitude: location.latitude,
        longitude: location.longitude,
        timestamp,
      };

      // Canal global: SOLO posición aproximada, solo en línea y como mucho uno por intervalo.
      if (updated.isOnline && this.canBroadcast(professionalId)) {
        this.server.emit('locationUpdated', {
          professionalReferenceId,
          location: {
            ...this.locationsService.approximate(
              professionalId,
              location.latitude,
              location.longitude,
            ),
            timestamp,
          },
        });
      }

      // Canal exacto: solo la sala del profesional (él mismo y suscriptores autorizados).
      await this.revokeUnauthorizedSubscribers(
        professionalId,
        professionalReferenceId,
      );
      this.server.to(this.room(professionalId)).emit('exactLocationUpdated', {
        professionalReferenceId,
        location: exact,
      });

      client.emit('locationUpdateConfirmed', {
        success: true,
        location: exact,
      });
      return { success: true };
    } catch (error: unknown) {
      this.logger.error(
        'No se pudo actualizar la ubicación',
        error instanceof Error ? error.stack : undefined,
      );
      return this.rejectUpdate(client, {
        success: false,
        code: LOCATION_ERROR_CODE.INVALID,
        error: t('locations.UPDATE_FAILED'),
      });
    }
  }

  @SubscribeMessage('subscribeToProfessional')
  @UseGuards(WsJwtGuard)
  async handleSubscribeToProfessional(
    @MessageBody() data: { professionalReferenceId: string },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    const professionalReferenceId = data?.professionalReferenceId;
    const professionalId = await this.resolveProfessionalId(
      professionalReferenceId,
    );
    const state = client.data as ILocationSocketData;
    if (professionalId === null || !state.user) {
      client.emit('subscriptionError', {
        professionalReferenceId,
        error: t('locations.INVALID_PROFESSIONAL_ID'),
      });
      return;
    }
    // Misma regla que la consulta REST de posición exacta (propio, admin o servicio activo).
    const allowed = await this.locationsService.canViewExactLocation(
      state.user.sub,
      professionalId,
    );
    if (!allowed) {
      client.emit('subscriptionError', {
        professionalReferenceId,
        error: t('locations.EXACT_LOCATION_FORBIDDEN'),
      });
      return;
    }
    this.markAuthorized(state, professionalId);
    await client.join(this.room(professionalId));
    client.emit('subscriptionConfirmed', {
      professionalReferenceId,
      message: t('locations.SUBSCRIBED'),
    });
  }

  @SubscribeMessage('unsubscribeFromProfessional')
  @UseGuards(WsJwtGuard)
  async handleUnsubscribeFromProfessional(
    @MessageBody() data: { professionalReferenceId: string },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    const professionalReferenceId = data?.professionalReferenceId;
    const professionalId = await this.resolveProfessionalId(
      professionalReferenceId,
    );
    if (professionalId !== null) {
      await client.leave(this.room(professionalId));
    }
    client.emit('unsubscriptionConfirmed', {
      professionalReferenceId,
      message: t('locations.UNSUBSCRIBED'),
    });
  }

  private async identify(client: Socket): Promise<IRealtimeTicketData | null> {
    const auth = client.handshake.auth as Record<string, unknown>;
    // El ticket manda: si vino y no sirve, no se intenta con el token.
    if (auth.ticket !== undefined) {
      return typeof auth.ticket === 'string'
        ? this.ticketService.consume(auth.ticket)
        : null;
    }
    const token = (
      (auth.token || client.handshake.headers.authorization) as
        string | undefined
    )?.replace(/^Bearer /, '');
    if (!token) return null;
    const payload = await this.jwtService.verifyAsync<{
      sub: string;
      exp: number;
      tokenType?: TokenType;
    }>(token);
    return payload.tokenType === TokenType.ACCESS
      ? { sub: payload.sub, accessExp: payload.exp }
      : null;
  }

  private scheduleExpiry(client: Socket, accessExp: number): void {
    const delay = Math.min(accessExp * 1000 - Date.now(), MAX_TIMER_DELAY_MS);
    this.expiryTimers.set(
      client,
      setTimeout(
        () => {
          client.emit('sessionExpired', {});
          client.disconnect(true);
        },
        Math.max(delay, 0),
      ),
    );
  }

  private rejectUpdate(
    client: Socket,
    payload: ILocationUpdateError,
  ): { success: false; error: string } {
    client.emit('locationUpdateError', payload);
    return { success: false, error: payload.error };
  }

  private canBroadcast(professionalId: number): boolean {
    const now = Date.now();
    const last = this.lastBroadcastAt.get(professionalId) ?? 0;
    if (now - last < this.configService.realtime.approxBroadcastIntervalMs) {
      return false;
    }
    this.lastBroadcastAt.set(professionalId, now);
    return true;
  }

  private markAuthorized(
    state: ILocationSocketData,
    professionalId: number,
  ): void {
    state.authorizedAt = {
      ...state.authorizedAt,
      [professionalId]: Date.now(),
    };
  }

  /**
   * Revalida (como mucho una vez por intervalo y socket) que la cuenta siga activa y que siga
   * pudiendo ver la posición exacta. Cuenta inactiva: se desconecta. Sin permiso: sale de la sala.
   */
  private async stillAuthorized(
    member: Pick<Socket, 'data' | 'emit' | 'leave' | 'disconnect'>,
    professionalId: number,
    professionalReferenceId?: string,
  ): Promise<boolean> {
    const state = member.data as ILocationSocketData;
    const checkedAt = state.authorizedAt?.[professionalId] ?? 0;
    if (
      Date.now() - checkedAt <
      this.configService.realtime.subscriberRecheckMs
    ) {
      return true;
    }
    const isOwner = state.professionalId === professionalId;
    const sub = state.user?.sub;
    if (sub && !(await this.locationsService.isUserActive(sub))) {
      member.disconnect(true);
      return false;
    }
    const allowed =
      isOwner ||
      (!!sub &&
        (await this.locationsService.canViewExactLocation(
          sub,
          professionalId,
        )));
    if (!allowed) {
      void member.leave(this.room(professionalId));
      member.emit('subscriptionRevoked', {
        professionalReferenceId,
        error: t('locations.EXACT_LOCATION_FORBIDDEN'),
      });
      return false;
    }
    this.markAuthorized(state, professionalId);
    return true;
  }

  /** La autorización puede perderse con el socket ya en la sala: se revisa antes de emitir. */
  private async revokeUnauthorizedSubscribers(
    professionalId: number,
    professionalReferenceId: string,
  ): Promise<void> {
    const members = await this.server
      .in(this.room(professionalId))
      .fetchSockets();
    await Promise.all(
      members.map((member) =>
        this.stillAuthorized(
          member as unknown as Socket,
          professionalId,
          professionalReferenceId,
        ),
      ),
    );
  }

  /** referenceId público (UUID) -> id interno; `null` si no es un UUID o no existe. */
  private async resolveProfessionalId(
    referenceId: unknown,
  ): Promise<number | null> {
    if (typeof referenceId !== 'string' || !UUID_PATTERN.test(referenceId)) {
      return null;
    }
    return this.locationsService.resolveProfessionalIdByReferenceId(
      referenceId,
    );
  }

  private room(professionalId: number): string {
    return `professional:${professionalId}`;
  }
}
