import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { RolesApiService } from './roles-permission-api.service';
import { RolesDBService } from '../../../modules/roles-permission-db/services/roles-db.service';
import { PermissionsDBService } from '../../../modules/roles-permission-db/services/permissions-db.service';
import { UserRolesDBService } from '../../../modules/roles-permission-db/services/user-roles-db.service';
import { UserPermissionsDBService } from '../../../modules/roles-permission-db/services/user-permissions-db.service';
import { UsersDBService } from '../../../modules/users-db/services/users-db.service';
import { RolesPermissionsMapper } from '../helpers';

const ROLE_REF = '0b6f3c1e-4a8d-4f2b-9c3e-1d2a3b4c5d6e';
const ROLE_REF_2 = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const ROLE_REF_3 = '9b2e4f1a-3c5d-4e6f-8a7b-0c1d2e3f4a5b';
const USER_REF = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';

// --- RolesDBService mocks ---
const mockCreateRole = jest.fn();
const mockGetRoleById = jest.fn();
const mockGetRoleWithPermissions = jest.fn();
const mockGetAllRoles = jest.fn();
const mockGetRolesStats = jest.fn();
const mockUpdateRole = jest.fn();
const mockFindIdByReferenceId = jest.fn();
const mockFindActiveIdsByReferenceIds = jest.fn();

// --- PermissionsDBService mocks ---
const mockValidatePermissionsByName = jest.fn();

// --- UserRolesDBService mocks ---
const mockAssignRolesToUserWithValidation = jest.fn();
const mockGetUserRoles = jest.fn();

// --- UserPermissionsDBService mocks ---
const mockGetUserPermissions = jest.fn();
const mockAssignPermissionsToUserWithValidation = jest.fn();

// --- UsersDBService mocks ---
const mockFindByReferenceId = jest.fn();
const mockGetRolePermissions = jest.fn();

// --- RolesPermissionsMapper mocks ---
const mockPermissionToResponse = jest.fn();
const mockRoleToResponse = jest.fn();
const mockRoleWithPermissionsToResponse = jest.fn();

