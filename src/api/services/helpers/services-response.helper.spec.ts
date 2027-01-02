import {
  approximateAddress,
  mapServiceToResponse,
  mapServicesToResponse,
  RawService,
} from './services-response.helper';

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
    referenceId: 'user-ref-1',
    email: 'cliente@example.com',
    firstName: 'Juan',
    lastName: 'Pérez',
    phoneNumber: '+595981234567',
    shareContactInfo: true,
  };

  const baseProfessionalUser = {
    id: 2,
    referenceId: 'prof-user-ref-1',
    email: 'profesional@example.com',
    firstName: 'Ana',
    lastName: 'Gómez',
    phoneNumber: '+595987654321',
    shareContactInfo: true,
  };

  const baseService = {
    id: 100,
    referenceId: 'svc-ref-1',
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
      referenceId: 'prof-ref-1',
      user: baseProfessionalUser,
    },
  } as unknown as RawService;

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
      [
        'email',
        'firstName',
        'id',
        'lastName',
        'phoneNumber',
        'referenceId',
      ].sort(),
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
      id: 1,
      referenceId: 'user-ref-1',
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

  it('mapea las ofertas con el referenceId del servicio, sin la PK interna', () => {
    // Act
    const result = mapServiceToResponse({
      ...baseService,
      requests: [
        {
          id: 7,
          referenceId: 'req-1',
          serviceId: 100,
          professionalId: 5,
          status: 'PENDING',
          proposedPrice: 80000,
          createdAt: new Date('2026-12-02T00:00:00Z'),
          checksum: 'x',
        },
      ],
    } as unknown as RawService);

    // Assert
    expect(result.requests?.[0]).toEqual(
      expect.objectContaining({ referenceId: 'req-1', serviceId: 'svc-ref-1' }),
    );
    expect(JSON.stringify(result.requests)).not.toContain('checksum');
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
