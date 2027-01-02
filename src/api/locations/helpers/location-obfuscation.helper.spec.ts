/**
 * Suite: ofuscación de coordenadas: determinista por profesional/día, no promediable y desplazamiento acotado
 * Casos: CP-BE-LOC-002, CP-BE-LOC-003, CP-BE-LOC-049 (ver test/qa/casos/CP-LOC.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: función pura, sin mocks
 * Trazabilidad: blindaje de /locations (commit f9b53da)
 */
import {
  alignBoxToGrid,
  gridAlignedRadiusBox,
  gridCellDistanceKm,
  haversineKm,
  isInGridAlignedBox,
  obfuscateCoordinates,
  OBFUSCATION_GRID_DEG,
  OBFUSCATION_MAX_OFFSET_DEG,
} from './location-obfuscation.helper';

const LAT = -25.286712;
const LNG = -57.647031;
const DAY = new Date('2026-10-12T10:00:00Z');

describe('obfuscateCoordinates', () => {
  it('es determinista por profesional y dia (mismo resultado aunque cambie la hora)', () => {
    const a = obfuscateCoordinates(LAT, LNG, 7, 's', DAY);
    const b = obfuscateCoordinates(
      LAT,
      LNG,
      7,
      's',
      new Date('2026-10-12T23:59:00Z'),
    );
    expect(a).toEqual(b);
  });

  it('no se puede promediar: movimientos dentro de la misma celda dan el mismo pin', () => {
    const a = obfuscateCoordinates(LAT, LNG, 7, 's', DAY);
    const b = obfuscateCoordinates(LAT + 0.0003, LNG - 0.0003, 7, 's', DAY);
    expect(a).toEqual(b);
  });

  it('cambia entre profesionales, dias y secretos', () => {
    const base = obfuscateCoordinates(LAT, LNG, 7, 's', DAY);
    expect(obfuscateCoordinates(LAT, LNG, 8, 's', DAY)).not.toEqual(base);
    expect(
      obfuscateCoordinates(LAT, LNG, 7, 's', new Date('2026-10-13T10:00:00Z')),
    ).not.toEqual(base);
    expect(obfuscateCoordinates(LAT, LNG, 7, 'otro', DAY)).not.toEqual(base);
  });

  it('el desplazamiento esta acotado (< ~330 m) y nunca devuelve la coordenada exacta', () => {
    const max = OBFUSCATION_GRID_DEG / 2 + OBFUSCATION_MAX_OFFSET_DEG;
    for (let id = 1; id <= 200; id++) {
      const lat = LAT + id * 0.00137;
      const lng = LNG - id * 0.00091;
      const o = obfuscateCoordinates(lat, lng, id, 's', DAY);
      expect(Math.abs(o.latitude - lat)).toBeLessThanOrEqual(max + 1e-6);
      expect(Math.abs(o.longitude - lng)).toBeLessThanOrEqual(max + 1e-6);
      expect(haversineKm(lat, lng, o.latitude, o.longitude)).toBeLessThan(0.33);
      expect(o).not.toEqual({ latitude: lat, longitude: lng });
    }
  });
});

describe('filtros geográficos alineados a la grilla (CP-BE-LOC-049)', () => {
  const onGrid = (v: number) =>
    Math.abs(v / OBFUSCATION_GRID_DEG - Math.round(v / OBFUSCATION_GRID_DEG)) <
    1e-6;

  it('los bordes del rectángulo caen sobre líneas de la grilla y cubren el pedido', () => {
    const box = gridAlignedRadiusBox(LAT, LNG, 5);
    for (const edge of [
      box.latitude.gte,
      box.latitude.lt,
      box.longitude.gte,
      box.longitude.lt,
    ]) {
      expect(onGrid(edge)).toBe(true);
    }
    expect(box.latitude.gte).toBeLessThanOrEqual(LAT - 5 / 111);
    expect(box.latitude.lt).toBeGreaterThan(LAT + 5 / 111);
  });

  it('mover el borde dentro de una celda no cambia el rectángulo', () => {
    const a = alignBoxToGrid({
      minLat: -25.2901,
      maxLat: -25.2801,
      minLng: -57.6401,
      maxLng: -57.6301,
    });
    const b = alignBoxToGrid({
      minLat: -25.2919,
      maxLat: -25.2819,
      minLng: -57.6419,
      maxLng: -57.6319,
    });
    expect(a).toEqual(b);
  });

  it('dos puntos de la misma celda entran o quedan fuera juntos', () => {
    const box = alignBoxToGrid({
      minLat: -25.29,
      maxLat: -25.28,
      minLng: -57.64,
      maxLng: -57.63,
    });
    const inside = [-25.2851, -57.6351];
    const sameCell = [-25.2859, -57.6359];
    expect(isInGridAlignedBox(inside[0], inside[1], box)).toBe(
      isInGridAlignedBox(sameCell[0], sameCell[1], box),
    );
  });

  it('la distancia se mide al centro de la celda: igual para toda la celda', () => {
    const origin = { latitude: -25.3, longitude: -57.6 };
    expect(gridCellDistanceKm(origin, -25.28601, -57.63399)).toBeCloseTo(
      gridCellDistanceKm(origin, -25.28799, -57.63201),
      9,
    );
  });
});
