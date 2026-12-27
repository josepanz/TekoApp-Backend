import { Test, TestingModule } from '@nestjs/testing';
import { AccountDeletionDbService } from '@modules/account-deletion-db/services/account-deletion-db.service';
import { AccountPurgeService } from '../services/account-purge.service';
import { AccountDeletionAnonymizationJob } from './account-deletion-anonymization.job';

const mockFindDueForAnonymization = jest.fn();
const mockAnonymizeUser = jest.fn();
const mockSchedule = jest.fn();

describe('AccountDeletionAnonymizationJob', () => {
  let job: AccountDeletionAnonymizationJob;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountDeletionAnonymizationJob,
        {
          provide: AccountDeletionDbService,
          useValue: {
            findDueForAnonymization: mockFindDueForAnonymization,
            anonymizeUser: mockAnonymizeUser,
          },
        },
        {
          provide: AccountPurgeService,
          useValue: { schedule: mockSchedule },
        },
      ],
    }).compile();

    job = module.get<AccountDeletionAnonymizationJob>(
      AccountDeletionAnonymizationJob,
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('run', () => {
    it('no hace nada si no hay cuentas vencidas', async () => {
      // Arrange
      mockFindDueForAnonymization.mockResolvedValue([]);

      // Act
      await job.run();

      // Assert
      expect(mockAnonymizeUser).not.toHaveBeenCalled();
      expect(mockSchedule).not.toHaveBeenCalled();
    });

    it('debe anonimizar cada cuenta vencida y programar el borrado externo', async () => {
      // Arrange
      const user1 = { id: 1 };
      const user2 = { id: 2 };
      mockFindDueForAnonymization.mockResolvedValue([user1, user2]);
      mockAnonymizeUser
        .mockResolvedValueOnce({ userId: 1 })
        .mockResolvedValueOnce({ userId: 2 });

      // Act
      await job.run();

      // Assert
      expect(mockAnonymizeUser).toHaveBeenCalledWith(user1);
      expect(mockAnonymizeUser).toHaveBeenCalledWith(user2);
      expect(mockSchedule).toHaveBeenCalledWith({ userId: 1 });
      expect(mockSchedule).toHaveBeenCalledWith({ userId: 2 });
    });

    it('no debe borrar nada externo si anonymizeUser devuelve null (se canceló mientras tanto)', async () => {
      // Arrange
      const user1 = { id: 1 };
      mockFindDueForAnonymization.mockResolvedValue([user1]);
      mockAnonymizeUser.mockResolvedValue(null);

      // Act
      await job.run();

      // Assert
      expect(mockSchedule).not.toHaveBeenCalled();
    });

    it('una cuenta que falla no frena a las siguientes', async () => {
      // Arrange
      mockFindDueForAnonymization.mockResolvedValue([{ id: 1 }, { id: 2 }]);
      mockAnonymizeUser
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValueOnce({ userId: 2 });

      // Act
      await job.run();

      // Assert
      expect(mockSchedule).toHaveBeenCalledWith({ userId: 2 });
    });
  });
});
