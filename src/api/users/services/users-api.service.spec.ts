import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UserStatus } from '@prisma/client';
import { UsersApiService } from './users-api.service';
import { UsersDBService } from '@modules/users-db/services/users-db.service';
import { UserRolesDBService } from '@modules/users-db/services/user-roles-db.service';
import { EmailRulesService } from '@modules/email-rules/services/email-rules.service';
import { UploadsService } from '@api/uploads/services/uploads.service';
import { UserHelper } from '../helpers/user.helper';

const mockFindAllUsers = jest.fn();
const mockGetPresignedUrl = jest.fn();
const mockFindUserByReferenceIdWithDetail = jest.fn();
const mockUpdateUserWithContext = jest.fn();
const mockUpdateUser = jest.fn();
const mockFindUserByReferenceId = jest.fn();
const mockInactivateUser = jest.fn();
const mockIsAllowed = jest.fn();
const mockGetUserRoleIds = jest.fn();
const mockGetAllAvailableRoles = jest.fn();

const USER_REF = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const ROLE_ADMIN_REF = '0b6f3c1e-4a8d-4f2b-9c3e-1d2a3b4c5d6e';
const ROLE_OPERATOR_REF = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const ROLE_VIEWER_REF = '9b2e4f1a-3c5d-4e6f-8a7b-0c1d2e3f4a5b';

const mockUserBase = {
  id: 1,
  referenceId: USER_REF,
  firstName: 'Juan',
  lastName: 'Pérez',
  email: 'juan@test.com',
  documentNumber: '123456',
  phoneNumber: '0981000000',
  status: UserStatus.ACTIVE,
  isEmployee: false,
  isLdap: false,
  changedReason: null,
};

const mockUserResponse = {
  referenceId: USER_REF,
  email: 'juan@test.com',
  firstName: 'Juan',
  lastName: 'Pérez',
  status: UserStatus.ACTIVE,
};

const mockUserDetailResponse = {
  ...mockUserResponse,
  documentNumber: '123456',
  phoneNumber: '0981000000',
};

const mockJwtUser = { referenceId: 'op-ref-001', email: 'operador@test.com' };

