import { GeoBox } from '../interfaces/live-position.interface';
import { REDIS_GEO_MAX_LATITUDE } from '../constants/live-position.constants';

const EARTH_RADIUS_KM = 6371;
// Holgura por la diferencia de radio terrestre de Redis; el recorte exacto se hace aparte.
const MARGIN_FACTOR = 1.01;
const MARGIN_KM = 0.01;

export interface GeoSearchBox {
  latitude: number;
  longitude: number;
  widthKm: number;
  heightKm: number;
}

const toRadians = (degrees: number): number => degrees * (Math.PI / 180);

/**
 * Traduce un rectángulo lat/lng a un BYBOX (centro + lados en km) que lo contiene. Devuelve
 * `null` si no se puede representar (rango invertido, medio mundo o fuera del rango de Redis).
 */
export function toGeoSearchBox(box: GeoBox): GeoSearchBox | null {
  const latSpan = box.maxLat - box.minLat;
  const lngSpan = box.maxLng - box.minLng;
  const latitude = (box.minLat + box.maxLat) / 2;
  if (latSpan < 0 || lngSpan < 0 || lngSpan >= 180) return null;
  if (Math.abs(latitude) > REDIS_GEO_MAX_LATITUDE) return null;

  // El paralelo más largo del rectángulo es el más cercano al ecuador.
  const widest = Math.min(Math.max(0, box.minLat), box.maxLat);
  const heightKm = EARTH_RADIUS_KM * toRadians(latSpan);
  const widthKm =
    EARTH_RADIUS_KM * toRadians(lngSpan) * Math.cos(toRadians(widest));

  return {
    latitude,
    longitude: (box.minLng + box.maxLng) / 2,
    widthKm: widthKm * MARGIN_FACTOR + MARGIN_KM,
    heightKm: heightKm * MARGIN_FACTOR + MARGIN_KM,
  };
}
