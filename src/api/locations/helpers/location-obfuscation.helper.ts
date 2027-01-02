import { createHmac } from 'crypto';
import { ConfigService } from '@nestjs/config';

/**
 * Ofuscación de la posición de un profesional para respuestas que NO requieren la coordenada
 * exacta (`GET /locations/nearby`, `/locations/area`, evento global `locationUpdated`).
 *
 * Algoritmo: snap a grilla de 0.002° (~220 m) + offset de hasta ±0.001° por eje derivado de
 * HMAC-SHA256(secreto de servidor, `professionalId:díaUTC`).
 *  - Determinista por profesional y por día UTC: el pin no salta entre requests y repetir la
 *    consulta no permite promediar ruido para triangular.
 *  - El HMAC con secreto evita que quien conozca el id y el día pueda restar el offset.
 *  - Desplazamiento máximo respecto de la coordenada real: 0.002° por eje (~315 m en diagonal);
 *    el snap descarta la posición dentro de la celda.
 */
export const OBFUSCATION_GRID_DEG = 0.002;
export const OBFUSCATION_MAX_OFFSET_DEG = 0.001;
const COORD_DECIMALS = 5;

/**
 * Secreto del HMAC de ofuscación. Lo comparten `/locations` y las respuestas de profesionales y del
 * marketplace de servicios, para que la misma entidad tenga el mismo pin aproximado en todas.
 */
export function resolveLocationObfuscationSecret(
  config: ConfigService,
): string {
  return (
    config.get<string>('LOCATION_OBFUSCATION_SECRET') ||
    config.get<string>('JWT_PRIVATE_KEY') ||
    'teko-location-obfuscation'
  );
}

export function utcDayWindow(now: Date): number {
  return Math.floor(now.getTime() / 86_400_000);
}

export function obfuscateCoordinates(
  latitude: number,
  longitude: number,
  professionalId: number | string,
  secret: string,
  now: Date = new Date(),
): { latitude: number; longitude: number } {
  const digest = createHmac('sha256', secret)
    .update(`${professionalId}:${utcDayWindow(now)}`)
    .digest();
  // Dos enteros de 32 bits -> [-1, 1)
  const unitLat = digest.readUInt32BE(0) / 0xffffffff;
  const unitLng = digest.readUInt32BE(4) / 0xffffffff;
  const offLat = (unitLat * 2 - 1) * OBFUSCATION_MAX_OFFSET_DEG;
  const offLng = (unitLng * 2 - 1) * OBFUSCATION_MAX_OFFSET_DEG;

  const snappedLat = gridCellCenter(latitude);
  const snappedLng = gridCellCenter(longitude);

  const round = (v: number) => Number(v.toFixed(COORD_DECIMALS));
  return {
    latitude: round(snappedLat + offLat),
    longitude: round(snappedLng + offLng),
  };
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const rad = (d: number) => d * (Math.PI / 180);
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) *
      Math.cos(rad(lat2)) *
      Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Índice de la celda de la grilla de ofuscación que contiene la coordenada (por eje). */
export function gridCellIndex(value: number): number {
  // `toFixed` absorbe el error binario de la división (0.006 / 0.002 = 2.9999999999999996).
  return Math.floor(Number((value / OBFUSCATION_GRID_DEG).toFixed(6)));
}

/** Centro de la celda de la grilla que contiene la coordenada (por eje). */
export function gridCellCenter(value: number): number {
  return (gridCellIndex(value) + 0.5) * OBFUSCATION_GRID_DEG;
}

/** Rango `[gte, lt)` por eje, con los bordes sobre líneas de la grilla de ofuscación. */
export interface GridRange {
  gte: number;
  lt: number;
}

export interface GridAlignedBox {
  latitude: GridRange;
  longitude: GridRange;
}

const DB_COORD_DECIMALS = 7;

function alignRange(min: number, max: number): GridRange {
  const edge = (cells: number) =>
    Number((cells * OBFUSCATION_GRID_DEG).toFixed(DB_COORD_DECIMALS));
  return {
    gte: edge(gridCellIndex(min)),
    lt: edge(gridCellIndex(max) + 1),
  };
}

/**
 * Filtros geográficos de búsqueda (`/services`, `/professionals`, `/locations/area`): el rectángulo
 * pedido se agranda hasta los bordes de la grilla de ofuscación, así que un punto entra o no según
 * su celda y nunca según su posición dentro de ella. Mover los bordes de a poco no revela más que
 * el pin aproximado que ya devuelve la respuesta.
 */
export function alignBoxToGrid(box: {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}): GridAlignedBox {
  return {
    latitude: alignRange(box.minLat, box.maxLat),
    longitude: alignRange(box.minLng, box.maxLng),
  };
}

/** Rectángulo que contiene el círculo `radiusKm` alrededor del punto, alineado a la grilla. */
export function gridAlignedRadiusBox(
  latitude: number,
  longitude: number,
  radiusKm: number,
): GridAlignedBox {
  const latRange = radiusKm / 111;
  const lngRange = radiusKm / (111 * Math.cos((latitude * Math.PI) / 180));
  return alignBoxToGrid({
    minLat: latitude - latRange,
    maxLat: latitude + latRange,
    minLng: longitude - lngRange,
    maxLng: longitude + lngRange,
  });
}

export function isInGridAlignedBox(
  latitude: number,
  longitude: number,
  box: GridAlignedBox,
): boolean {
  return (
    latitude >= box.latitude.gte &&
    latitude < box.latitude.lt &&
    longitude >= box.longitude.gte &&
    longitude < box.longitude.lt
  );
}

/**
 * Distancia desde el origen hasta el centro de la celda del punto: es la que usan `nearby` para
 * filtrar por radio y ordenar, de modo que el resultado no depende de la posición dentro de la celda.
 */
export function gridCellDistanceKm(
  origin: { latitude: number; longitude: number },
  latitude: number,
  longitude: number,
): number {
  return haversineKm(
    origin.latitude,
    origin.longitude,
    gridCellCenter(latitude),
    gridCellCenter(longitude),
  );
}

/**
 * Margen para pedir a Redis un radio algo mayor: el centro de la celda está a lo sumo a media
 * celda por eje de la posición real (~160 m en diagonal).
 */
export const GRID_RADIUS_MARGIN_KM = 0.5;
