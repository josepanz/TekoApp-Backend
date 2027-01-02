import { PublishableProfessional } from '@modules/professional-position-db/services/professional-position-db.service';
import { LivePosition } from '@modules/live-position-db/interfaces/live-position.interface';
import { NearbyProfessionalRow } from '@modules/professional-position-db/interfaces/nearby-professional-row.interface';
import { gridCellDistanceKm } from './location-obfuscation.helper';

/**
 * Arma las filas de `nearby` con la posición viva, con el mismo filtro (radio sobre el centro de
 * la celda), orden (distancia, rating) y límite que la consulta SQL de respaldo.
 */
export function toLiveNearbyRows(
  professionals: PublishableProfessional[],
  live: LivePosition[],
  query: {
    latitude: number;
    longitude: number;
    radius: number;
    limit?: number;
  },
): NearbyProfessionalRow[] {
  const byId = new Map(live.map((p) => [p.professionalId, p]));
  return professionals
    .map((p) => {
      const position = byId.get(p.id);
      return {
        id: p.id,
        reference_id: p.referenceId,
        category_id: p.categoryId,
        category_reference_id: p.category.referenceId,
        description: p.description,
        hourly_rate: String(p.hourlyRate),
        current_latitude: String(position.latitude),
        current_longitude: String(position.longitude),
        is_available: p.isAvailable,
        is_online: p.isOnline,
        average_rating: String(p.averageRating),
        distance: gridCellDistanceKm(
          query,
          position.latitude,
          position.longitude,
        ),
      };
    })
    .filter((row) => row.distance <= query.radius)
    .sort(
      (a, b) =>
        a.distance - b.distance ||
        Number(b.average_rating) - Number(a.average_rating),
    )
    .slice(0, query.limit);
}
