import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { UseGuards } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { WsJwtGuard } from '@auth/guards/ws-jwt.guard';
import { LocationsService } from '../services/locations.service';
import { UpdateLocationRequestDTO } from '../dtos/request/update-location-request.dto';
import { JwtService } from '@nestjs/jwt';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { t } from '@common/i18n/i18n.helper';
@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/locations',
})
export class LocationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private connectedClients = new Map<string, Socket>();

  constructor(
    private readonly locationsService: LocationsService,
    private readonly jwtService: JwtService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = (
        (client.handshake.auth.token ||
          client.handshake.headers.authorization) as string | undefined
      )?.replace(/^Bearer /, '');
      if (!token) {
        client.disconnect();
        return;
      }

      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        tokenType?: string;
      }>(token);
      // DEF-BE-073: solo tokens de acceso de cuentas activas (JwtStrategy hace lo mismo en HTTP).
      if (
        payload.tokenType !== 'accessToken' ||
        !(await this.locationsService.isUserActive(payload.sub))
      ) {
        client.disconnect();
        return;
      }
      (client.data as Record<string, unknown>).user = payload;

      // El JWT nunca trae `professionalId` — se resuelve contra la DB. Un cliente (no
      // profesional) también puede conectarse (ej. para ver profesionales cercanos en el mapa),
      // así que no encontrar un Professional para este User no es motivo de desconexión.
      try {
        const professionalId =
          await this.locationsService.resolveProfessionalIdByUserRef(
            payload.sub,
          );
        this.connectedClients.set(String(professionalId), client);
        (client.data as Record<string, unknown>).professionalId =
          professionalId;
        await client.join(`professional:${professionalId}`);
      } catch {
        // No es profesional (o sin perfil profesional todavía) — conexión válida igual, solo sin
        // sala de emisión propia.
      }
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    for (const [professionalId, socket] of this.connectedClients.entries()) {
      if (socket === client) {
        this.connectedClients.delete(professionalId);
        break;
      }
    }
  }

  /**
   * La autorización de la sala se evalúa al suscribirse, pero el servicio puede terminar (o la
   * cuenta perder acceso) mientras el socket sigue dentro: antes de cada emisión exacta se
   * reevalúa a los suscriptores que no son el propio profesional y se expulsa a quien ya no
   * cumple la regla (DEF-BE-075).
   */
  private async revokeUnauthorizedSubscribers(
    professionalId: number,
  ): Promise<void> {
    const room = `professional:${professionalId}`;
    const members = await this.server.in(room).fetchSockets();
    await Promise.all(
      members.map(async (member) => {
        const data = member.data as {
          professionalId?: number;
          user?: { sub?: string };
        };
        if (data.professionalId === professionalId) return;
        const sub = data.user?.sub;
        const allowed = sub
          ? await this.locationsService.canViewExactLocation(
              sub,
              professionalId,
            )
          : false;
        if (!allowed) {
          member.leave(room);
          member.emit('subscriptionRevoked', {
            professionalId: String(professionalId),
            error: t('locations.EXACT_LOCATION_FORBIDDEN'),
          });
        }
      }),
    );
  }

  @SubscribeMessage('updateLocation')
  @UseGuards(WsJwtGuard)
  async handleUpdateLocation(
    @MessageBody()
    data: { location: UpdateLocationRequestDTO },
    @ConnectedSocket() client: Socket,
  ) {
    try {
      // Nunca confiar en un `professionalId` mandado por el cliente (dejaba a cualquier
      // profesional autenticado actualizar la ubicación de OTRO profesional) — se usa el
      // resuelto en `handleConnection` a partir de su propio JWT.
      const professionalId = (client.data as Record<string, unknown>)
        .professionalId as number | undefined;
      if (!professionalId) {
        throw new Error(t('locations.PROFESSIONAL_NOT_FOUND'));
      }
      // El ValidationPipe global no aplica a los gateways: se valida el payload a mano con el
      // mismo DTO que el endpoint REST (DEF-BE-074).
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
        throw new Error(
          errors
            .flatMap((e) => Object.values(e.constraints ?? {}))
            .join('; ') || t('locations.INVALID_LOCATION'),
        );
      }

      const updatedProfessional = await this.locationsService.updateLocation(
        professionalId,
        location,
      );

      const timestamp = new Date();
      // Canal global: SOLO posición aproximada y solo si el profesional está en línea. La
      // coordenada exacta nunca se difunde a todos los sockets conectados.
      if (updatedProfessional.isOnline) {
        this.server.emit('locationUpdated', {
          professionalId,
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
      // Canal exacto: solo la sala del profesional (él mismo + suscriptores autorizados).
      await this.revokeUnauthorizedSubscribers(professionalId);
      this.server
        .to(`professional:${professionalId}`)
        .emit('exactLocationUpdated', {
          professionalId,
          location: {
            latitude: location.latitude,
            longitude: location.longitude,
            timestamp,
          },
        });

      client.emit('locationUpdateConfirmed', {
        success: true,
        professional: updatedProfessional,
      });

      return { success: true };
    } catch (error: unknown) {
      const errMsg =
        error instanceof Error ? error.message : 'Error desconocido';
      client.emit('locationUpdateError', {
        success: false,
        error: errMsg,
      });
      return { success: false, error: errMsg };
    }
  }

  @SubscribeMessage('subscribeToProfessional')
  @UseGuards(WsJwtGuard)
  async handleSubscribeToProfessional(
    @MessageBody() data: { professionalId: string },
    @ConnectedSocket() client: Socket,
  ) {
    // Misma regla que GET /locations/professional/:id (propio, admin o servicio activo).
    const professionalId = Number(data?.professionalId);
    const user = (client.data as Record<string, unknown>).user as
      | { sub?: string }
      | undefined;
    if (!Number.isInteger(professionalId) || !user?.sub) {
      client.emit('subscriptionError', {
        professionalId: data?.professionalId,
        error: t('locations.INVALID_PROFESSIONAL_ID'),
      });
      return;
    }
    const allowed = await this.locationsService.canViewExactLocation(
      user.sub,
      professionalId,
    );
    if (!allowed) {
      client.emit('subscriptionError', {
        professionalId: data.professionalId,
        error: t('locations.EXACT_LOCATION_FORBIDDEN'),
      });
      return;
    }
    await client.join(`professional:${professionalId}`);
    client.emit('subscriptionConfirmed', {
      professionalId: data.professionalId,
      message: t('locations.SUBSCRIBED'),
    });
  }

  @SubscribeMessage('unsubscribeFromProfessional')
  @UseGuards(WsJwtGuard)
  async handleUnsubscribeFromProfessional(
    @MessageBody() data: { professionalId: string },
    @ConnectedSocket() client: Socket,
  ) {
    await client.leave(`professional:${data.professionalId}`);
    client.emit('unsubscriptionConfirmed', {
      professionalId: data.professionalId,
      message: t('locations.UNSUBSCRIBED'),
    });
  }
}
