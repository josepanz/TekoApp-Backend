import { Test, TestingModule } from '@nestjs/testing';

import { NONCE_REDIS_CLIENT } from '@modules/auth/constants';
import { MfaThrottleRepository } from './mfa-throttle.repository';

const mockEval = jest.fn();
const mockDel = jest.fn();

describe('MfaThrottleRepository', () => {
  let repository: MfaThrottleRepository;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MfaThrottleRepository,
        {
          provide: NONCE_REDIS_CLIENT,
          useValue: { eval: mockEval, del: mockDel },
        },
      ],
    }).compile();
    repository = module.get(MfaThrottleRepository);
  });

  afterEach(() => jest.clearAllMocks());

  it('debe contar el intento en la ventana de 15 minutos', async () => {
    mockEval.mockResolvedValue([3, 800]);

    await expect(repository.register(10)).resolves.toEqual({
      count: 3,
      retryAfterSeconds: 800,
    });
    expect(mockEval).toHaveBeenCalledWith(
      expect.any(String),
      1,
      'mfa:failures:10',
      900,
    );
  });

  it('debe borrar el contador al acertar', async () => {
    await repository.clear(10);

    expect(mockDel).toHaveBeenCalledWith('mfa:failures:10');
  });
});
