import {
  approximateAddress,
  mapServiceRequestToResponse,
  mapServiceToResponse,
  mapServicesToResponse,
  RawService,
} from './services-response.helper';

const USER_REF = '1d4b7e2a-9c3f-4a6b-8e5d-2f7c1a9b3e60';
const PROFESSIONAL_USER_REF = '5e8a2c71-4b9d-4f3e-a6c2-7d1b9e0f3a58';
const PROFESSIONAL_REF = 'a7c3e915-2d6b-4e8f-9a1c-3b5d7f9e1c24';
const SERVICE_REF = 'f2b6d4a8-1e3c-4b7d-9f5a-6c8e0a2b4d71';
const CATEGORY_REF = '8c1e5a3d-7f2b-4d9e-b6a4-0e3c5f7a9b12';
const REQUEST_REF = '4f9a1c7e-3b5d-4e2a-8c6f-9d1b3e5a7c80';

// Tarea 8 (platform-hardening-2026-09): el contacto del dueño de cada cuenta (cliente o
// profesional) no debe exponerse en ServiceUserSummaryResponseDTO cuando desactivó
// shareContactInfo — ver el comentario de la función en services-response.helper.ts.

describe('mapServiceToResponse', () => {
  const baseUser = {
    id: 1,
    documentNumber: '4567890',
    lastLogin: new Date('2026-12-01T00:00:00Z'),
    status: 'ACTIVE',
    checksum: 'abc',
    referenceId: USER_REF,
    email: 'cliente@example.com',
    firstName: 'Juan',
    lastName: 'Pérez',
    phoneNumber: '+595981234567',
    shareContactInfo: true,
  };

  const baseProfessionalUser = {
    id: 2,
    referenceId: PROFESSIONAL_USER_REF,
    email: 'profesional@example.com',
    firstName: 'Ana',
    lastName: 'Gómez',
    phoneNumber: '+595987654321',
    shareContactInfo: true,
  };

  const baseService = {
    id: 100,
    referenceId: SERVICE_REF,
    userId: 1,
    professionalId: 5,
    categoryId: 3,
    serviceTypeId: 4,
    description: 'Caño roto',
    status: 'ACCEPTED',
    latitude: -25.2637,
    longitude: -57.5759,
    address: 'Av. España 1234, Villa Morra, Asunción',
    images: [],
    isUrgent: false,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    checksum: 'interno',
    createdBy: 'sistema',
    title: 'Reparación de cañería',
    users: baseUser,
    professional: {
      id: 5,
      referenceId: PROFESSIONAL_REF,
      user: baseProfessionalUser,
    },
    category: {
      id: 3,
      referenceId: CATEGORY_REF,
      name: 'Plomería',
      slug: 'plomeria',
      icon: null,
    },
  } as unknown as RawService;

  it('debe exponer las partes y la categoría por referenceId, nunca por su id interno', () => {
    // Act
    const result = mapServiceToResponse(baseService);

    // Assert
    expect(result.referenceId).toBe(SERVICE_REF);
    expect(result.userReferenceId).toBe(USER_REF);
    expect(result.professionalReferenceId).toBe(PROFESSIONAL_REF);
    expect(result.categoryReferenceId).toBe(CATEGORY_REF);
    expect(result.category?.referenceId).toBe(CATEGORY_REF);
    expect(result.professional?.referenceId).toBe(PROFESSIONAL_REF);
    for (const key of ['id', 'userId', 'professionalId', 'categoryId']) {
      expect(result).not.toHaveProperty(key);
    }
    expect(result.users).not.toHaveProperty('id');
    expect(result.professional).not.toHaveProperty('id');
    expect(result.professional?.user).not.toHaveProperty('id');
    expect(result.category).not.toHaveProperty('id');
  });

  it('debe devolver professionalReferenceId null cuando el servicio no tiene profesional asignado', () => {
    // Arrange
    const service = { ...baseService, professional: null };

    // Act
    const result = mapServiceToResponse(service);

    // Assert
    expect(result.professionalReferenceId).toBeNull();
    expect(result.professional).toBeNull();
  });

  it('debe exponer email y phoneNumber del cliente cuando shareContactInfo es true', () => {
    // Act
    const result = mapServiceToResponse(baseService);

    // Assert
    expect(result.users.email).toBe('cliente@example.com');
    expect(result.users.phoneNumber).toBe('+595981234567');
  });

  it('no debe exponer email ni phoneNumber del cliente cuando shareContactInfo es false', () => {
    // Arrange
    const service = {
      ...baseService,
      users: { ...baseUser, shareContactInfo: false },
    };

    // Act
    const result = mapServiceToResponse(service);

    // Assert — las claves no viajan (no un `null` que confirme que el dato existe).
    expect(result.users.email).toBeUndefined();
    expect(result.users.phoneNumber).toBeUndefined();
    expect('email' in result.users).toBe(false);
    expect('phoneNumber' in result.users).toBe(false);
    // El resto de los campos del cliente sigue viajando normalmente.
    expect(result.users.firstName).toBe('Juan');
  });

  it('no debe exponer el contacto del profesional cuando su propio shareContactInfo es false', () => {
    // Arrange — el campo vive en Users sin distinción de rol, aplica igual al profesional.
    const service = {
      ...baseService,
      professional: {
        ...baseService.professional,
        user: { ...baseProfessionalUser, shareContactInfo: false },
      },
    };

    // Act
    const result = mapServiceToResponse(service);

    // Assert
    expect(result.professional?.user.email).toBeUndefined();
    expect(result.professional?.user.phoneNumber).toBeUndefined();
    // El contacto del cliente no se ve afectado por la preferencia del profesional.
    expect(result.users.email).toBe('cliente@example.com');
  });

  it('no debe fallar cuando el servicio no tiene professional asignado', () => {
    // Arrange
    const service = { ...baseService, professional: null };

    // Act & Assert
    expect(() => mapServiceToResponse(service)).not.toThrow();
  });

  it('mapServicesToResponse debe aplicar el mismo enmascarado a cada elemento de la lista', () => {
    // Arrange
    const services = [
      baseService,
      { ...baseService, users: { ...baseUser, shareContactInfo: false } },
    ];

    // Act
    const result = mapServicesToResponse(services);

    // Assert
    expect(result[0].users.email).toBe('cliente@example.com');
    expect(result[1].users.email).toBeUndefined();
  });

  it('S2-API3: nunca copia la fila Users ni campos internos del servicio', () => {
    // Act
    const result = mapServiceToResponse(baseService);
    const json = JSON.stringify(result);

    // Assert
    expect(Object.keys(result.users).sort()).toEqual(
      ['email', 'firstName', 'lastName', 'phoneNumber', 'referenceId'].sort(),
    );
    expect(json).not.toContain('4567890');
    expect(json).not.toContain('lastLogin');
    expect(json).not.toContain('checksum');
    expect(json).not.toContain('createdBy');
  });

  it('S2-API3: la vista de marketplace quita el contacto, reduce la dirección y aproxima las coordenadas', () => {
    // Act
    const result = mapServiceToResponse(baseService, {
      kind: 'marketplace',
      obfuscationSecret: 'secreto',
      now: new Date('2027-01-01T12:00:00Z'),
    });
    const again = mapServiceToResponse(baseService, {
      kind: 'marketplace',
      obfuscationSecret: 'secreto',
      now: new Date('2027-01-01T18:00:00Z'),
    });

    // Assert
    expect(result.users).toEqual({
      referenceId: USER_REF,
      firstName: 'Juan',
      lastName: 'Pérez',
    });
    expect('email' in (result.professional?.user ?? {})).toBe(false);
    expect(result.address).toBe('Villa Morra, Asunción');
    expect(result.isLocationApproximate).toBe(true);
    expect(result.latitude).not.toBe(-25.2637);
    expect(Math.abs(result.latitude + 25.2637)).toBeLessThan(0.0031);
    expect(Math.abs(result.longitude + 57.5759)).toBeLessThan(0.0031);
    // Determinista en el día: repetir la consulta no permite promediar ruido.
    expect(again.latitude).toBe(result.latitude);
    expect(again.longitude).toBe(result.longitude);
  });

  it('S2-API3: la vista completa conserva dirección y coordenadas exactas', () => {
    // Act
    const result = mapServiceToResponse(baseService);

    // Assert
    expect(result.address).toBe('Av. España 1234, Villa Morra, Asunción');
    expect(result.latitude).toBe(-25.2637);
    expect(result.isLocationApproximate).toBe(false);
  });

  it('debe mapear las ofertas con el referenceId del servicio y del profesional, sin PK internas', () => {
    // Act
    const result = mapServiceToResponse({
      ...baseService,
      requests: [
        {
          id: 7,
          referenceId: REQUEST_REF,
          serviceId: 100,
          professionalId: 5,
          professional: { referenceId: PROFESSIONAL_REF },
          status: 'PENDING',
          proposedPrice: 80000,
          createdAt: new Date('2026-12-02T00:00:00Z'),
          checksum: 'x',
        },
      ],
    } as unknown as RawService);

    // Assert
    expect(result.requests?.[0]).toEqual(
      expect.objectContaining({
        referenceId: REQUEST_REF,
        serviceId: SERVICE_REF,
        professionalReferenceId: PROFESSIONAL_REF,
      }),
    );
    expect(result.requests?.[0]).not.toHaveProperty('id');
    expect(result.requests?.[0]).not.toHaveProperty('professionalId');
    expect(JSON.stringify(result.requests)).not.toContain('checksum');
  });
});

