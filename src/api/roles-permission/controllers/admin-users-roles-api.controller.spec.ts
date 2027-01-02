import { Test, TestingModule } from '@nestjs/testing';
import { AdminUsersRolesApiController } from './admin-users-roles-api.controller';
import { RolesApiService } from '../services/roles-permission-api.service';
import { JwtAuthGuard } from '../../../modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../modules/auth/guards/permissions.guard';

const mockAssignRolesToUser = jest.fn();
const mockGetUserWithRoles = jest.fn();
const mockAssignPermissionsToUser = jest.fn();

const USER_REF = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const OTHER_USER_REF = '3d6f4a2b-1c8e-4b7a-9f0d-2e5c7a9b1d3f';
const ROLE_REF = '0b6f3c1e-4a8d-4f2b-9c3e-1d2a3b4c5d6e';

describe('AdminUsersRolesApiController', () => {
  let controller: AdminUsersRolesApiController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminUsersRolesApiController],
      providers: [
        {
          provide: RolesApiService,
          useValue: {
            assignRolesToUser: mockAssignRolesToUser,
            getUserWithRoles: mockGetUserWithRoles,
            assignPermissionsToUser: mockAssignPermissionsToUser,
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<AdminUsersRolesApiController>(
      AdminUsersRolesApiController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('assignRolesToUser', () => {
    it('debería asignar roles al usuario y retornar el resultado de la asignación', async () => {
      // Arrange
      const paramDTO = { userReferenceId: USER_REF };
      const dto = { roles: [{ referenceId: ROLE_REF }] };
      const expected = {
        userReferenceId: USER_REF,
        roles: [{ referenceId: ROLE_REF }],
      };
      mockAssignRolesToUser.mockResolvedValue(expected);

      // Act
      const result = await controller.assignRolesToUser(
        paramDTO,
        dto,
        'staff-ref',
      );

      // Assert
      expect(result).toEqual(expected);
      expect(mockAssignRolesToUser).toHaveBeenCalledTimes(1);
      expect(mockAssignRolesToUser).toHaveBeenCalledWith(
        USER_REF,
        dto,
        'staff-ref',
      );
    });

    it('debería extraer el userReferenceId del paramDTO y delegarlo al servicio', async () => {
      // Arrange
      const paramDTO = { userReferenceId: OTHER_USER_REF };
      const dto = { roles: [{ referenceId: ROLE_REF }] };
      mockAssignRolesToUser.mockResolvedValue({
        userReferenceId: OTHER_USER_REF,
        roles: [{ referenceId: ROLE_REF }],
      });

      // Act
      await controller.assignRolesToUser(paramDTO, dto, 'staff-ref');

      // Assert
      expect(mockAssignRolesToUser).toHaveBeenCalledWith(
        OTHER_USER_REF,
        dto,
        'staff-ref',
      );
    });
  });

  describe('getUserWithRoles', () => {
    it('debería retornar el usuario con sus roles asignados', async () => {
      // Arrange
      const paramDTO = { userReferenceId: USER_REF };
      const expected = {
        userReferenceId: USER_REF,
        email: 'usuario@test.com',
        roles: [{ referenceId: ROLE_REF, name: 'Admin' }],
      };
      mockGetUserWithRoles.mockResolvedValue(expected);

      // Act
      const result = await controller.getUserWithRoles(paramDTO);

      // Assert
      expect(result).toEqual(expected);
      expect(mockGetUserWithRoles).toHaveBeenCalledTimes(1);
      expect(mockGetUserWithRoles).toHaveBeenCalledWith(USER_REF);
    });

    it('debería pasar el userReferenceId al servicio correctamente', async () => {
      // Arrange
      const paramDTO = { userReferenceId: OTHER_USER_REF };
      mockGetUserWithRoles.mockResolvedValue({
        userReferenceId: OTHER_USER_REF,
        roles: [],
      });

      // Act
      await controller.getUserWithRoles(paramDTO);

      // Assert
      expect(mockGetUserWithRoles).toHaveBeenCalledWith(OTHER_USER_REF);
    });
  });

  describe('assignPermissionsToUser', () => {
    it('debería asignar permisos al usuario y retornar el resultado de la asignación', async () => {
      // Arrange
      const paramDTO = { userReferenceId: USER_REF };
      const dto = {
        permissions: [{ name: 'reports:export' }, { name: 'analytics:read' }],
      };
      const expected = {
        userReferenceId: USER_REF,
        permissions: [{ name: 'reports:export' }, { name: 'analytics:read' }],
      };
      mockAssignPermissionsToUser.mockResolvedValue(expected);

      // Act
      const result = await controller.assignPermissionsToUser(
        paramDTO,
        dto,
        'staff-ref',
      );

      // Assert
      expect(result).toEqual(expected);
      expect(mockAssignPermissionsToUser).toHaveBeenCalledTimes(1);
      expect(mockAssignPermissionsToUser).toHaveBeenCalledWith(
        USER_REF,
        dto,
        'staff-ref',
      );
    });

    it('debería extraer el userReferenceId del paramDTO al asignar permisos', async () => {
      // Arrange
      const paramDTO = { userReferenceId: OTHER_USER_REF };
      const dto = { permissions: [{ name: 'reports:export' }] };
      mockAssignPermissionsToUser.mockResolvedValue({
        userReferenceId: OTHER_USER_REF,
        permissions: [{ name: 'reports:export' }],
      });

      // Act
      await controller.assignPermissionsToUser(paramDTO, dto, 'staff-ref');

      // Assert
      expect(mockAssignPermissionsToUser).toHaveBeenCalledWith(
        OTHER_USER_REF,
        dto,
        'staff-ref',
      );
    });
  });
});