describe('UsersApiService', () => {
  let service: UsersApiService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersApiService,
        { provide: EmailRulesService, useValue: { isAllowed: mockIsAllowed } },
        {
          provide: UsersDBService,
          useValue: {
            findAllUsers: mockFindAllUsers,
            findUserByReferenceIdWithDetail:
              mockFindUserByReferenceIdWithDetail,
            updateUserWithContext: mockUpdateUserWithContext,
            updateUser: mockUpdateUser,
            findUserByReferenceId: mockFindUserByReferenceId,
            inactivateUser: mockInactivateUser,
          },
        },
        {
          provide: UserRolesDBService,
          useValue: {
            getUserRoleIds: mockGetUserRoleIds,
            getAllAvailableRoles: mockGetAllAvailableRoles,
          },
        },
        {
          provide: UploadsService,
          useValue: { getPresignedUrl: mockGetPresignedUrl },
        },
      ],
    }).compile();

    service = module.get<UsersApiService>(UsersApiService);

    jest
      .spyOn(UserHelper, 'mapUserToResponse')
      .mockReturnValue(mockUserResponse as never);
    jest
      .spyOn(UserHelper, 'mapUserToDetailResponse')
      .mockReturnValue(mockUserDetailResponse as never);
  });

  afterEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('debe retornar lista paginada de usuarios con paginación calculada correctamente', async () => {
      // Arrange
      const dto = { page: 1, pageSize: 10 } as never;
      mockFindAllUsers.mockResolvedValue({ data: [mockUserBase], total: 1 });

      // Act
      const result = await service.findAll(dto, mockJwtUser as never);

      // Assert
      expect(result.data).toHaveLength(1);
      expect(result.pagination.total).toBe(1);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.pageSize).toBe(10);
      expect(result.pagination.totalPages).toBe(1);
    });

    it('debe usar valores por defecto cuando page y pageSize no se proveen', async () => {
      // Arrange
      const dto = {} as never;
      mockFindAllUsers.mockResolvedValue({ data: [], total: 0 });

      // Act
      await service.findAll(dto, mockJwtUser as never);

      // Assert
      expect(mockFindAllUsers).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          pageSize: 10,
          orderBy: 'createdAt',
          orderDir: 'desc',
        }),
      );
    });

    it('debe pasar el operatorReferenceId del JWT al servicio para excluir al propio operador', async () => {
      // Arrange
      const dto = {} as never;
      mockFindAllUsers.mockResolvedValue({ data: [], total: 0 });

      // Act
      await service.findAll(dto, mockJwtUser as never);

      // Assert
      expect(mockFindAllUsers).toHaveBeenCalledWith(
        expect.objectContaining({
          operatorReferenceId: mockJwtUser.referenceId,
        }),
      );
    });
  });

  describe('findOneByReference', () => {
    it('debe retornar el detalle del usuario cuando el referenceId existe', async () => {
      // Arrange
      mockFindUserByReferenceIdWithDetail.mockResolvedValue(mockUserBase);

      // Act
      const result = await service.findOneByReference(USER_REF);

      // Assert
      expect(mockFindUserByReferenceIdWithDetail).toHaveBeenCalledWith(
        USER_REF,
      );
      expect(result).toEqual(mockUserDetailResponse);
    });
  });

  describe('getEditContext', () => {
    it('debe retornar roles asignados y disponibles separados e identificados por referenceId', async () => {
      // Arrange
      const availableRoles = [
        {
          id: 1,
          referenceId: ROLE_ADMIN_REF,
          name: 'admin',
          displayName: 'Administrador',
          description: 'Full access',
        },
        {
          id: 2,
          referenceId: ROLE_OPERATOR_REF,
          name: 'operator',
          displayName: 'Operador',
          description: 'Partial access',
        },
        {
          id: 3,
          referenceId: ROLE_VIEWER_REF,
          name: 'viewer',
          displayName: 'Visualizador',
          description: 'Read only',
        },
      ];
      mockFindUserByReferenceIdWithDetail.mockResolvedValue({
        ...mockUserBase,
        id: 1,
      });
      mockGetUserRoleIds.mockResolvedValue([1, 3]); // tiene admin y viewer asignados
      mockGetAllAvailableRoles.mockResolvedValue(availableRoles);

      // Act
      const result = await service.getEditContext(USER_REF);

      // Assert
      expect(mockGetUserRoleIds).toHaveBeenCalledWith(1);
      expect(result.roles.assigned.map((r) => r.referenceId)).toEqual([
        ROLE_ADMIN_REF,
        ROLE_VIEWER_REF,
      ]);
      expect(result.roles.available.map((r) => r.referenceId)).toEqual([
        ROLE_OPERATOR_REF,
      ]);
      [...result.roles.assigned, ...result.roles.available].forEach((r) =>
        expect(r).not.toHaveProperty('id'),
      );
    });

    it('debe incluir los datos del usuario en el contexto sin exponer su id interno', async () => {
      // Arrange
      mockFindUserByReferenceIdWithDetail.mockResolvedValue(mockUserBase);
      mockGetUserRoleIds.mockResolvedValue([]);
      mockGetAllAvailableRoles.mockResolvedValue([]);

      // Act
      const result = await service.getEditContext(USER_REF);

      // Assert
      expect(result.user).not.toHaveProperty('id');
      expect(result.user.email).toBe(mockUserBase.email);
      expect(result.user.referenceId).toBe(mockUserBase.referenceId);
    });
  });

  describe('updateEditContext', () => {
    it('debe actualizar el contexto del usuario y retornar mensaje de confirmación', async () => {
      // Arrange
      const dto = {
        user: { firstName: 'Carlos' },
        roleReferenceIds: [ROLE_ADMIN_REF],
      } as never;
      mockFindUserByReferenceIdWithDetail.mockResolvedValue(mockUserBase);
      mockUpdateUserWithContext.mockResolvedValue(undefined);

      // Act
      const result = await service.updateEditContext(USER_REF, dto, {
        referenceId: 'op-ref',
      });

      // Assert
      expect(mockUpdateUserWithContext).toHaveBeenCalledWith(
        mockUserBase,
        dto,
        'op-ref',
      );
      expect(result.message).toBe('Usuario actualizado correctamente');
    });
  });

  describe('updateByReference', () => {
    it('debe buscar por referencia, actualizar y retornar el DTO mapeado', async () => {
      // Arrange
      const dto = { firstName: 'Pedro' } as never;
      mockFindUserByReferenceId.mockResolvedValue(mockUserBase);
      mockUpdateUser.mockResolvedValue({ ...mockUserBase, firstName: 'Pedro' });

      // Act
      const result = await service.updateByReference(
        USER_REF,
        dto,
        'operador@test.com',
      );

      // Assert
      expect(mockFindUserByReferenceId).toHaveBeenCalledWith(USER_REF);
      expect(mockUpdateUser).toHaveBeenCalledWith(
        1,
        expect.objectContaining({}),
        'operador@test.com',
      );
      expect(result).toEqual(mockUserResponse);
    });
  });

  describe('cambio de email', () => {
    const operator = 'op-ref-001';

    beforeEach(() => {
      mockFindUserByReferenceId.mockResolvedValue(mockUserBase);
      mockFindUserByReferenceIdWithDetail.mockResolvedValue(mockUserBase);
      mockUpdateUser.mockResolvedValue(mockUserBase);
      mockIsAllowed.mockResolvedValue(false);
    });

    const email = 'nuevo@yopmail.com';
    it.each<[string, () => Promise<unknown>]>([
      [
        'updateByReference',
        () => service.updateByReference(USER_REF, { email }, operator),
      ],
      [
        'updateEditContext',
        () =>
          service.updateEditContext(USER_REF, { user: { email } } as never, {
            referenceId: operator,
          }),
      ],
    ])(
      'debe responder 422 EMAIL_NOT_ALLOWED sin escribir en %s',
      async (_method, call) => {
        // Act & Assert
        await expect(call()).rejects.toMatchObject({
          status: 422,
          response: { errorCode: 'EMAIL_NOT_ALLOWED' },
        });
        expect(mockUpdateUser).not.toHaveBeenCalled();
        expect(mockUpdateUserWithContext).not.toHaveBeenCalled();
        expect(mockIsAllowed).toHaveBeenCalledWith(email, 'email-change');
      },
    );

    it('no debe consultar las reglas si el email no cambia', async () => {
      // Act
      await service.updateByReference(
        USER_REF,
        { email: mockUserBase.email.toUpperCase() },
        operator,
      );

      // Assert
      expect(mockIsAllowed).not.toHaveBeenCalled();
      expect(mockUpdateUser).toHaveBeenCalled();
    });

    it('debe actualizar cuando las reglas lo permiten', async () => {
      // Arrange
      mockIsAllowed.mockResolvedValue(true);

      // Act
      await service.updateByReference(USER_REF, { email }, operator);

      // Assert
      expect(mockIsAllowed).toHaveBeenCalledWith(email, 'email-change');
      expect(mockUpdateUser).toHaveBeenCalledWith(
        mockUserBase.id,
        expect.objectContaining({ email }),
        operator,
      );
    });
  });

  describe('deleteByReference', () => {
    it('debe inactivar al usuario encontrado por referenceId', async () => {
      // Arrange
      mockFindUserByReferenceId.mockResolvedValue(mockUserBase);
      mockInactivateUser.mockResolvedValue(undefined);

      // Act
      await service.deleteByReference(USER_REF, 'operador@test.com');

      // Assert
      expect(mockFindUserByReferenceId).toHaveBeenCalledWith(USER_REF);
      expect(mockInactivateUser).toHaveBeenCalledWith(1, 'operador@test.com');
    });
  });

  describe('block', () => {
    it('debe resolver el usuario por referenceId y bloquearlo con la razón indicada', async () => {
      // Arrange
      const dto = { reason: 'Actividad sospechosa' } as never;
      mockFindUserByReferenceId.mockResolvedValue(mockUserBase);
      mockUpdateUser.mockResolvedValue({
        ...mockUserBase,
        status: UserStatus.BLOCKED,
      });

      // Act
      const result = await service.block(USER_REF, dto, 'admin@test.com');

      // Assert
      expect(mockFindUserByReferenceId).toHaveBeenCalledWith(USER_REF);
      expect(mockUpdateUser).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          status: UserStatus.BLOCKED,
          changedReason: 'Actividad sospechosa',
        }),
        'admin@test.com',
      );
      expect(result).toEqual(mockUserResponse);
    });

    it('no debe bloquear a nadie si el referenceId no corresponde a un usuario', async () => {
      // Arrange
      mockFindUserByReferenceId.mockRejectedValue(new NotFoundException());

      // Act & Assert
      await expect(
        service.block(USER_REF, { reason: 'x' }, 'admin@test.com'),
      ).rejects.toThrow(NotFoundException);
      expect(mockUpdateUser).not.toHaveBeenCalled();
    });
  });

  describe('unblock', () => {
    it('debe resolver el usuario por referenceId, desbloquearlo y cambiar su estado a ACTIVE', async () => {
      // Arrange
      const dto = { reason: 'Revisión completada' } as never;
      mockFindUserByReferenceId.mockResolvedValue(mockUserBase);
      mockUpdateUser.mockResolvedValue({
        ...mockUserBase,
        status: UserStatus.ACTIVE,
      });

      // Act
      const result = await service.unblock(USER_REF, dto, 'admin@test.com');

      // Assert
      expect(mockFindUserByReferenceId).toHaveBeenCalledWith(USER_REF);
      expect(mockUpdateUser).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          status: UserStatus.ACTIVE,
          changedReason: 'Revisión completada',
        }),
        'admin@test.com',
      );
      expect(result).toEqual(mockUserResponse);
    });

    it('no debe desbloquear a nadie si el referenceId no corresponde a un usuario', async () => {
      // Arrange
      mockFindUserByReferenceId.mockRejectedValue(new NotFoundException());

      // Act & Assert
      await expect(
        service.unblock(USER_REF, { reason: 'x' }, 'admin@test.com'),
      ).rejects.toThrow(NotFoundException);
      expect(mockUpdateUser).not.toHaveBeenCalled();
    });
  });
});
