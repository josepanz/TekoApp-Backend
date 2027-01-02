/**
 * Suite: mapReviewToSummary (anonimato de las reseñas del perfil público)
 * Casos: CP-BE-RAT-003b, CP-BE-RAT-003c (ver test/qa/casos/CP-RAT.md)
 * Tipo: unitaria   Prioridad: P2
 * Precondiciones: sin mocks, función pura
 * Trazabilidad: DEF-BE-071 (userId del autor anónimo expuesto en las reseñas del profesional),
 *   DEF-BE-081 (email, teléfono e id del autor visible expuestos en el perfil público)
 */
import { RatingType } from '@prisma/client';
import { RatingViewerContext } from '@api/ratings/helpers/ratings-response.helper';
import { ProfessionalReviewWithRelations } from '@modules/professionals-db/types/professionals-db.type';
import { mapReviewToSummary } from './professional-reviews-response.helper';

const stranger: RatingViewerContext = {
  userId: 42,
  professionalId: null,
  isPrivileged: false,
};
const AUTHOR_REFERENCE_ID = '3f6c2a1e-8b4d-4c7a-9e2f-1a5b6c7d8e9f';
const author: RatingViewerContext = { ...stranger, userId: 7 };
const staff: RatingViewerContext = { ...stranger, isPrivileged: true };

function buildReview(isAnonymous: boolean): ProfessionalReviewWithRelations {
  return {
    referenceId: 'rev-1',
    userId: 7,
    professionalId: 5,
    type: RatingType.CLIENT_TO_PROFESSIONAL,
    rating: 5,
    review: 'Muy bien',
    isAnonymous,
    createdAt: new Date('2026-01-01'),
    user: {
      id: 7,
      referenceId: AUTHOR_REFERENCE_ID,
      email: 'autor@e2e.local',
      firstName: 'Autor',
      lastName: 'Secreto',
      phoneNumber: '0981000000',
    },
  } as unknown as ProfessionalReviewWithRelations;
}

describe('mapReviewToSummary', () => {
  it('DEF-BE-071: debe ocultar user y userReferenceId de una reseña anónima a un tercero', () => {
    // Act
    const result = mapReviewToSummary(buildReview(true), stranger);

    // Assert
    expect(result.user).toBeNull();
    expect(result.userReferenceId).toBeNull();
    expect(JSON.stringify(result)).not.toContain('autor@e2e.local');
  });

  it.each([
    ['el autor', author],
    ['el staff', staff],
  ])('debe mostrar la identidad de una reseña anónima a %s', (_n, viewer) => {
    // Act
    const result = mapReviewToSummary(buildReview(true), viewer);

    // Assert
    expect(result.userReferenceId).toBe(AUTHOR_REFERENCE_ID);
    expect(result.user?.firstName).toBe('Autor');
  });

  it('debe mostrar la identidad cuando la reseña no es anónima', () => {
    // Act
    const result = mapReviewToSummary(buildReview(false), stranger);

    // Assert
    expect(result.userReferenceId).toBe(AUTHOR_REFERENCE_ID);
    expect(result.user).toEqual({
      firstName: 'Autor',
      lastName: 'Secreto',
    });
  });

  it('no debe exponer el id numérico del autor en la reseña', () => {
    // Act
    const result = mapReviewToSummary(buildReview(false), stranger);

    // Assert
    expect(result).not.toHaveProperty('userId');
  });

  // CP-BE-RAT-003c
  it('DEF-BE-081: el autor visible de una reseña solo expone su nombre, sin email, teléfono ni id', () => {
    // Act
    const result = mapReviewToSummary(buildReview(false), stranger);

    // Assert
    expect(Object.keys(result.user ?? {}).sort()).toEqual([
      'firstName',
      'lastName',
    ]);
  });
});
