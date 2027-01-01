import { Test, TestingModule } from '@nestjs/testing';

import { NONCE_REDIS_CLIENT } from '@modules/auth/constants';
import { MfaChallengeRepository } from './mfa-challenge.repository';

const mockEval = jest.fn();
const mockDel = jest.fn();

const CHALLENGE = {
  userId: 10,
  credentialId: 1,
  email: 'user@test.com',
  rememberMe: true,
};

describe('MfaChallengeRepository', () => {
  let repository: MfaChallengeRepository;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MfaChallengeRepository,
        {
          provide: NONCE_REDIS_CLIENT,
          useValue: {
            eval: mockEval,
            del: mockDel,
            options: { keyPrefix: 'tekoapp:' },
          },
        },
      ],
    }).compile();
    repository = module.get(MfaChallengeRepository);
  });

  afterEach(() => jest.clearAllMocks());

  it('debe crear un token opaco sin guardarlo en claro', async () => {
    const token = await repository.create(CHALLENGE);

    const args = mockEval.mock.calls[0] as unknown[];
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(args[2]).toBe('mfa:user-challenge:10');
    expect(args[3]).toMatch(/^mfa:challenge:[0-9a-f]{64}$/);
    expect(JSON.stringify(args)).not.toContain(token);
    expect(args.slice(4)).toEqual([
      JSON.stringify(CHALLENGE),
      5,
      300,
      'tekoapp:',
    ]);
  });

  it('debe devolver los datos del desafío y los intentos restantes', async () => {
    mockEval.mockResolvedValue([JSON.stringify(CHALLENGE), 4]);

    await expect(repository.takeAttempt('t')).resolves.toEqual({
      ...CHALLENGE,
      remaining: 4,
    });
  });

  it('debe devolver null si el desafío no existe o venció', async () => {
    mockEval.mockResolvedValue(null);

    await expect(repository.takeAttempt('t')).resolves.toBeNull();
  });

  it('debe indicar que solo el primero que lo borra consumió el desafío', async () => {
    mockDel.mockResolvedValueOnce(1).mockResolvedValueOnce(0);

    await expect(repository.consume('t')).resolves.toBe(true);
    await expect(repository.consume('t')).resolves.toBe(false);
  });
});