describe('RolesApiService', () => {
  let service: RolesApiService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesApiService,
        {
          provide: RolesDBService,
          useValue: {
            createRole: mockCreateRole,
            getRoleById: mockGetRoleById,
            getRoleWithPermissions: mockGetRoleWithPermissions,
            getAllRoles: mockGetAllRoles,
            getRolesStats: mockGetRolesStats,
            updateRole: mockUpdateRole,
            findIdByReferenceId: mockFindIdByReferenceId,
            findActiveIdsByReferenceIds: mockFindActiveIdsByReferenceIds,
          },
        },
        {
          provide: PermissionsDBService,
          useValue: {
            validatePermissionsByName: mockValidatePermissionsByName,
          },
        },
        {
          provide: UserRolesDBService,
          useValue: {
            assignRolesToUserWithValidation:
              mockAssignRolesToUserWithValidation,
            getUserRoles: mockGetUserRoles,
          },
        },
        {
          provide: UserPermissionsDBService,
          useValue: {
            getUserPermissions: mockGetUserPermissions,
            assignPermissionsToUserWithValidation:
              mockAssignPermissionsToUserWithValidation,
          },
        },
        {
          provide: UsersDBService,
          useValue: {
            findByReferenceId: mockFindByReferenceId,
            getRolePermissions: mockGetRolePermissions,
          },
        },
        {
          provide: RolesPermissionsMapper,
          useValue: {
            permissionToResponse: mockPermissionToResponse,
            roleToResponse: mockRoleToResponse,
            roleWithPermissionsToResponse: mockRoleWithPermissionsToResponse,
          },
        },
      ],
    }).compile();

    service = module.get<RolesApiService>(RolesApiService);
  });

  afterEach(() => jest.clearAllMocks());

  // ──────────────────────────────────────────────
  // createRole
  // ──────────────────────────────────────────────
  describe('createRole', () => {
    it('debe crear el rol y retornar la respuesta mapeada', async () => {
      // Arrange
      const dto = { name: 'admin', description: 'Administrador' };
      const createdBy = 'user@test.com';
      const roleEntity = { id: 1, name: 'admin', description: 'Administrador' };
      const mappedResponse = { id: 1, name: 'admin' };
      mockCreateRole.mockResolvedValue(roleEntity);
      mockRoleToResponse.mockReturnValue(mappedResponse);

      // Act
      const result = await service.createRole(dto, createdBy);

      // Assert
      expect(mockCreateRole).toHaveBeenCalledWith({
        name: dto.name,
        description: dto.description,
        createdBy,
      });
      expect(mockRoleToResponse).toHaveBeenCalledWith(roleEntity);
      expect(result).toEqual(mappedResponse);
    });
  });

  // ──────────────────────────────────────────────
  // getRoleById
  // ──────────────────────────────────────────────
  describe('getRoleById', () => {
    it('debe resolver el rol por referenceId y retornarlo con sus permisos asignados', async () => {
      // Arrange
      const roleEntity = {
        id: 5,
        referenceId: ROLE_REF,
        name: 'editor',
        rolePermissions: [
          {
            permission: {
              id: 1,
              name: 'content:read',
              displayName: 'Leer contenido',
              description: null,
              isActive: true,
            },
          },
        ],
      };
      const mappedResponse = {
        referenceId: ROLE_REF,
        name: 'editor',
        permissions: [{ name: 'content:read' }],
        permissionsCount: 1,
      };
      mockFindIdByReferenceId.mockResolvedValue(5);
      mockGetRoleWithPermissions.mockResolvedValue(roleEntity);
      mockRoleWithPermissionsToResponse.mockReturnValue(mappedResponse);

      // Act
      const result = await service.getRoleById(ROLE_REF);

      // Assert
      expect(mockFindIdByReferenceId).toHaveBeenCalledWith(ROLE_REF);
      expect(mockGetRoleWithPermissions).toHaveBeenCalledWith(5);
      expect(mockRoleWithPermissionsToResponse).toHaveBeenCalledWith(
        roleEntity,
      );
      expect(result).toEqual(mappedResponse);
    });

    it('debe propagar NotFoundException si el referenceId del rol no existe', async () => {
      // Arrange
      mockFindIdByReferenceId.mockRejectedValue(new NotFoundException());

      // Act & Assert
      await expect(service.getRoleById(ROLE_REF)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockGetRoleWithPermissions).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────
  // getAllRoles
  // ──────────────────────────────────────────────
  describe('getAllRoles', () => {
    it('debe retornar la lista de roles con estadísticas', async () => {
      // Arrange
      const query = { page: 1, limit: 10 } as never;
      const rolesEntities = [
        { id: 1, name: 'admin' },
        { id: 2, name: 'editor' },
      ];
      const stats = { total: 2, active: 2, inactive: 0 };
      mockGetAllRoles.mockResolvedValue(rolesEntities);
      mockGetRolesStats.mockResolvedValue(stats);
      mockRoleToResponse.mockImplementation(
        (role: { id: number; name: string }) => ({
          id: role.id,
          name: role.name,
        }),
      );

      // Act
      const result = await service.getAllRoles(query);

      // Assert
      expect(mockGetAllRoles).toHaveBeenCalledWith(query);
      expect(mockGetRolesStats).toHaveBeenCalled();
      expect(result.roles).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.active).toBe(2);
      expect(result.inactive).toBe(0);
    });

    it('debe retornar lista vacía cuando no hay roles', async () => {
      // Arrange
      mockGetAllRoles.mockResolvedValue([]);
      mockGetRolesStats.mockResolvedValue({ total: 0, active: 0, inactive: 0 });

      // Act
      const result = await service.getAllRoles({} as never);

      // Assert
      expect(result.roles).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  // ──────────────────────────────────────────────
  // updateRole
  // ──────────────────────────────────────────────
  describe('updateRole', () => {
    it('debe resolver el rol por referenceId, actualizarlo y retornar la respuesta mapeada', async () => {
      // Arrange
      const dto = {
        name: 'superadmin',
        description: 'Super admin',
        isActive: true,
      };
      const updatedBy = 'admin@test.com';
      const updatedEntity = {
        id: 3,
        referenceId: ROLE_REF,
        name: 'superadmin',
      };
      const mappedResponse = { referenceId: ROLE_REF, name: 'superadmin' };
      mockFindIdByReferenceId.mockResolvedValue(3);
      mockUpdateRole.mockResolvedValue(updatedEntity);
      mockRoleToResponse.mockReturnValue(mappedResponse);

      // Act
      const result = await service.updateRole(ROLE_REF, dto, updatedBy);

      // Assert
      expect(mockFindIdByReferenceId).toHaveBeenCalledWith(ROLE_REF);
      expect(mockUpdateRole).toHaveBeenCalledWith(3, {
        name: dto.name,
        description: dto.description,
        isActive: dto.isActive,
        lastChangedBy: updatedBy,
      });
      expect(mockRoleToResponse).toHaveBeenCalledWith(updatedEntity);
      expect(result).toEqual(mappedResponse);
    });

    it('no debe actualizar nada si el referenceId del rol no existe', async () => {
      // Arrange
      mockFindIdByReferenceId.mockRejectedValue(new NotFoundException());

      // Act & Assert
      await expect(
        service.updateRole(ROLE_REF, { name: 'x' }, 'admin@test.com'),
      ).rejects.toThrow(NotFoundException);
      expect(mockUpdateRole).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────
  // assignRolesToUser
  // ──────────────────────────────────────────────
  describe('assignRolesToUser', () => {
    it('debe lanzar NotFoundException si el usuario no existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.assignRolesToUser(
          USER_REF,
          { roles: [{ referenceId: ROLE_REF }] },
          'admin@test.com',
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockAssignRolesToUserWithValidation).not.toHaveBeenCalled();
    });

    it('debe incluir el referenceId del usuario en el mensaje de NotFoundException', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.assignRolesToUser(
          USER_REF,
          { roles: [{ referenceId: ROLE_REF }] },
          'admin@test.com',
        ),
      ).rejects.toThrow(`El usuario con ID ${USER_REF} no existe`);
    });

    it('debe asignar roles y retornar el resultado con referenceIds y sin ids internos', async () => {
      // Arrange
      const dto = {
        roles: [{ referenceId: ROLE_REF }, { referenceId: ROLE_REF_2 }],
      };
      const assignedBy = 'admin@test.com';
      const user = {
        id: 1,
        referenceId: USER_REF,
        email: 'user@test.com',
        firstName: 'Juan',
        lastName: 'Pérez',
      };
      const userRoles = [
        {
          role: {
            id: 10,
            referenceId: ROLE_REF,
            name: 'admin',
            displayName: 'Admin',
          },
        },
        {
          role: {
            id: 20,
            referenceId: ROLE_REF_2,
            name: 'editor',
            displayName: 'Editor',
          },
        },
      ];
      mockFindByReferenceId.mockResolvedValue(user);
      mockFindActiveIdsByReferenceIds.mockResolvedValue([10, 20]);
      mockAssignRolesToUserWithValidation.mockResolvedValue(undefined);
      mockGetUserRoles.mockResolvedValue(userRoles);

      // Act
      const result = await service.assignRolesToUser(USER_REF, dto, assignedBy);

      // Assert
      expect(mockFindByReferenceId).toHaveBeenCalledWith(USER_REF);
      expect(mockAssignRolesToUserWithValidation).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 1, roleIds: [10, 20] }),
      );
      expect(result.success).toBe(true);
      expect(result.userReferenceId).toBe(USER_REF);
      expect(result).not.toHaveProperty('userId');
      expect(result.userEmail).toBe('user@test.com');
      expect(result.assignedBy).toBe(assignedBy);
      expect(result.roles[0]).toEqual(
        expect.objectContaining({ referenceId: ROLE_REF, name: 'admin' }),
      );
      expect(result.roles[0]).not.toHaveProperty('id');
    });

    it('debe deduplicar los referenceId de roles antes de resolverlos', async () => {
      // Arrange
      const dto = {
        roles: [
          { referenceId: ROLE_REF },
          { referenceId: ROLE_REF },
          { referenceId: ROLE_REF_2 },
        ],
      };
      const user = {
        id: 1,
        referenceId: USER_REF,
        email: 'user@test.com',
        firstName: 'Ana',
        lastName: 'López',
      };
      const userRoles = [
        {
          role: {
            id: 10,
            referenceId: ROLE_REF,
            name: 'admin',
            displayName: '',
          },
        },
      ];
      mockFindByReferenceId.mockResolvedValue(user);
      mockFindActiveIdsByReferenceIds.mockResolvedValue([10, 20]);
      mockAssignRolesToUserWithValidation.mockResolvedValue(undefined);
      mockGetUserRoles.mockResolvedValue(userRoles);

      // Act
      await service.assignRolesToUser(USER_REF, dto, 'admin@test.com');

      // Assert
      expect(mockFindActiveIdsByReferenceIds).toHaveBeenCalledWith([
        ROLE_REF,
        ROLE_REF_2,
      ]);
    });

    it('no debe asignar nada si algún rol no existe o está inactivo', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        id: 1,
        referenceId: USER_REF,
        email: 'user@test.com',
        firstName: 'Ana',
        lastName: 'López',
      });
      mockFindActiveIdsByReferenceIds.mockRejectedValue(
        new NotFoundException(),
      );

      // Act & Assert
      await expect(
        service.assignRolesToUser(
          USER_REF,
          { roles: [{ referenceId: ROLE_REF }] },
          'admin@test.com',
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockAssignRolesToUserWithValidation).not.toHaveBeenCalled();
    });

    it('debe retornar el conteo correcto de roles asignados', async () => {
      // Arrange
      const dto = {
        roles: [
          { referenceId: ROLE_REF },
          { referenceId: ROLE_REF_2 },
          { referenceId: ROLE_REF_3 },
        ],
      };
      const user = {
        id: 1,
        referenceId: USER_REF,
        email: 'user@test.com',
        firstName: 'Carlos',
        lastName: 'Ruiz',
      };
      const userRoles = [
        {
          role: {
            id: 1,
            referenceId: ROLE_REF,
            name: 'admin',
            displayName: 'Admin',
          },
        },
        {
          role: {
            id: 2,
            referenceId: ROLE_REF_2,
            name: 'editor',
            displayName: 'Editor',
          },
        },
        {
          role: {
            id: 3,
            referenceId: ROLE_REF_3,
            name: 'viewer',
            displayName: 'Viewer',
          },
        },
      ];
      mockFindByReferenceId.mockResolvedValue(user);
      mockFindActiveIdsByReferenceIds.mockResolvedValue([1, 2, 3]);
      mockAssignRolesToUserWithValidation.mockResolvedValue(undefined);
      mockGetUserRoles.mockResolvedValue(userRoles);

      // Act
      const result = await service.assignRolesToUser(
        USER_REF,
        dto,
        'admin@test.com',
      );

      // Assert
      expect(result.totalProcessed).toBe(3);
      expect(result.successfulAssignments).toBe(3);
      expect(result.failedAssignments).toBe(0);
      expect(result.roles).toHaveLength(3);
    });
  });

  // ──────────────────────────────────────────────
  // getUserWithRoles
  // ──────────────────────────────────────────────
  describe('getUserWithRoles', () => {
    it('debe lanzar NotFoundException si el usuario no existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getUserWithRoles(USER_REF)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('debe incluir el referenceId del usuario en el mensaje de NotFoundException', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getUserWithRoles(USER_REF)).rejects.toThrow(
        `El usuario con ID ${USER_REF} no existe`,
      );
    });

    it('debe retornar usuario con roles, permisos directos y todos los permisos sin ids internos', async () => {
      // Arrange
      const user = {
        id: 1,
        referenceId: USER_REF,
        email: 'user@test.com',
        firstName: 'María',
        lastName: 'García',
      };
      const userRoles = [
        {
          role: {
            id: 10,
            referenceId: ROLE_REF,
            name: 'admin',
            displayName: 'Admin',
            description: 'Administrador',
            isActive: true,
          },
        },
      ];
      const directPermissions = [
        {
          permission: {
            id: 100,
            name: 'read:users',
            displayName: 'Leer usuarios',
          },
        },
      ];
      const rolePermissionsData = [{ name: 'write:posts' }];
      mockFindByReferenceId.mockResolvedValue(user);
      mockGetUserRoles.mockResolvedValue(userRoles);
      mockGetUserPermissions.mockResolvedValue(directPermissions);
      mockGetRolePermissions.mockResolvedValue(rolePermissionsData);

      // Act
      const result = await service.getUserWithRoles(USER_REF);

      // Assert
      expect(mockFindByReferenceId).toHaveBeenCalledWith(USER_REF);
      expect(mockGetUserRoles).toHaveBeenCalledWith(1);
      expect(result.userReferenceId).toBe(USER_REF);
      expect(result).not.toHaveProperty('userId');
      expect(result.email).toBe('user@test.com');
      expect(result.roles).toEqual([
        expect.objectContaining({ referenceId: ROLE_REF, name: 'admin' }),
      ]);
      expect(result.roles[0]).not.toHaveProperty('id');
      expect(result.directPermissions).toEqual([
        {
          name: 'read:users',
          displayName: 'Leer usuarios',
          source: 'directo',
        },
      ]);
      result.allPermissions.forEach((p) => expect(p).not.toHaveProperty('id'));
      expect(result.rolesCount).toBe(1);
    });

    it('debe incluir permisos de rol y permisos directos en allPermissions', async () => {
      // Arrange
      const user = {
        id: 1,
        referenceId: USER_REF,
        email: 'user@test.com',
        firstName: 'Luis',
        lastName: 'Torres',
      };
      const userRoles = [
        {
          role: {
            id: 10,
            referenceId: ROLE_REF,
            name: 'admin',
            displayName: 'Admin',
            description: 'Administrador',
            isActive: true,
          },
        },
      ];
      const directPermissions = [
        {
          permission: {
            id: 200,
            name: 'delete:posts',
            displayName: 'Eliminar posts',
          },
        },
      ];
      const rolePermissionsData = [
        { name: 'read:posts' },
        { name: 'write:posts' },
      ];
      mockFindByReferenceId.mockResolvedValue(user);
      mockGetUserRoles.mockResolvedValue(userRoles);
      mockGetUserPermissions.mockResolvedValue(directPermissions);
      mockGetRolePermissions.mockResolvedValue(rolePermissionsData);

      // Act
      const result = await service.getUserWithRoles(USER_REF);

      // Assert
      // rolePermissions: read:posts, write:posts + directPermission: delete:posts = 3 unique
      expect(result.allPermissions).toHaveLength(3);
      expect(result.permissionsCount).toBe(3);
    });

    it('debe agregar permisos directos al mapa de allPermissions con source "directo"', async () => {
      // Arrange
      const user = {
        id: 1,
        referenceId: USER_REF,
        email: 'user@test.com',
        firstName: 'Sofía',
        lastName: 'Méndez',
      };
      const userRoles = [
        {
          role: {
            id: 10,
            referenceId: ROLE_REF,
            name: 'admin',
            displayName: 'Admin',
            description: '',
            isActive: true,
          },
        },
      ];
      const directPermissions = [
        {
          permission: {
            id: 300,
            name: 'special:action',
            displayName: 'Acción especial',
          },
        },
      ];
      mockFindByReferenceId.mockResolvedValue(user);
      mockGetUserRoles.mockResolvedValue(userRoles);
      mockGetUserPermissions.mockResolvedValue(directPermissions);
      mockGetRolePermissions.mockResolvedValue([]);

      // Act
      const result = await service.getUserWithRoles(USER_REF);

      // Assert
      const directPerm = result.allPermissions.find(
        (p) => p.name === 'special:action',
      );
      expect(directPerm).toBeDefined();
      expect(directPerm.source).toBe('directo');
    });

    it('debe llamar a getRolePermissions con los IDs internos de roles del usuario', async () => {
      // Arrange
      const user = {
        id: 1,
        referenceId: USER_REF,
        email: 'user@test.com',
        firstName: 'Pedro',
        lastName: 'Núñez',
      };
      const userRoles = [
        {
          role: {
            id: 10,
            referenceId: ROLE_REF,
            name: 'admin',
            displayName: '',
            description: '',
            isActive: true,
          },
        },
        {
          role: {
            id: 20,
            referenceId: ROLE_REF_2,
            name: 'editor',
            displayName: '',
            description: '',
            isActive: true,
          },
        },
      ];
      mockFindByReferenceId.mockResolvedValue(user);
      mockGetUserRoles.mockResolvedValue(userRoles);
      mockGetUserPermissions.mockResolvedValue([]);
      mockGetRolePermissions.mockResolvedValue([]);

      // Act
      await service.getUserWithRoles(USER_REF);

      // Assert
      expect(mockGetRolePermissions).toHaveBeenCalledWith([10, 20]);
    });
  });

  // ──────────────────────────────────────────────
  // assignPermissionsToUser
  // ──────────────────────────────────────────────
  describe('assignPermissionsToUser', () => {
    const user = {
      id: 1,
      referenceId: USER_REF,
      email: 'user@test.com',
      firstName: 'Elena',
      lastName: 'Vega',
    };

    it('debe validar los permisos por nombre (sin duplicados) y asignarlos por id interno', async () => {
      // Arrange
      const dto = {
        permissions: [
          { name: 'read:users' },
          { name: 'write:users' },
          { name: 'read:users' },
        ],
      };
      const validatedPerms = [
        { id: 101, name: 'read:users', displayName: 'Leer usuarios' },
        { id: 102, name: 'write:users', displayName: 'Escribir usuarios' },
      ];
      mockFindByReferenceId.mockResolvedValue(user);
      mockValidatePermissionsByName.mockResolvedValue(validatedPerms);
      mockAssignPermissionsToUserWithValidation.mockResolvedValue(undefined);

      // Act
      await service.assignPermissionsToUser(USER_REF, dto, 'admin@test.com');

      // Assert
      expect(mockValidatePermissionsByName).toHaveBeenCalledWith([
        'read:users',
        'write:users',
      ]);
      expect(mockAssignPermissionsToUserWithValidation).toHaveBeenCalledWith({
        userId: 1,
        permissionIds: [101, 102],
        createdBy: 'admin@test.com',
      });
    });

    it('debe asignar permisos y retornar resultado con referenceId del usuario y sin ids internos', async () => {
      // Arrange
      const dto = { permissions: [{ name: 'read:users' }] };
      const assignedBy = 'admin@test.com';
      const validatedPerms = [
        { id: 101, name: 'read:users', displayName: 'Leer usuarios' },
      ];
      mockFindByReferenceId.mockResolvedValue(user);
      mockValidatePermissionsByName.mockResolvedValue(validatedPerms);
      mockAssignPermissionsToUserWithValidation.mockResolvedValue(undefined);

      // Act
      const result = await service.assignPermissionsToUser(
        USER_REF,
        dto,
        assignedBy,
      );

      // Assert
      expect(result.success).toBe(true);
      expect(result.userReferenceId).toBe(USER_REF);
      expect(result).not.toHaveProperty('userId');
      expect(result.userEmail).toBe('user@test.com');
      expect(result.assignedBy).toBe(assignedBy);
      expect(result.permissions).toHaveLength(1);
      expect(result.permissions[0]).toEqual(
        expect.objectContaining({ name: 'read:users' }),
      );
      expect(result.permissions[0]).not.toHaveProperty('id');
    });

    it('debe retornar los conteos correctos de permisos procesados', async () => {
      // Arrange
      const dto = {
        permissions: [{ name: 'p1' }, { name: 'p2' }, { name: 'p3' }],
      };
      const validatedPerms = [
        { id: 1, name: 'p1', displayName: '' },
        { id: 2, name: 'p2', displayName: '' },
        { id: 3, name: 'p3', displayName: '' },
      ];
      mockFindByReferenceId.mockResolvedValue(user);
      mockValidatePermissionsByName.mockResolvedValue(validatedPerms);
      mockAssignPermissionsToUserWithValidation.mockResolvedValue(undefined);

      // Act
      const result = await service.assignPermissionsToUser(
        USER_REF,
        dto,
        'admin@test.com',
      );

      // Assert
      expect(result.totalProcessed).toBe(3);
      expect(result.successfulAssignments).toBe(3);
      expect(result.failedAssignments).toBe(0);
    });

    it('debe lanzar NotFoundException sin validar ni asignar si el usuario no existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.assignPermissionsToUser(
          USER_REF,
          { permissions: [{ name: 'read:users' }] },
          'admin@test.com',
        ),
      ).rejects.toThrow(`El usuario con ID ${USER_REF} no existe`);
      expect(mockValidatePermissionsByName).not.toHaveBeenCalled();
      expect(mockAssignPermissionsToUserWithValidation).not.toHaveBeenCalled();
    });

    it('no debe asignar nada si algún permiso no existe o está inactivo', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(user);
      mockValidatePermissionsByName.mockRejectedValue(new NotFoundException());

      // Act & Assert
      await expect(
        service.assignPermissionsToUser(
          USER_REF,
          { permissions: [{ name: 'no:existe' }] },
          'admin@test.com',
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockAssignPermissionsToUserWithValidation).not.toHaveBeenCalled();
    });
  });
});
