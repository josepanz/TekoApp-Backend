import { Test, TestingModule } from '@nestjs/testing';
import { ProfessionalStatus } from '@prisma/client';
import { PrismaDatasource } from '@/core/database/services/prisma.service';
import { ProfessionalPositionDbService } from './professional-position-db.service';
import { FindNearbyQueryDTO } from '@/api/locations/dtos/request/find-nearby-query.dto';

const CATEGORY_REFERENCE_ID = '3f1c9a2e-7b4d-4e8a-9c6f-2d1b5a7e9c30';

// ── Mocks a nivel de módulo ────────────────────────────────────────────────

const mockFindUnique = jest.fn();
const mockFindFirst = jest.fn();
const mockCount = jest.fn();
const mockUsersCount = jest.fn();
const mockFindMany = jest.fn();
const mockUpdate = jest.fn();
const mockUpdateMany = jest.fn();
const mockQueryRaw = jest.fn();

const mockPrisma = {
  extended: {
    professionals: {
      findUnique: mockFindUnique,
      findFirst: mockFindFirst,
      count: mockCount,
      findMany: mockFindMany,
      update: mockUpdate,
      updateMany: mockUpdateMany,
    },
    users: { count: mockUsersCount },
    $queryRaw: mockQueryRaw,
  },
};

// ── Fixtures ───────────────────────────────────────────────────────────────
const baseProfessional = {
  id: 1,
  name: 'Juan Pérez',
  currentLatitude: -25.2867,
  currentLongitude: -57.647,
  lastLocationUpdate: new Date('2024-01-01T10:00:00Z'),
  isOnline: true,
  isAvailable: true,
};

