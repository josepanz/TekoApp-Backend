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

// NOTE: @Param('id', ParseIntPipe) en líneas 130, 143, 153, 163 viola la regla DTO del proyecto.
// En unit tests el pipe no se ejecuta — los valores se pasan directamente como number.

const mockFindAll = jest.fn();
const mockGetEditContext = jest.fn();
const mockUpdateEditContext = jest.fn();
const mockFindOneByReference = jest.fn();
const mockUpdateByReference = jest.fn();
const mockDeleteByReference = jest.fn();
const mockFindOne = jest.fn();
const mockUpdate = jest.fn();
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
            findOne: mockFindOne,
            update: mockUpdate,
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
          { id: 1, email: 'test@test.com' } as unknown as DTO.UserResponseDTO,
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
      const referenceId = 'ref-001';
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
      const referenceId = 'ref-001';
      const dto = { roleIds: [1, 2] } as unknown as UpdateEditContextRequestDTO;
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
      const referenceId = 'ref-001';
      const expected = {
        id: 1,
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
      const referenceId = 'ref-001';
      const dto = {
        firstName: 'NuevoNombre',
      } as unknown as DTO.UpdateUserRequestDTO;
      const expected = {
        id: 1,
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
      const referenceId = 'ref-001';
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

  describe('findOne', () => {
    it('debe retornar el usuario por su ID numérico', async () => {
      // Arrange
      const expected = {
        id: 1,
        email: 'test@test.com',
      } as unknown as DTO.UserResponseDTO;
      mockFindOne.mockResolvedValue(expected);

      // Act
      const result = await controller.findOne(1);

      // Assert
      expect(result).toEqual(expected);
      expect(mockFindOne).toHaveBeenCalledWith(1);
    });
  });

  describe('update', () => {
    it('debe actualizar el usuario por ID pasando el referenceId del operador', async () => {
      // Arrange
      const dto = {
        lastName: 'NuevoApellido',
      } as unknown as DTO.UpdateUserRequestDTO;
      const expected = {
        id: 1,
        lastName: 'NuevoApellido',
      } as unknown as DTO.UserResponseDTO;
      mockUpdate.mockResolvedValue(expected);

      // Act
      const result = await controller.update(1, dto, mockOperatorUser);

      // Assert
      expect(result).toEqual(expected);
      expect(mockUpdate).toHaveBeenCalledWith(1, dto, 'operator-ref');
    });
  });

  describe('block', () => {
    it('debe bloquear el usuario pasando el referenceId del operador como auditoría', async () => {
      // Arrange
      const dto = {
        reason: 'Incumplimiento de términos',
      };
      const expected = {
        id: 1,
        isBlocked: true,
      } as unknown as DTO.UserResponseDTO;
      mockBlock.mockResolvedValue(expected);

      // Act
      const result = await controller.block(1, dto, mockOperatorUser);

      // Assert
      expect(result).toEqual(expected);
      expect(mockBlock).toHaveBeenCalledWith(1, dto, 'operator-ref');
    });
  });

  describe('unblock', () => {
    it('debe desbloquear el usuario pasando el referenceId del operador como auditoría', async () => {
      // Arrange
      const dto = {
        reason: 'Resolvió el incumplimiento',
      };
      const expected = {
        id: 1,
        isBlocked: false,
      } as unknown as DTO.UserResponseDTO;
      mockUnblock.mockResolvedValue(expected);

      // Act
      const result = await controller.unblock(1, dto, mockOperatorUser);

      // Assert
      expect(result).toEqual(expected);
      expect(mockUnblock).toHaveBeenCalledWith(1, dto, 'operator-ref');
    });
  });

  describe('actor staff del emisor externo', () => {
    it('todas las escrituras registran su referenceId', async () => {
      const dto = {} as never;

      await controller.updateEditContext('r', dto, mockStaffOperator);
      await controller.updateByReference('r', dto, mockStaffOperator);
      await controller.deleteByReference('r', mockStaffOperator);
      await controller.update(2, dto, mockStaffOperator);
      await controller.block(2, dto, mockStaffOperator);
      await controller.unblock(2, dto, mockStaffOperator);

      expect(mockUpdateEditContext).toHaveBeenCalledWith(
        'r',
        dto,
        mockStaffOperator,
      );
      expect(mockUpdateByReference).toHaveBeenCalledWith('r', dto, 'staff-ref');
      expect(mockDeleteByReference).toHaveBeenCalledWith('r', 'staff-ref');
      expect(mockUpdate).toHaveBeenCalledWith(2, dto, 'staff-ref');
      expect(mockBlock).toHaveBeenCalledWith(2, dto, 'staff-ref');
      expect(mockUnblock).toHaveBeenCalledWith(2, dto, 'staff-ref');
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
