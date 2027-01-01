/**
 * Suite: endpoint de tickets de realtime
 * Casos: CP-BE-LOC-031 (ver test/qa/casos/CP-LOC.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: RealtimeTicketService mockeado
 * Trazabilidad: openspec/decisions.md (contrato del socket de ubicación)
 */
import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { RealtimeTicketService } from '@modules/realtime-ticket/services/realtime-ticket.service';
import { RealtimeController } from './realtime.controller';

const mockIssue = jest.fn();

describe('RealtimeController', () => {
  let controller: RealtimeController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RealtimeController],
      providers: [
        { provide: RealtimeTicketService, useValue: { issue: mockIssue } },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(RealtimeController);
  });

  afterEach(() => jest.clearAllMocks());

  it('debe emitir el ticket con el usuario autenticado y el fin de su sesión', async () => {
    // Arrange
    mockIssue.mockResolvedValue({ ticket: 't', expiresIn: 60 });

    // Act
    const result = await controller.createTicket(
      { user: { referenceId: 'user-ref' } as never },
      1234,
    );

    // Assert
    expect(mockIssue).toHaveBeenCalledWith('user-ref', 1234);
    expect(result).toEqual({ ticket: 't', expiresIn: 60 });
  });

  it('debe exigir el guard de access token', () => {
    // Act
    const guards = Reflect.getMetadata(
      '__guards__',
      RealtimeController,
    ) as unknown[];

    // Assert
    expect(guards).toContain(JwtAuthGuard);
  });
});