describe('mapServiceRequestToResponse', () => {
  const baseRequest = {
    id: 7,
    referenceId: REQUEST_REF,
    serviceId: 100,
    professionalId: 5,
    status: 'PENDING',
    proposedPrice: 80000,
    proposedHours: null,
    message: 'Puedo ir mañana',
    createdAt: new Date('2026-12-02T00:00:00Z'),
    checksum: 'interno',
    service: { referenceId: SERVICE_REF },
    professional: { referenceId: PROFESSIONAL_REF },
  } as unknown as Parameters<typeof mapServiceRequestToResponse>[0];

  it('debe devolver solo la lista cerrada de campos, con referenceId en lugar de PK internas', () => {
    // Act
    const result = mapServiceRequestToResponse(baseRequest);

    // Assert
    expect(result).toEqual({
      referenceId: REQUEST_REF,
      serviceId: SERVICE_REF,
      professionalReferenceId: PROFESSIONAL_REF,
      status: 'PENDING',
      proposedPrice: 80000,
      proposedHours: null,
      message: 'Puedo ir mañana',
      createdAt: new Date('2026-12-02T00:00:00Z'),
    });
  });

  it('debe incluir el resumen del profesional (sin ids internos) cuando viene su usuario', () => {
    // Arrange
    const request = {
      ...baseRequest,
      professional: {
        id: 5,
        referenceId: PROFESSIONAL_REF,
        user: {
          id: 2,
          referenceId: PROFESSIONAL_USER_REF,
          firstName: 'Ana',
          lastName: 'Gómez',
          email: 'profesional@example.com',
        },
      },
    } as unknown as Parameters<typeof mapServiceRequestToResponse>[0];

    // Act
    const result = mapServiceRequestToResponse(request);

    // Assert
    expect(result.professional).toEqual({
      referenceId: PROFESSIONAL_REF,
      user: {
        referenceId: PROFESSIONAL_USER_REF,
        firstName: 'Ana',
        lastName: 'Gómez',
      },
    });
  });

  it('debe devolver cadenas vacías cuando faltan el servicio o el profesional relacionados', () => {
    // Arrange
    const request = {
      ...baseRequest,
      service: null,
      professional: null,
    } as unknown as Parameters<typeof mapServiceRequestToResponse>[0];

    // Act
    const result = mapServiceRequestToResponse(request);

    // Assert
    expect(result.serviceId).toBe('');
    expect(result.professionalReferenceId).toBe('');
    expect(result).not.toHaveProperty('professional');
  });
});

describe('approximateAddress', () => {
  it.each([
    ['Av. España 1234, Villa Morra, Asunción', 'Villa Morra, Asunción'],
    ['Mcal. López 3500, Asunción 1209', 'Asunción'],
    ['Calle 5 de Mayo 123', 'Calle de Mayo'],
    ['  ,  Lambaré ', 'Lambaré'],
  ])('%s -> %s', (input, expected) => {
    expect(approximateAddress(input)).toBe(expected);
  });
});
