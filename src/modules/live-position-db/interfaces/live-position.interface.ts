export interface LivePosition {
  professionalId: number;
  latitude: number;
  longitude: number;
}

export interface LivePositionWithTimestamp extends LivePosition {
  seenAt: Date;
}

export interface GeoBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}
