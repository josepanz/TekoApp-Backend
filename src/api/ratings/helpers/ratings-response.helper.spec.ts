/**
 * Suite: mapper de calificaciones: anonimato, lista cerrada de campos y motivo de reporte
 * Casos: CP-BE-RAT-026 (ver test/qa/casos/CP-RAT.md)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: mocks de Prisma y de configuración
 * Trazabilidad: matriz S2 (S2-API3, H-11, H-12)
 */
import { RatingType } from '@prisma/client';
import {
  mapRatingToResponse,
  mapRatingsToResponse,
  RatingViewerContext,
} from './ratings-response.helper';

// Tarea 9 (platform-hardening-2026-09): userName/professionalName reemplazan los ids crudos que
// Web mostraba en sus tablas admin ("Anónimo" era un parche de UI para el caso ya cubierto por
// isAnonymous). Mismo criterio de anonimato que userReferenceId/professionalReferenceId: si el id queda null, el
// nombre también — nunca se filtra la identidad por el campo nuevo.

const USER_REF = '3f1c2b7e-8a4d-4c6e-9b2a-1d5e7f9a0b3c';
const PROFESSIONAL_REF = '7b9e4d2a-1c3f-4a5b-8d6e-2f4a6c8e0d1b';

const privilegedViewer: RatingViewerContext = {
  userId: 999,
  professionalId: null,
  isPrivileged: true,
};

const authorViewer: RatingViewerContext = {
  userId: 1,
  professionalId: null,
  isPrivileged: false,
};

const strangerViewer: RatingViewerContext = {
  userId: 42,
  professionalId: null,
  isPrivileged: false,
};

function buildRating(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    referenceId: 'rating-ref-1',
    type: RatingType.CLIENT_TO_PROFESSIONAL,
    userId: 1,
    professionalId: 5,
    isAnonymous: false,
    serviceId: 10,
    service: { referenceId: 'svc-ref-1' },
    user: { referenceId: USER_REF, firstName: 'Juan', lastName: 'Pérez' },
    professional: {
      referenceId: PROFESSIONAL_REF,
      user: { firstName: 'Ana', lastName: 'Gómez' },
    },
    ...overrides,
  };
}

