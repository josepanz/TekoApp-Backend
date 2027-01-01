/**
 * Suite: borrado de los datos externos (S3 y Mongo) de una cuenta ya anonimizada
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: mocks de cola, storage, notificaciones y consulta de referencias
 * Trazabilidad: openspec/decisions.md, "Baja de cuenta: anonimización completa"
 */
import { Logger } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bull';
import { Test, TestingModule } from '@nestjs/testing';
import { AccountDeletionDbService } from '@modules/account-deletion-db/services/account-deletion-db.service';
import { NotificationsDbService } from '@modules/notifications-db/services/notifications-db.service';
import { LivePositionDbService } from '@modules/live-position-db/services/live-position-db.service';
import { LocationHistoryDbService } from '@modules/location-history-db/services/location-history-db.service';
import { StorageService } from '@modules/storage/services/storage.service';
import {
  ACCOUNT_PURGE_QUEUE,
  AccountPurgeService,
} from './account-purge.service';

const mockAdd = jest.fn();
const mockDeleteByUserId = jest.fn();
const mockDeleteByPrefix = jest.fn();
const mockDeleteFileBatch = jest.fn();
const mockIsKeyReferenced = jest.fn();
const mockRemovePosition = jest.fn();
const mockDeleteHistory = jest.fn();

const data = {
  userId: 7,
  referenceId: 'ref-7',
  s3Keys: ['propia.jpg'],
  s3Prefixes: ['onboarding/merchants/ref-7/'],
};

describe('AccountPurgeService', () => {
  let service: AccountPurgeService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountPurgeService,
        {
          provide: getQueueToken(ACCOUNT_PURGE_QUEUE),
          useValue: { add: mockAdd },
        },
        {
          provide: NotificationsDbService,
          useValue: { deleteByUserId: mockDeleteByUserId },
        },
        {
          provide: StorageService,
          useValue: {
            deleteByPrefix: mockDeleteByPrefix,
            deleteFileBatch: mockDeleteFileBatch,
          },
        },
        {
          provide: AccountDeletionDbService,
          useValue: { isKeyReferenced: mockIsKeyReferenced },
        },
        {
          provide: LivePositionDbService,
          useValue: { remove: mockRemovePosition },
        },
        {
          provide: LocationHistoryDbService,
          useValue: { deleteByProfessionalId: mockDeleteHistory },
        },
      ],
    }).compile();

    service = module.get(AccountPurgeService);
    mockIsKeyReferenced.mockResolvedValue(false);
  });

  afterEach(() => jest.resetAllMocks());

  describe('schedule', () => {
    it('debe encolar el borrado con reintentos exponenciales', async () => {
      // Act
      await service.schedule(data);

      // Assert
      expect(mockAdd).toHaveBeenCalledWith(data, {
        attempts: 8,
        backoff: { type: 'exponential', delay: 60_000 },
        removeOnComplete: true,
      });
      expect(mockDeleteByUserId).not.toHaveBeenCalled();
    });

    it('debe borrar en el momento si la cola no está disponible', async () => {
      // Arrange
      mockAdd.mockRejectedValue(new Error('redis caído'));

      // Act
      await service.schedule(data);

      // Assert
      expect(mockDeleteByUserId).toHaveBeenCalledWith(7);
    });

    it('no debe fallar ni registrar datos personales si todo falla', async () => {
      // Arrange
      const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      mockAdd.mockRejectedValue(new Error('redis caído'));
      mockDeleteByUserId.mockRejectedValue(new Error('mongo ana@correo.com'));

      // Act
      await expect(service.schedule(data)).resolves.toBeUndefined();

      // Assert
      expect(error).toHaveBeenCalled();
      expect(JSON.stringify(error.mock.calls)).not.toContain('ana@correo.com');
    });
  });

  describe('purge', () => {
    it('debe borrar la posición viva y el histórico de una cuenta profesional', async () => {
      // Act
      await service.purge({ ...data, professionalId: 42 });

      // Assert
      expect(mockRemovePosition).toHaveBeenCalledWith(42);
      expect(mockDeleteHistory).toHaveBeenCalledWith(42);
    });

    it('no debe tocar ubicaciones de una cuenta sin perfil profesional', async () => {
      // Act
      await service.purge(data);

      // Assert
      expect(mockRemovePosition).not.toHaveBeenCalled();
      expect(mockDeleteHistory).not.toHaveBeenCalled();
    });

    it('debe borrar notificaciones, archivos y prefijos del usuario', async () => {
      // Act
      await service.purge(data);

      // Assert
      expect(mockDeleteByUserId).toHaveBeenCalledWith(7);
      expect(mockDeleteByPrefix).toHaveBeenCalledWith(
        'onboarding/merchants/ref-7/',
      );
      expect(mockDeleteFileBatch).toHaveBeenCalledWith(['propia.jpg']);
    });

    it('no debe borrar archivos que otro registro sigue referenciando', async () => {
      // Arrange
      mockIsKeyReferenced.mockImplementation((key: string) =>
        Promise.resolve(key === 'ajena.pdf'),
      );

      // Act
      await service.purge({ ...data, s3Keys: ['ajena.pdf', 'propia.jpg'] });

      // Assert
      expect(mockDeleteFileBatch).toHaveBeenCalledWith(['propia.jpg']);
    });

    it('no debe borrar contratos ni documentos de comercio de otra cuenta', async () => {
      // Act
      await service.purge({
        ...data,
        s3Keys: [
          'contracts/abc.pdf',
          '/contracts/abc.pdf',
          'onboarding/merchants/ref-8/1/cedula.pdf',
        ],
      });

      // Assert
      expect(mockDeleteFileBatch).not.toHaveBeenCalled();
    });

    it('debe propagar el error para que la cola reintente', async () => {
      // Arrange
      mockDeleteByPrefix.mockRejectedValue(new Error('S3 503'));

      // Act & Assert
      await expect(service.purge(data)).rejects.toThrow('S3 503');
    });
  });
});
