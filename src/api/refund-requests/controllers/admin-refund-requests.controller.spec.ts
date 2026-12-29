import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { PERMISSIONS_KEY } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { RefundRequestsService } from '../services/refund-requests.service';
import { AdminRefundRequestsController } from './admin-refund-requests.controller';

const mockListAll = jest.fn();
const mockGetOne = jest.fn();
const mockApprove = jest.fn();
const mockReject = jest.fn();

const user = { id: 1, referenceId: 'staff-ref' } as IUserDataOnJwt;
const body = { decisionReason: 'Motivo de la decisión' };

describe('AdminRefundRequestsController', () => {
  let controller: AdminRefundRequestsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminRefundRequestsController],
      providers: [
        {
          provide: RefundRequestsService,
          useValue: {
            listAll: mockListAll,
            getOne: mockGetOne,
            approve: mockApprove,
            reject: mockReject,
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get(AdminRefundRequestsController);
  });

  afterEach(() => jest.clearAllMocks());

  it.each(['list', 'getOne', 'approve', 'reject'] as const)(
    'debe exigir payments.refund:manage o admin:all en %s',
    (method) => {
      // Arrange & Act
      const required = new Reflector().get<string[]>(
        PERMISSIONS_KEY,
        // eslint-disable-next-line @typescript-eslint/unbound-method -- solo se lee su metadata
        controller[method],
      );

      // Assert
      expect(required).toEqual([
        PERMISSIONS.PAYMENTS.REFUND_DECIDE,
        PERMISSIONS.ADMIN.ALL,
      ]);
    },
  );

  it('debe aprobar y rechazar registrando al staff autenticado', async () => {
    // Act
    await controller.approve({ referenceId: 'r' }, body, { user });
    await controller.reject({ referenceId: 'r' }, body, { user });

    // Assert
    expect(mockApprove).toHaveBeenCalledWith(
      'r',
      'staff-ref',
      body.decisionReason,
    );
    expect(mockReject).toHaveBeenCalledWith(
      'r',
      'staff-ref',
      body.decisionReason,
    );
  });

  it('debe delegar el listado y el detalle', async () => {
    // Act
    await controller.list({});
    await controller.getOne({ referenceId: 'r' });

    // Assert
    expect(mockListAll).toHaveBeenCalledWith({});
    expect(mockGetOne).toHaveBeenCalledWith('r');
  });
});
