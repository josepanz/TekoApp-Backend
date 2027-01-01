/**
 * Suite: posición viva en Redis (índice geo, última señal, vencimiento y fallas)
 * Casos: CP-BE-LOC-040..041 (ver test/qa/casos/CP-LOC.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: cliente ioredis mockeado
 * Trazabilidad: openspec/decisions.md, "Almacenamiento de ubicación"
 */
import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { APP_CONFIG } from '@core/config/config-loader';
import { LIVE_POSITION_REDIS_CLIENT } from '../constants/live-position.constants';
import { LivePositionDbService } from './live-position-db.service';

const mockExec = jest.fn();
const mockGeoadd = jest.fn();
const mockZadd = jest.fn();
const mockHset = jest.fn();
const mockZrem = jest.fn();
const mockHdel = jest.fn();
const mockZscore = jest.fn();
const mockHmget = jest.fn();
const mockGeosearch = jest.fn();
const mockEval = jest.fn();

const transaction = {
  geoadd: mockGeoadd,
  zadd: mockZadd,
  hset: mockHset,
  zrem: mockZrem,
  hdel: mockHdel,
  exec: mockExec,
};

const redis = {
  multi: () => transaction,
  zscore: mockZscore,
  hmget: mockHmget,
  geosearch: mockGeosearch,
  eval: mockEval,
};

describe('LivePositionDbService', () => {
  let service: LivePositionDbService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LivePositionDbService,
        { provide: LIVE_POSITION_REDIS_CLIENT, useValue: redis },
        {
          provide: APP_CONFIG.KEY,
          useValue: { geolocation: { locationLiveTtlSec: 300 } },
        },
      ],
    }).compile();
    service = module.get(LivePositionDbService);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    for (const chained of [
      mockGeoadd,
      mockZadd,
      mockHset,
      mockZrem,
      mockHdel,
    ]) {
      chained.mockReturnValue(transaction);
    }
    mockExec.mockResolvedValue([[null, 1]]);
    mockEval.mockResolvedValue(0);
  });

  afterEach(() => {
    jest.resetAllMocks();
    jest.restoreAllMocks();
  });

  it('debe indexar la posición con longitud primero y registrar la señal', async () => {
    // Arrange
    const seenAt = new Date('2026-01-01T00:00:00Z');

    // Act
    await service.upsert(7, -25.3, -57.6, seenAt);

    // Assert
    expect(mockGeoadd).toHaveBeenCalledWith(
      'geo:professionals:live',
      -57.6,
      -25.3,
      7,
    );
    expect(mockZadd).toHaveBeenCalledWith(
      'geo:professionals:seen',
      seenAt.getTime(),
      7,
    );
    expect(mockHset).toHaveBeenCalledWith(
      'geo:professionals:pos',
      7,
      '-25.3,-57.6',
    );
  });

  it('no debe lanzar si Redis falla al guardar la posición', async () => {
    // Arrange
    mockExec.mockRejectedValue(new Error('caído'));

    // Act & Assert
    await expect(service.upsert(7, -25.3, -57.6)).resolves.toBeUndefined();
  });

  it('debe quitar la anterior si la latitud no entra en el índice', async () => {
    // Act
    await service.upsert(7, 89, 0);

    // Assert
    expect(mockGeoadd).not.toHaveBeenCalled();
    expect(mockZrem).toHaveBeenCalledWith('geo:professionals:live', 7);
  });

  it('remove debe lanzar si Redis falla, para que la purga reintente', async () => {
    // Arrange
    mockExec.mockResolvedValue([[new Error('READONLY'), null]]);

    // Act & Assert
    await expect(service.remove(7)).rejects.toThrow('READONLY');
  });

  it('debe devolver la posición vigente tal cual llegó', async () => {
    // Arrange
    const now = Date.now();
    mockZscore.mockResolvedValue(String(now));
    mockHmget.mockResolvedValue(['-25.2637123,-57.5759456']);

    // Act
    const result = await service.getPosition(7);

    // Assert
    expect(result).toEqual({
      professionalId: 7,
      latitude: -25.2637123,
      longitude: -57.5759456,
      seenAt: new Date(now),
    });
  });

  it('no debe devolver una posición con la señal vencida', async () => {
    // Arrange
    mockZscore.mockResolvedValue(String(Date.now() - 301_000));

    // Act
    const result = await service.getPosition(7);

    // Assert
    expect(result).toBeNull();
    expect(mockHmget).not.toHaveBeenCalled();
  });

  it('debe barrer lo vencido antes de buscar y conservar el orden por cercanía', async () => {
    // Arrange
    mockGeosearch.mockResolvedValue(['2', '1']);
    mockHmget.mockResolvedValue(['1,2', '3,4']);

    // Act
    const result = await service.searchRadius(0, 0, 5);

    // Assert
    expect(mockEval).toHaveBeenCalled();
    expect(mockEval.mock.invocationCallOrder[0]).toBeLessThan(
      mockGeosearch.mock.invocationCallOrder[0],
    );
    expect(result?.map((p) => p.professionalId)).toEqual([2, 1]);
  });

  it('debe devolver null si la búsqueda falla', async () => {
    // Arrange
    mockGeosearch.mockRejectedValue(new Error('caído'));

    // Act
    const result = await service.searchRadius(0, 0, 5);

    // Assert
    expect(result).toBeNull();
  });

  it('debe recortar al rectángulo pedido lo que devuelve la búsqueda por área', async () => {
    // Arrange
    mockGeosearch.mockResolvedValue(['1', '2']);
    mockHmget.mockResolvedValue(['-25.5,-57.5', '-24.999,-57.5']);

    // Act
    const result = await service.searchBox({
      minLat: -26,
      maxLat: -25,
      minLng: -58,
      maxLng: -57,
    });

    // Assert
    expect(result?.map((p) => p.professionalId)).toEqual([1]);
  });

  it('debe dejar a Postgres un área de medio mundo', async () => {
    // Act
    const result = await service.searchBox({
      minLat: -10,
      maxLat: 10,
      minLng: -100,
      maxLng: 100,
    });

    // Assert
    expect(result).toBeNull();
    expect(mockGeosearch).not.toHaveBeenCalled();
  });
});
