import { Test, TestingModule } from '@nestjs/testing';
import { GUARDS_METADATA } from '@nestjs/common/constants';

import { AuthMfaApiService } from '@api/auth/services/auth-mfa-api.service';
import { ActiveSessionGuard } from '@modules/auth/guards/active-session.guard';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { AuthMfaApiController } from './auth-mfa-api.controller';

const mockStatus = jest.fn();
const mockEnroll = jest.fn();
const mockConfirm = jest.fn();
const mockDisable = jest.fn();
const mockRegenerate = jest.fn();

const passGuard = { canActivate: jest.fn().mockReturnValue(true) };
const user = { id: 10, email: 'user@test.com', sid: 's1' } as IUserDataOnJwt;

describe('AuthMfaApiController', () => {
  let controller: AuthMfaApiController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthMfaApiController],
      providers: [
        {
          provide: AuthMfaApiService,
          useValue: {
            status: mockStatus,
            enroll: mockEnroll,
            confirm: mockConfirm,
            disable: mockDisable,
            regenerateRecoveryCodes: mockRegenerate,
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(passGuard)
      .overrideGuard(ActiveSessionGuard)
      .useValue(passGuard)
      .compile();
    controller = module.get(AuthMfaApiController);
  });

  afterEach(() => jest.clearAllMocks());

  it('debe exigir sesión vigente en todas las rutas', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      AuthMfaApiController,
    ) as unknown[];

    expect(guards).toEqual([JwtAuthGuard, ActiveSessionGuard]);
  });

  it('debe operar siempre sobre el usuario del token', async () => {
    const disableDto = { password: 'enc', code: '123456' };

    await controller.status(user);
    await controller.enroll(user, { password: 'enc' });
    await controller.confirm(user, { code: '1' });
    await controller.disable(user, disableDto);
    await controller.regenerateRecoveryCodes(user, { code: '2' });

    expect(mockStatus).toHaveBeenCalledWith(10);
    expect(mockEnroll).toHaveBeenCalledWith(10, 'user@test.com', 'enc');
    expect(mockConfirm).toHaveBeenCalledWith(10, '1', 's1');
    expect(mockDisable).toHaveBeenCalledWith(10, 'user@test.com', disableDto);
    expect(mockRegenerate).toHaveBeenCalledWith(10, '2');
  });
});
