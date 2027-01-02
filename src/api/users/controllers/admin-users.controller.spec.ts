import { UsersMfaSupportService } from '@api/users/services/users-mfa-support.service';
import { UserRateLimitGuard } from '@common/guards/user-rate-limit.guard';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { AdminUsersController } from './admin-users.controller';
import { UsersApiService } from '@api/users/services/users-api.service';
import * as DTO from '@api/users/dtos';
import { UpdateEditContextRequestDTO } from '@api/users/dtos/request/edit-context.request.dto';

// En unit tests el ParseUUIDPipe de las rutas no se ejecuta — el referenceId se pasa tal cual.

const USER_REF = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const OTHER_USER_REF = '3d6f4a2b-1c8e-4b7a-9f0d-2e5c7a9b1d3f';
const ROLE_REF = '0b6f3c1e-4a8d-4f2b-9c3e-1d2a3b4c5d6e';

const mockFindAll = jest.fn();
const mockGetEditContext = jest.fn();
const mockUpdateEditContext = jest.fn();
const mockFindOneByReference = jest.fn();
const mockUpdateByReference = jest.fn();
const mockDeleteByReference = jest.fn();
const mockBlock = jest.fn();
const mockUnblock = jest.fn();

const mockJwtUser = {
  id: 1,
  email: 'user@test.com',
} as unknown as IUserDataOnJwt;
const mockOperatorUser = {
  id: 1,
  email: 'admin@test.com',
  referenceId: 'operator-ref',
} as unknown as IUserDataOnJwt;
const mockStaffOperator = {
  id: -1,
  staffId: 4,
  email: 'staff@test.com',
  referenceId: 'staff-ref',
} as unknown as IUserDataOnJwt;

const mockResetMfa = jest.fn();

