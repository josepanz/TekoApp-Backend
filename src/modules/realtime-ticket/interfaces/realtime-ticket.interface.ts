/** Lo que un ticket de realtime representa: el usuario y el fin de su sesión. */
export interface IRealtimeTicketData {
  /** `referenceId` del usuario. */
  sub: string;
  /** `exp` (segundos) del access token con el que se pidió el ticket. */
  accessExp: number;
}

export interface IIssuedRealtimeTicket {
  ticket: string;
  expiresIn: number;
}