describe('ProfessionalPositionDbService', () => {
  let service: ProfessionalPositionDbService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProfessionalPositionDbService,
        { provide: PrismaDatasource, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ProfessionalPositionDbService>(
      ProfessionalPositionDbService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  // ── findById ───────────────────────────────────────────────────────────
  describe('findById', () => {
    it('debe retornar el profesional cuando el id existe', async () => {
      // Arrange
      mockFindUnique.mockResolvedValue(baseProfessional);

      // Act
      const result = await service.findById(1);

      // Assert
      expect(result).toEqual(baseProfessional);
      expect(mockFindUnique).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('debe retornar null cuando el profesional no existe', async () => {
      // Arrange
      mockFindUnique.mockResolvedValue(null);

      // Act
      const result = await service.findById(999);

      // Assert
      expect(result).toBeNull();
    });
  });

  // ── isUserActive ───────────────────────────────────────────────────────
  describe('isUserActive', () => {
    it.each([
      [1, true],
      [0, false],
    ])(
      'DEF-BE-073: con %i cuentas activas debe retornar %s',
      async (count, expected) => {
        // Arrange
        mockUsersCount.mockResolvedValue(count);

        // Act
        const result = await service.isUserActive('user-ref-1');

        // Assert
        expect(result).toBe(expected);
        expect(mockUsersCount).toHaveBeenCalledWith({
          where: {
            referenceId: 'user-ref-1',
            status: {
              in: ['ACTIVE', 'PENDING_VERIFICATION', 'PENDING_DELETION'],
            },
          },
        });
      },
    );
  });

  // ── countOnline ────────────────────────────────────────────────────────
  describe('countOnline', () => {
    it('debe retornar la cantidad de profesionales que cumplen la condición', async () => {
      // Arrange
      mockCount.mockResolvedValue(5);
      const whereClause = { isOnline: true };

      // Act
      const result = await service.countOnline(whereClause);

      // Assert
      expect(result).toBe(5);
      expect(mockCount).toHaveBeenCalledWith({ where: whereClause });
    });

    it('debe retornar 0 cuando no hay profesionales que coincidan', async () => {
      // Arrange
      mockCount.mockResolvedValue(0);

      // Act
      const result = await service.countOnline({ isOnline: false });

      // Assert
      expect(result).toBe(0);
    });
  });

  // ── findMany ───────────────────────────────────────────────────────────
  describe('findMany', () => {
    it('debe retornar la lista de profesionales con los args aplicados e incluir el referenceId de la categoría', async () => {
      // Arrange
      const professionals = [baseProfessional];
      mockFindMany.mockResolvedValue(professionals);
      const args = { where: { isOnline: true }, take: 10 };

      // Act
      const result = await service.findMany(args);

      // Assert
      expect(result).toEqual(professionals);
      expect(mockFindMany).toHaveBeenCalledWith({
        ...args,
        include: { category: { select: { referenceId: true } } },
      });
    });

    it('debe retornar lista vacía cuando no hay resultados', async () => {
      // Arrange
      mockFindMany.mockResolvedValue([]);

      // Act
      const result = await service.findMany({ where: { isOnline: false } });

      // Assert
      expect(result).toEqual([]);
    });
  });

  // ── updateLocationIfDue ────────────────────────────────────────────────
  describe('updateLocationIfDue', () => {
    it('debe escribir solo si la posición guardada tiene al menos el intervalo', async () => {
      // Arrange
      const at = new Date('2026-01-01T10:01:00Z');

      // Act
      await service.updateLocationIfDue(1, -25.28, -57.64, at, 60);

      // Assert
      expect(mockUpdateMany).toHaveBeenCalledWith({
        where: {
          id: 1,
          OR: [
            { lastLocationUpdate: null },
            { lastLocationUpdate: { lte: new Date('2026-01-01T10:00:00Z') } },
          ],
        },
        data: {
          currentLatitude: -25.28,
          currentLongitude: -57.64,
          lastLocationUpdate: at,
        },
      });
    });
  });

  describe('findPublishableByIds', () => {
    it('debe filtrar por ids, aprobados, verificados y los filtros pedidos', async () => {
      // Arrange
      mockFindMany.mockResolvedValue([baseProfessional]);

      // Act
      await service.findPublishableByIds([1, 2], {
        categoryReferenceId: CATEGORY_REFERENCE_ID,
        onlineOnly: true,
      });

      // Assert
      expect(mockFindMany).toHaveBeenCalledWith({
        include: { category: { select: { referenceId: true } } },
        where: {
          id: { in: [1, 2] },
          status: ProfessionalStatus.APPROVED,
          verificationStatus: 'VERIFIED',
          category: { referenceId: CATEGORY_REFERENCE_ID },
          isOnline: true,
        },
      });
    });

    it('no debe consultar la base sin candidatos', async () => {
      // Act
      const result = await service.findPublishableByIds([], {});

      // Assert
      expect(result).toEqual([]);
      expect(mockFindMany).not.toHaveBeenCalled();
    });
  });

  // ── findNearby ─────────────────────────────────────────────────────────
  // Con $queryRaw (tagged template), el mock recibe (stringsArray, ...valores
  // interpolados) — los filtros condicionales viajan como fragmentos `Prisma.Sql`
  // (objeto con `.text`/`.values`), no como texto plano, así que se inspeccionan
  // por valor en vez de por substring en el string de la query.
  const sqlFragmentsOf = (callArgs: unknown[]): { text: string }[] =>
    callArgs
      .slice(1)
      .filter(
        (v): v is { text: string } =>
          typeof v === 'object' && v !== null && 'text' in v,
      );

  // $queryRaw nunca pasa por el `$extends` de Prisma — la fila real de Postgres llega con los
  // nombres de columna crudos (snake_case) y los NUMERIC como string, no camelCase/number.
  const rawNearbyRow = {
    id: 1,
    reference_id: '9d2e4f6a-1b3c-4d5e-8f7a-6b5c4d3e2f10',
    category_id: 3,
    category_reference_id: CATEGORY_REFERENCE_ID,
    description: 'Plomero',
    hourly_rate: '50000.00',
    current_latitude: '-25.2867000',
    current_longitude: '-57.6470000',
    is_available: true,
    is_online: true,
    average_rating: '4.50',
    distance: 1.2,
  };

  describe('findNearby', () => {
    it('debe ejecutar la query raw y retornar los profesionales cercanos con distancia', async () => {
      // Arrange
      const nearby = [rawNearbyRow];
      mockQueryRaw.mockResolvedValue(nearby);

      const dto: FindNearbyQueryDTO = {
        latitude: -25.2867,
        longitude: -57.647,
        radius: 5,
        limit: 10,
        availableOnly: false,
        onlineOnly: false,
      };

      // Act
      const result = await service.findNearby(dto);

      // Assert
      expect(result).toEqual(nearby);
      const [stringsArray, ...values]: unknown[] = mockQueryRaw.mock
        .calls[0] as unknown[];
      expect((stringsArray as string[]).join('')).toContain('SELECT *');
      expect(values).toEqual(
        expect.arrayContaining([
          dto.latitude,
          dto.longitude,
          dto.radius,
          dto.limit,
        ]),
      );
    });

    it('debe filtrar por el referenceId de la categoría mediante subselect cuando se provee', async () => {
      // Arrange
      mockQueryRaw.mockResolvedValue([]);

      const dto: FindNearbyQueryDTO = {
        latitude: -25.2867,
        longitude: -57.647,
        radius: 5,
        limit: 10,
        categoryReferenceId: CATEGORY_REFERENCE_ID,
        availableOnly: false,
        onlineOnly: false,
      };

      // Act
      await service.findNearby(dto);

      // Assert
      const fragments = sqlFragmentsOf(mockQueryRaw.mock.calls[0] as unknown[]);
      const categoryFragment = fragments.find((f) =>
        f.text.includes('FROM categories WHERE reference_id'),
      );
      expect(categoryFragment).toBeDefined();
      expect(
        (categoryFragment as unknown as { values: unknown[] }).values,
      ).toEqual([CATEGORY_REFERENCE_ID]);
    });

    it('debe incluir filtro de disponibilidad cuando availableOnly es true', async () => {
      // Arrange
      mockQueryRaw.mockResolvedValue([]);

      const dto: FindNearbyQueryDTO = {
        latitude: -25.2867,
        longitude: -57.647,
        radius: 5,
        limit: 10,
        availableOnly: true,
        onlineOnly: false,
      };

      // Act
      await service.findNearby(dto);

      // Assert
      const fragments = sqlFragmentsOf(mockQueryRaw.mock.calls[0] as unknown[]);
      expect(
        fragments.some((f) => f.text.includes('is_available = true')),
      ).toBe(true);
    });

    it('debe incluir filtro de online cuando onlineOnly es true', async () => {
      // Arrange
      mockQueryRaw.mockResolvedValue([]);

      const dto: FindNearbyQueryDTO = {
        latitude: -25.2867,
        longitude: -57.647,
        radius: 5,
        limit: 10,
        availableOnly: false,
        onlineOnly: true,
      };

      // Act
      await service.findNearby(dto);

      // Assert
      const fragments = sqlFragmentsOf(mockQueryRaw.mock.calls[0] as unknown[]);
      expect(fragments.some((f) => f.text.includes('is_online = true'))).toBe(
        true,
      );
    });

    it('debe filtrar por el valor real del enum de status (APPROVED en mayúscula, no "approved")', async () => {
      // Arrange — este es el test que hubiera atrapado el bug real: el código tenía
      // hardcodeado `status = 'approved'` (string suelto, minúscula) contra la columna
      // `status`, que en Postgres es el enum nativo `ProfessionalStatus` con valores en
      // MAYÚSCULA (PENDING/APPROVED/REJECTED/SUSPENDED). Ese literal nunca calzaba con un
      // valor real del enum, así que `GET /locations/nearby` tiraba 500 contra Postgres real
      // en producción — ningún test lo detectaba porque todos mockean `$queryRaw` y nunca
      // ejecutan SQL de verdad. Este test inspecciona el valor resuelto en vez de asumirlo.
      mockQueryRaw.mockResolvedValue([]);

      const dto: FindNearbyQueryDTO = {
        latitude: -25.2867,
        longitude: -57.647,
        radius: 5,
        limit: 10,
        availableOnly: false,
        onlineOnly: false,
      };

      // Act
      await service.findNearby(dto);

      // Assert
      const fragments = sqlFragmentsOf(mockQueryRaw.mock.calls[0] as unknown[]);
      expect(
        fragments.some((f) => f.text === `'${ProfessionalStatus.APPROVED}'`),
      ).toBe(true);
      expect(fragments.some((f) => f.text === "'approved'")).toBe(false);
    });

    it('no debe incluir GROUP BY (redundante: id es PK, no hay agregación real)', async () => {
      // Arrange
      mockQueryRaw.mockResolvedValue([]);

      const dto: FindNearbyQueryDTO = {
        latitude: -25.2867,
        longitude: -57.647,
        radius: 5,
        limit: 10,
        availableOnly: false,
        onlineOnly: false,
      };

      // Act
      await service.findNearby(dto);

      // Assert
      const [stringsArray]: unknown[] = mockQueryRaw.mock.calls[0] as unknown[];
      expect((stringsArray as string[]).join('')).not.toContain('GROUP BY');
    });

    it('DEF-BE-018: filtra el radio fuera de la subconsulta (nunca un HAVING sin GROUP BY, 500 en Postgres real)', async () => {
      // Arrange
      mockQueryRaw.mockResolvedValue([]);

      // Act
      await service.findNearby({
        latitude: -25.2867,
        longitude: -57.647,
        radius: 5,
        limit: 10,
        availableOnly: false,
        onlineOnly: false,
      });

      // Assert
      const [stringsArray]: unknown[] = mockQueryRaw.mock.calls[0] as unknown[];
      const sql = (stringsArray as string[]).join('');
      expect(sql).not.toContain('HAVING');
      expect(sql).toContain('WHERE distance <=');
    });

    it('debe retornar lista vacía cuando no hay profesionales en el radio', async () => {
      // Arrange
      mockQueryRaw.mockResolvedValue([]);

      const dto: FindNearbyQueryDTO = {
        latitude: 0,
        longitude: 0,
        radius: 1,
        limit: 10,
        availableOnly: false,
        onlineOnly: false,
      };

      // Act
      const result = await service.findNearby(dto);

      // Assert
      expect(result).toEqual([]);
    });
  });

  describe('setOnlineStatus', () => {
    it('debe actualizar el estado online del profesional', async () => {
      // Arrange
      const expected = { id: 1, isOnline: true };
      mockUpdate.mockResolvedValue(expected);

      // Act
      const result = await service.setOnlineStatus(1, true);

      // Assert
      expect(result).toEqual(expected);
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { isOnline: true },
      });
    });
  });

  describe('findByReferenceId', () => {
    it('debe buscar el profesional por su referenceId público y devolver solo el id interno', async () => {
      // Arrange
      mockFindUnique.mockResolvedValue({ id: 42 });

      // Act
      const result = await service.findByReferenceId('pro-ref');

      // Assert
      expect(result).toEqual({ id: 42 });
      expect(mockFindUnique).toHaveBeenCalledWith({
        where: { referenceId: 'pro-ref' },
        select: { id: true },
      });
    });
  });

  describe('findByUserReferenceId', () => {
    it('debe retornar el id del profesional asociado al referenceId del usuario', async () => {
      // Arrange
      mockFindFirst.mockResolvedValue({ id: 42, referenceId: 'pro-ref' });

      // Act
      const result = await service.findByUserReferenceId('user-ref-1');

      // Assert
      expect(result).toEqual({ id: 42, referenceId: 'pro-ref' });
      expect(mockFindFirst).toHaveBeenCalledWith({
        where: { user: { referenceId: 'user-ref-1' } },
        select: { id: true, referenceId: true },
      });
    });

    it('debe retornar null si el usuario no tiene perfil profesional', async () => {
      // Arrange
      mockFindFirst.mockResolvedValue(null);

      // Act
      const result = await service.findByUserReferenceId('user-ref-1');

      // Assert
      expect(result).toBeNull();
    });
  });
});
