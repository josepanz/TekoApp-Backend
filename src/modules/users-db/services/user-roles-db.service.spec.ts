import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { PrismaDatasource } from '@core/database/services/prisma.service';
import { UserRolesDBService } from './user-roles-db.service';

// ── Mock functions ─────────────────────────────────────────────────────────────
const mockUserRolesFindMany = jest.fn();
const mockUserRolesUpdateMany = jest.fn();
const mockUserRolesUpsert = jest.fn();
const mockRolesFindMany = jest.fn();
const mockRolesFindFirst = jest.fn();
const mockTxUserRolesUpdateMany = jest.fn();
const mockTxUserRolesUpsert = jest.fn();
const mockTxRolesFindFirst = jest.fn();

const ROLE_REF = '0b6f3c1e-4a8d-4f2b-9c3e-1d2a3b4c5d6e';
const OTHER_ROLE_REF = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

const mockPrisma = {
  extended: {
    userRoles: {
      findMany: mockUserRolesFindMany,
      updateMany: mockUserRolesUpdateMany,
      upsert: mockUserRolesUpsert,
    },
    roles: {
      findMany: mockRolesFindMany,
      findFirst: mockRolesFindFirst,
    },
  },
};

describe('UserRolesDBService', () => {
  let service: UserRolesDBService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserRolesDBService,
        { provide: PrismaDatasource, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<UserRolesDBService>(UserRolesDBService);
  });

  afterEach(() => jest.clearAllMocks());

  // ── getUserRoleIds ───────────────────────────────────────────────────────────
  describe('getUserRoleIds', () => {
    it('debe retornar los IDs de roles activos del usuario', async () => {
      // Arrange
      mockUserRolesFindMany.mockResolvedValue([{ roleId: 1 }, { roleId: 3 }]);

      // Act
      const result = await service.getUserRoleIds(10);

      // Assert
      expect(result).toEqual([1, 3]);
      expect(mockUserRolesFindMany).toHaveBeenCalledWith({
        where: { userId: 10, isActive: true, role: { isActive: true } },
        select: { roleId: true },
      });
    });

    it('debe retornar una lista vacía cuando el usuario no tiene roles activos', async () => {
      // Arrange
      mockUserRolesFindMany.mockResolvedValue([]);

      // Act
      const result = await service.getUserRoleIds(10);

      // Assert
      expect(result).toEqual([]);
    });
  });

  // ── replaceUserRoles ─────────────────────────────────────────────────────────
  describe('replaceUserRoles', () => {
    it('debe resolver el rol activo por referenceId, desactivar los actuales y hacer upsert con su id interno', async () => {
      // Arrange
      mockRolesFindFirst.mockResolvedValue({ id: 2 });
      mockUserRolesUpdateMany.mockResolvedValue({ count: 1 });
      mockUserRolesUpsert.mockResolvedValue({});

      // Act
      await service.replaceUserRoles(10, [ROLE_REF], 'admin@example.com');

      // Assert
      expect(mockRolesFindFirst).toHaveBeenCalledWith({
        where: { referenceId: ROLE_REF, isActive: true },
        select: { id: true },
      });
      expect(mockUserRolesUpdateMany).toHaveBeenCalledWith({
        where: { userId: 10, isActive: true },
        data: expect.objectContaining({
          isActive: false,
          lastChangedBy: 'admin@example.com',
        }) as unknown,
      });
      expect(mockUserRolesUpsert).toHaveBeenCalledWith({
        where: { userId_roleId: { userId: 10, roleId: 2 } },
        update: expect.objectContaining({ isActive: true }) as unknown,
        create: expect.objectContaining({
          userId: 10,
          roleId: 2,
          isActive: true,
        }) as unknown,
      });
    });

    it('debe usar el cliente de transacción cuando se proporciona uno', async () => {
      // Arrange
      mockTxRolesFindFirst.mockResolvedValue({ id: 3 });
      mockTxUserRolesUpdateMany.mockResolvedValue({ count: 1 });
      mockTxUserRolesUpsert.mockResolvedValue({});
      const txClient = {
        roles: { findFirst: mockTxRolesFindFirst },
        userRoles: {
          updateMany: mockTxUserRolesUpdateMany,
          upsert: mockTxUserRolesUpsert,
        },
      };

      // Act
      await service.replaceUserRoles(
        10,
        [ROLE_REF],
        'admin@example.com',
        txClient as unknown as Parameters<typeof service.replaceUserRoles>[3],
      );

      // Assert
      expect(mockTxRolesFindFirst).toHaveBeenCalled();
      expect(mockTxUserRolesUpdateMany).toHaveBeenCalled();
      expect(mockTxUserRolesUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId_roleId: { userId: 10, roleId: 3 } },
        }),
      );
      expect(mockRolesFindFirst).not.toHaveBeenCalled();
      expect(mockUserRolesUpdateMany).not.toHaveBeenCalled();
    });

    it('debe lanzar BadRequestException sin tocar los roles actuales si el rol no existe o está inactivo', async () => {
      // Arrange
      mockRolesFindFirst.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.replaceUserRoles(10, [ROLE_REF], 'admin@example.com'),
      ).rejects.toThrow('El rol indicado no existe o está inactivo');
      expect(mockUserRolesUpdateMany).not.toHaveBeenCalled();
      expect(mockUserRolesUpsert).not.toHaveBeenCalled();
    });

    it('debe lanzar BadRequestException cuando se envía una lista vacía de roles', async () => {
      // Act & Assert
      await expect(
        service.replaceUserRoles(10, [], 'admin@example.com'),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe lanzar BadRequestException cuando se intentan asignar más de un rol', async () => {
      // Act & Assert
      await expect(
        service.replaceUserRoles(
          10,
          [ROLE_REF, OTHER_ROLE_REF],
          'admin@example.com',
        ),
      ).rejects.toThrow(BadRequestException);
      expect(mockRolesFindFirst).not.toHaveBeenCalled();
    });
  });

  // ── getAllAvailableRoles ──────────────────────────────────────────────────────
  describe('getAllAvailableRoles', () => {
    it('debe retornar todos los roles activos con su referenceId ordenados por nombre', async () => {
      // Arrange
      const roles = [
        {
          id: 1,
          referenceId: ROLE_REF,
          name: 'ADMIN',
          displayName: 'Administrador',
          description: 'Rol admin',
        },
        {
          id: 2,
          referenceId: OTHER_ROLE_REF,
          name: 'USER',
          displayName: 'Usuario',
          description: null,
        },
      ];
      mockRolesFindMany.mockResolvedValue(roles);

      // Act
      const result = await service.getAllAvailableRoles();

      // Assert
      expect(result).toEqual(roles);
      expect(mockRolesFindMany).toHaveBeenCalledWith({
        where: { isActive: true },
        select: {
          id: true,
          referenceId: true,
          name: true,
          displayName: true,
          description: true,
        },
        orderBy: { name: 'asc' },
      });
    });

    it('debe retornar lista vacía cuando no hay roles activos', async () => {
      // Arrange
      mockRolesFindMany.mockResolvedValue([]);

      // Act
      const result = await service.getAllAvailableRoles();

      // Assert
      expect(result).toEqual([]);
    });
  });
});