describe('AdminUsersController', () => {
  let controller: AdminUsersController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminUsersController],
      providers: [
        {
          provide: UsersApiService,
          useValue: {
            findAll: mockFindAll,
            getEditContext: mockGetEditContext,
            updateEditContext: mockUpdateEditContext,
            findOneByReference: mockFindOneByReference,
            updateByReference: mockUpdateByReference,
            deleteByReference: mockDeleteByReference,
            block: mockBlock,
            unblock: mockUnblock,
          },
        },
        { provide: UsersMfaSupportService, useValue: { reset: mockResetMfa } },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(UserRateLimitGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<AdminUsersController>(AdminUsersController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('debe retornar la lista de usuarios para el usuario autenticado', async () => {
      // Arrange
      const query = {
        page: 1,
        pageSize: 10,
      } as unknown as DTO.ListUsersRequestDTO;
      const expected: DTO.UsersListResponseDTO = {
        data: [
          {
            referenceId: USER_REF,
            email: 'test@test.com',
          } as unknown as DTO.UserResponseDTO,
        ],
        pagination: { total: 1, page: 1, pageSize: 10, totalPages: 1 },
      };
      mockFindAll.mockResolvedValue(expected);

      // Act
      const result = await controller.findAll(query, mockJwtUser);

      // Assert
      expect(result).toEqual(expected);
      expect(mockFindAll).toHaveBeenCalledWith(query, mockJwtUser);
    });
  });

  describe('getEditContext', () => {
    it('debe retornar el contexto de edición del usuario por referenceId', async () => {
      // Arrange
      const referenceId = USER_REF;
      const expected = { referenceId, roles: [], permissions: [] };
      mockGetEditContext.mockResolvedValue(expected);

      // Act
      const result = await controller.getEditContext(referenceId);

      // Assert
      expect(result).toEqual(expected);
      expect(mockGetEditContext).toHaveBeenCalledWith(referenceId);
    });
  });

  describe('updateEditContext', () => {
    it('debe actualizar el contexto de edición pasando el operador que realiza el cambio', async () => {
      // Arrange
      const referenceId = USER_REF;
      const dto = {
        roleReferenceIds: [ROLE_REF],
      } as unknown as UpdateEditContextRequestDTO;
      const expected = { referenceId, updated: true };
      mockUpdateEditContext.mockResolvedValue(expected);

      // Act
      const result = await controller.updateEditContext(
        referenceId,
        dto,
        mockOperatorUser,
      );

      // Assert
      expect(result).toEqual(expected);
      expect(mockUpdateEditContext).toHaveBeenCalledWith(
        referenceId,
        dto,
        mockOperatorUser,
      );
    });
  });

  describe('findOneByReference', () => {
    it('debe retornar el usuario por su referenceId', async () => {
      // Arrange
      const referenceId = USER_REF;
      const expected = {
        referenceId,
        email: 'test@test.com',
      } as unknown as DTO.UserResponseDTO;
      mockFindOneByReference.mockResolvedValue(expected);

      // Act
      const result = await controller.findOneByReference(referenceId);

      // Assert
      expect(result).toEqual(expected);
      expect(mockFindOneByReference).toHaveBeenCalledWith(referenceId);
    });
  });

  describe('updateByReference', () => {
    it('debe actualizar el usuario por referenceId pasando el referenceId del operador', async () => {
      // Arrange
      const referenceId = USER_REF;
      const dto = {
        firstName: 'NuevoNombre',
      } as unknown as DTO.UpdateUserRequestDTO;
      const expected = {
        referenceId,
        firstName: 'NuevoNombre',
      } as unknown as DTO.UserResponseDTO;
      mockUpdateByReference.mockResolvedValue(expected);

      // Act
      const result = await controller.updateByReference(
        referenceId,
        dto,
        mockOperatorUser,
      );

      // Assert
      expect(result).toEqual(expected);
      expect(mockUpdateByReference).toHaveBeenCalledWith(
        referenceId,
        dto,
        'operator-ref',
      );
    });
  });

  describe('deleteByReference', () => {
    it('debe eliminar el usuario por referenceId pasando el referenceId del operador', async () => {
      // Arrange
      const referenceId = USER_REF;
      mockDeleteByReference.mockResolvedValue(undefined);

      // Act
      await controller.deleteByReference(referenceId, mockOperatorUser);

      // Assert
      expect(mockDeleteByReference).toHaveBeenCalledWith(
        referenceId,
        'operator-ref',
      );
    });
  });

  describe('block', () => {
    it('debe bloquear el usuario por referenceId pasando el referenceId del operador como auditoría', async () => {
      // Arrange
      const referenceId = USER_REF;
      const dto = {
        reason: 'Incumplimiento de términos',
      };
      const expected = {
        referenceId,
        isBlocked: true,
      } as unknown as DTO.UserResponseDTO;
      mockBlock.mockResolvedValue(expected);

      // Act
      const result = await controller.block(referenceId, dto, mockOperatorUser);

      // Assert
      expect(result).toEqual(expected);
      expect(mockBlock).toHaveBeenCalledWith(referenceId, dto, 'operator-ref');
    });
  });

  describe('unblock', () => {
    it('debe desbloquear el usuario por referenceId pasando el referenceId del operador como auditoría', async () => {
      // Arrange
      const referenceId = USER_REF;
      const dto = {
        reason: 'Resolvió el incumplimiento',
      };
      const expected = {
        referenceId,
        isBlocked: false,
      } as unknown as DTO.UserResponseDTO;
      mockUnblock.mockResolvedValue(expected);

      // Act
      const result = await controller.unblock(
        referenceId,
        dto,
        mockOperatorUser,
      );

      // Assert
      expect(result).toEqual(expected);
      expect(mockUnblock).toHaveBeenCalledWith(
        referenceId,
        dto,
        'operator-ref',
      );
    });
  });

  describe('actor staff del emisor externo', () => {
    it('todas las escrituras registran su referenceId', async () => {
      // Arrange
      const dto = {} as never;
      const target = OTHER_USER_REF;

      // Act
      await controller.updateEditContext(target, dto, mockStaffOperator);
      await controller.updateByReference(target, dto, mockStaffOperator);
      await controller.deleteByReference(target, mockStaffOperator);
      await controller.block(target, dto, mockStaffOperator);
      await controller.unblock(target, dto, mockStaffOperator);

      // Assert
      expect(mockUpdateEditContext).toHaveBeenCalledWith(
        target,
        dto,
        mockStaffOperator,
      );
      expect(mockUpdateByReference).toHaveBeenCalledWith(
        target,
        dto,
        'staff-ref',
      );
      expect(mockDeleteByReference).toHaveBeenCalledWith(target, 'staff-ref');
      expect(mockBlock).toHaveBeenCalledWith(target, dto, 'staff-ref');
      expect(mockUnblock).toHaveBeenCalledWith(target, dto, 'staff-ref');
    });
  });

  describe('resetMfa', () => {
    it('debe pasar el motivo y el operador al servicio de soporte', async () => {
      const operator = { referenceId: 'op' } as never;

      await controller.resetMfa('ref', { reason: 'motivo válido' }, operator);

      expect(mockResetMfa).toHaveBeenCalledWith(
        'ref',
        'motivo válido',
        operator,
      );
    });
  });
});
