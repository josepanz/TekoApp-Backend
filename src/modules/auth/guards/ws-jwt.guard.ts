import { CanActivate, Injectable, ExecutionContext } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';

/**
 * La credencial (token o ticket) se valida una sola vez, en el handshake. Por mensaje se exige
 * que ese handshake haya dejado un usuario y que su sesión siga vigente.
 */
@Injectable()
export class WsJwtGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const client: Socket = context.switchToWs().getClient();
    const data = client.data as { user?: unknown; accessExp?: number };
    if (!data.user || !data.accessExp || data.accessExp * 1000 <= Date.now()) {
      throw new WsException('Token inválido');
    }
    return true;
  }
}
