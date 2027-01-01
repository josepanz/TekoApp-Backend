/**
 * Suite: histórico de posiciones en Mongo time-series (colección, muestreo, lotes y purga)
 * Casos: CP-BE-LOC-042..043 (ver test/qa/casos/CP-LOC.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: conexión mongoose mockeada
 * Trazabilidad: openspec/decisions.md, "Almacenamiento de ubicación"
 */
import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getConnectionToken } from '@nestjs/mongoose';
import { APP_CONFIG } from '@core/config/config-loader';
import { LocationHistoryDbService } from './location-history-db.service';

const mockInsertMany = jest.fn();
const mockDeleteMany = jest.fn();
const mockToArray = jest.fn();
const mockCreateCollection = jest.fn();
const mockCommand = jest.fn();

const connection = {
  db: {
    listCollections: () => ({ toArray: mockToArray }),
    createCollection: mockCreateCollection,
    command: mockCommand,
    collection: () => ({
      insertMany: mockInsertMany,
      deleteMany: mockDeleteMany,
    }),
  },
};

const NINETY_DAYS = 90 * 86_400;
const at = (seconds: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, seconds));

describe('LocationHistoryDbService', () => {
  let service: LocationHistoryDbService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LocationHistoryDbService,
        { provide: getConnectionToken(), useValue: connection },
        {
          provide: APP_CONFIG.KEY,
          useValue: {
            geolocation: {
              locationHistoryRetentionDays: 90,
              locationHistoryMinIntervalSec: 30,
            },
          },
        },
      ],
    }).compile();
    service = module.get(LocationHistoryDbService);
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    mockToArray.mockResolvedValue([
      { type: 'timeseries', options: { expireAfterSeconds: NINETY_DAYS } },
    ]);
  });

  afterEach(() => {
    jest.resetAllMocks();
    jest.restoreAllMocks();
  });

  describe('ensureCollection', () => {
    it('debe crear la colección time-series con la retención si no existe', async () => {
      // Arrange
      mockToArray.mockResolvedValue([]);

      // Act
      await service.ensureCollection();

      // Assert
      expect(mockCreateCollection).toHaveBeenCalledWith('location_pings', {
        timeseries: {
          timeField: 'ts',
          metaField: 'meta',
          granularity: 'seconds',
        },
        expireAfterSeconds: NINETY_DAYS,
      });
    });

    it('no debe tocar una colección que ya está al día', async () => {
      // Act
      await service.ensureCollection();

      // Assert
      expect(mockCreateCollection).not.toHaveBeenCalled();
      expect(mockCommand).not.toHaveBeenCalled();
    });

    it('debe ajustar la retención con collMod si cambió', async () => {
      // Arrange
      mockToArray.mockResolvedValue([
        { type: 'timeseries', options: { expireAfterSeconds: 10 } },
      ]);

      // Act
      await service.ensureCollection();

      // Assert
      expect(mockCommand).toHaveBeenCalledWith({
        collMod: 'location_pings',
        expireAfterSeconds: NINETY_DAYS,
      });
    });

    it('no debe escribir en una colección sin retención', async () => {
      // Arrange
      mockToArray.mockResolvedValue([{ type: 'collection' }]);
      service.record(1, -25, -57, at(0));

      // Act
      await service.flush();

      // Assert
      expect(mockInsertMany).not.toHaveBeenCalled();
    });
  });

  it('debe guardar como mucho un punto por profesional cada 30 segundos', async () => {
    // Arrange
    service.record(1, -25, -57, at(0));
    service.record(1, -25.1, -57, at(29));
    service.record(2, -25.2, -57, at(29));
    service.record(1, -25.3, -57, at(30));

    // Act
    await service.flush();

    // Assert
    expect(mockInsertMany).toHaveBeenCalledWith(
      [
        expect.objectContaining({ ts: at(0), meta: { professionalId: 1 } }),
        expect.objectContaining({ ts: at(29), meta: { professionalId: 2 } }),
        expect.objectContaining({ ts: at(30), meta: { professionalId: 1 } }),
      ],
      { ordered: false },
    );
  });

  it('debe escribir sin esperar al temporizador al juntar 500 puntos', async () => {
    // Act
    for (let id = 1; id <= 500; id++) service.record(id, -25, -57, at(0));
    await service.flush();

    // Assert
    expect(mockInsertMany).toHaveBeenCalledTimes(1);
  });

  it('debe vaciar el buffer al apagar la aplicación', async () => {
    // Arrange
    service.record(1, -25, -57, at(0));

    // Act
    await service.onModuleDestroy();

    // Assert
    expect(mockInsertMany).toHaveBeenCalledTimes(1);
  });

  it('no debe propagar un error de Mongo', async () => {
    // Arrange
    mockInsertMany.mockRejectedValue(new Error('caído'));
    service.record(1, -25, -57, at(0));

    // Act & Assert
    await expect(service.flush()).resolves.toBeUndefined();
  });

  it('debe purgar lo guardado y lo pendiente de un profesional', async () => {
    // Arrange
    service.record(1, -25, -57, at(0));
    service.record(2, -25, -57, at(0));

    // Act
    await service.deleteByProfessionalId(1);
    await service.flush();

    // Assert
    expect(mockDeleteMany).toHaveBeenCalledWith({ 'meta.professionalId': 1 });
    expect(mockInsertMany).toHaveBeenCalledWith(
      [expect.objectContaining({ meta: { professionalId: 2 } })],
      { ordered: false },
    );
  });
});