describe('mapRatingToResponse', () => {
  it('debe exponer userName y professionalName cuando la calificación no es anónima', () => {
    // Act
    const result = mapRatingToResponse(buildRating(), privilegedViewer);

    // Assert
    expect(result.userName).toBe('Juan Pérez');
    expect(result.professionalName).toBe('Ana Gómez');
  });

  it('no debe exponer userName cuando el autor CLIENT_TO_PROFESSIONAL está anonimizado para el viewer', () => {
    // Arrange — anónimo, quien consulta no es ni el autor ni privilegiado.
    const rating = buildRating({ isAnonymous: true });

    // Act
    const result = mapRatingToResponse(rating, strangerViewer);

    // Assert
    expect(result.userReferenceId).toBeNull();
    expect(result.userName).toBeNull();
    // El calificado (profesional) nunca se oculta — la otra parte siempre ve su propia reseña.
    expect(result.professionalReferenceId).toBe(PROFESSIONAL_REF);
    expect(result.professionalName).toBe('Ana Gómez');
  });

  it('no debe exponer professionalName cuando el autor PROFESSIONAL_TO_CLIENT está anonimizado para el viewer', () => {
    // Arrange
    const rating = buildRating({
      type: RatingType.PROFESSIONAL_TO_CLIENT,
      isAnonymous: true,
    });

    // Act
    const result = mapRatingToResponse(rating, strangerViewer);

    // Assert
    expect(result.professionalReferenceId).toBeNull();
    expect(result.professionalName).toBeNull();
    expect(result.userReferenceId).toBe(USER_REF);
    expect(result.userName).toBe('Juan Pérez');
  });

  it('debe seguir exponiendo el nombre del autor a un viewer privilegiado aunque sea anónimo', () => {
    // Arrange
    const rating = buildRating({ isAnonymous: true });

    // Act
    const result = mapRatingToResponse(rating, privilegedViewer);

    // Assert
    expect(result.userReferenceId).toBe(USER_REF);
    expect(result.userName).toBe('Juan Pérez');
  });

  it('debe seguir exponiendo el nombre del propio autor a sí mismo aunque sea anónimo para terceros', () => {
    // Arrange
    const rating = buildRating({ isAnonymous: true });

    // Act — authorViewer.userId === rating.userId
    const result = mapRatingToResponse(rating, authorViewer);

    // Assert
    expect(result.userReferenceId).toBe(USER_REF);
    expect(result.userName).toBe('Juan Pérez');
  });

  it('debe retornar null en ambos nombres cuando las relaciones user/professional no vinieron incluidas', () => {
    // Arrange — ej. la respuesta de create()/update(), cuyo query no incluye user/professional.
    const rating = buildRating({ user: undefined, professional: undefined });

    // Act
    const result = mapRatingToResponse(rating, privilegedViewer);

    // Assert
    expect(result.userName).toBeNull();
    expect(result.professionalName).toBeNull();
    // Sin las relaciones tampoco hay referenceId que exponer — nunca se cae al id interno.
    expect(result.userReferenceId).toBeNull();
    expect(result.professionalReferenceId).toBeNull();
  });

  it('no debe filtrar la fila cruda de user/professional en la respuesta (hallazgo colateral corregido)', () => {
    // Arrange — antes del fix, `{...rating}` copiaba el objeto Users/Professionals completo
    // (email, teléfono, etc.) porque un cast sin plainToInstance no filtra nada solo.
    const result = mapRatingToResponse(buildRating(), privilegedViewer);

    // Assert
    expect((result as unknown as Record<string, unknown>).user).toBeUndefined();
    expect(
      (result as unknown as Record<string, unknown>).professional,
    ).toBeUndefined();
  });

  it('mapRatingsToResponse debe aplicar el mismo criterio a cada elemento de la lista', () => {
    // Arrange
    const ratings = [
      buildRating(),
      buildRating({ id: 2, referenceId: 'rating-ref-2', isAnonymous: true }),
    ];

    // Act
    const result = mapRatingsToResponse(ratings, strangerViewer);

    // Assert
    expect(result[0].userName).toBe('Juan Pérez');
    expect(result[1].userName).toBeNull();
  });

  it('DEF-BE-063: no debe filtrar al autor anónimo por createdBy ni lastChangedBy', () => {
    // Arrange
    const rating = buildRating({
      isAnonymous: true,
      createdBy: '1',
      lastChangedBy: '1',
    });

    // Act
    const result = mapRatingToResponse(rating, strangerViewer);

    // Assert
    expect(result.createdBy).toBeNull();
    expect(result).not.toHaveProperty('lastChangedBy');
  });

  it('devuelve solo los campos declarados, sin auditoría interna ni ids numéricos', () => {
    // Arrange
    const rating = buildRating({
      checksum: 'abc',
      changeSignature: 'sig',
      changedReason: 'motivo',
      lastChangedAt: new Date(),
    });

    // Act
    const result = mapRatingToResponse(rating, strangerViewer);

    // Assert
    for (const key of [
      'checksum',
      'changeSignature',
      'changedReason',
      'lastChangedAt',
      'lastChangedBy',
      'id',
      'userId',
      'professionalId',
    ]) {
      expect(result).not.toHaveProperty(key);
    }
  });

  it('devuelve el motivo del reporte solo a un usuario privilegiado', () => {
    // Arrange
    const rating = buildRating({
      isReported: true,
      reportReason: 'lenguaje ofensivo',
    });

    // Act
    const forStranger = mapRatingToResponse(rating, strangerViewer);
    const forStaff = mapRatingToResponse(rating, {
      ...strangerViewer,
      isPrivileged: true,
    });

    // Assert
    expect(forStranger.isReported).toBe(true);
    expect(forStranger.reportReason).toBeNull();
    expect(forStaff.reportReason).toBe('lenguaje ofensivo');
  });

  it('en una reseña anónima vista por un tercero no devuelve el servicio asociado', () => {
    // Arrange
    const rating = buildRating({
      isAnonymous: true,
      service: { referenceId: 'svc-ref-1' },
    });

    // Act
    const forStranger = mapRatingToResponse(rating, strangerViewer);
    const forStaff = mapRatingToResponse(rating, {
      ...strangerViewer,
      isPrivileged: true,
    });

    // Assert
    expect(forStranger.serviceId).toBeNull();
    expect(forStaff.serviceId).toBe('svc-ref-1');
  });

  it('DEF-BE-063: el propio autor y el staff conservan createdBy en una calificación anónima', () => {
    // Arrange
    const rating = buildRating({ isAnonymous: true, createdBy: '1' });

    // Act & Assert
    expect(mapRatingToResponse(rating, authorViewer).createdBy).toBe('1');
    expect(mapRatingToResponse(rating, privilegedViewer).createdBy).toBe('1');
  });
});
