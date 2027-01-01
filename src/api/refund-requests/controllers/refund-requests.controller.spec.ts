import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { RefundRequestsService } from '../services/refund-requests.service';
import { RefundRequestsController } from './refund-requests.controller';

const mockCreate = jest.fn();
const mockListMine = jest.fn();
const mockCancel = jest.fn();

const user = { id: 5, referenceId: 'user-ref' } as IUserDataOnJwt;

describe('RefundRequestsController', () => {
  let controller: RefundRequestsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RefundRequestsController],
      providers: [
        {
          provide: RefundRequestsService,
          useValue: {
            create: mockCreate,
            listMine: mockListMine,
            cancel: mockCancel,
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get(RefundRequestsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('debe crear la solicitud a nombre del usuario autenticado', async () => {
    // Arrange
    const dto = { reason: 'El profesional no vino' };

    // Act
    await controller.create({ paymentReferenceId: 'pay' }, dto, { user });

    // Assert
    expect(mockCreate).toHaveBeenCalledWith('pay', user, dto);
  });

  it('debe listar solo las solicitudes del usuario', async () => {
    // Act
    await controller.listMine({}, { user });

    // Assert
    expect(mockListMine).toHaveBeenCalledWith(5, {});
  });

  it('debe cancelar en nombre del usuario', async () => {
    // Act
    await controller.cancel({ referenceId: 'req' }, { user });

    // Assert
    expect(mockCancel).toHaveBeenCalledWith('req', 5);
  });
});
