/**
 * Suite: tickets de realtime (emisión, límite por usuario y consumo de un solo uso)
 * Casos: CP-BE-LOC-031, CP-BE-LOC-032 (ver test/qa/casos/CP-LOC.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: cliente Redis mockeado
 * Trazabilidad: openspec/decisions.md (contrato del socket de ubicación)
 */
import {
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { APP_CONFIG } from '@core/config/config-loader';
import { REALTIME_TICKET_REDIS_CLIENT } from '../constants/realtime-ticket.constants';
import { RealtimeTicketService } from './realtime-ticket.service';

const mockSet = jest.fn();
const mockGetdel = jest.fn();
const mockExec = jest.fn();
const mockConnect = jest.fn();
const mockDisconnect = jest.fn();
const mockMultiSet = jest.fn();
const mockMultiIncr = jest.fn();

const chain = {
  set: (...args: unknown[]) => {
    mockMultiSet(...args);
    return chain;
  },
  incr: (...args: unknown[]) => {
    mockMultiIncr(...args);
    return chain;
  },
  exec: mockExec,
};

const nowSec = () => Math.floor(Date.now() / 1000);
const TICKET = 'a'.repeat(43);

describe('RealtimeTicketService', () => {
  let service: RealtimeTicketService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RealtimeTicketService,
        {
          provide: REALTIME_TICKET_REDIS_CLIENT,
          useValue: {
            set: mockSet,
            getdel: mockGetdel,
            multi: () => chain,
            connect: mockConnect,
            disconnect: mockDisconnect,
          },
        },
        {
          provide: APP_CONFIG.KEY,
          useValue: { realtime: { ticketTtlSec: 60 } },
        },
      ],
    }).compile();

    service = module.get(RealtimeTicketService);
    mockExec.mockResolvedValue([
      [null, 'OK'],
      [null, 1],
    ]);
    mockSet.mockResolvedValue('OK');
  });

  afterEach(() => jest.clearAllMocks());

  describe('issue', () => {
    it('debe guardar el ticket opaco con usuario, fin de sesión y vida de 60 s', async () => {
      // Arrange
      const accessExp = nowSec() + 900;

      // Act
      const issued = await service.issue('user-1', accessExp);

      // Assert
      expect(issued.ticket).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(issued.expiresIn).toBe(60);
      expect(mockSet).toHaveBeenCalledWith(
        `realtime:ticket:${issued.ticket}`,
        JSON.stringify({ sub: 'user-1', accessExp }),
        'EX',
        60,
      );
    });

    it('debe rechazar con 429 cuando el usuario supera su límite por minuto', async () => {
      // Arrange
      mockExec.mockResolvedValue([
        [null, null],
        [null, 21],
      ]);

      // Act
      const result = service.issue('user-1', nowSec() + 900);

      // Assert
      await expect(result).rejects.toThrow(HttpException);
      await expect(
        service.issue('user-1', nowSec() + 900),
      ).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });
      expect(mockSet).not.toHaveBeenCalled();
    });

    it('debe responder 503 si Redis no está disponible', async () => {
      // Arrange
      mockExec.mockRejectedValue(new Error('redis caído'));

      // Act & Assert
      await expect(service.issue('user-1', nowSec() + 900)).rejects.toThrow(
        ServiceUnavailableException,
      );
    });
  });

  describe('consume', () => {
    it('debe devolver los datos una sola vez (consumo atómico)', async () => {
      // Arrange
      const data = { sub: 'user-1', accessExp: nowSec() + 900 };
      mockGetdel
        .mockResolvedValueOnce(JSON.stringify(data))
        .mockResolvedValueOnce(null);

      // Act
      const first = await service.consume(TICKET);
      const second = await service.consume(TICKET);

      // Assert
      expect(first).toEqual(data);
      expect(second).toBeNull();
      expect(mockGetdel).toHaveBeenCalledWith(`realtime:ticket:${TICKET}`);
    });

    it.each(['', 'corto', `${'a'.repeat(42)}*`, 'a'.repeat(44)])(
      'debe rechazar el formato %j sin consultar Redis',
      async (ticket) => {
        // Act
        const result = await service.consume(ticket);

        // Assert
        expect(result).toBeNull();
        expect(mockGetdel).not.toHaveBeenCalled();
      },
    );

    it('debe rechazar un ticket cuya sesión de origen ya venció', async () => {
      // Arrange
      mockGetdel.mockResolvedValue(
        JSON.stringify({ sub: 'user-1', accessExp: nowSec() - 1 }),
      );

      // Act
      const result = await service.consume(TICKET);

      // Assert
      expect(result).toBeNull();
    });

    it('debe rechazar (fail closed) si Redis falla', async () => {
      // Arrange
      mockGetdel.mockRejectedValue(new Error('redis caído'));

      // Act
      const result = await service.consume(TICKET);

      // Assert
      expect(result).toBeNull();
    });
  });
});
