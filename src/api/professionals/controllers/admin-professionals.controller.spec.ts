import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from '@auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@modules/auth/guards/permissions.guard';
import { PERMISSIONS_KEY } from '@common/decorators/permissions.decorator';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { IUserDataOnJwt } from '@modules/auth/interfaces/user-data-on-jwt.interface';
import { AdminProfessionalsController } from './admin-professionals.controller';
import { ProfessionalsService } from '../services/professionals.service';
import { VerifyProfessionalRequestDTO } from '../dtos/request';

const mockVerifyProfessional = jest.fn();
const mockSuspendProfessional = jest.fn();
const mockReactivateProfessional = jest.fn();
const mockGetStatusHistory = jest.fn();
const mockListForAdmin = jest.fn();

const mockAuditReq = {
  user: { id: 1, referenceId: 'admin-ref' } as unknown as IUserDataOnJwt,
  ip: '10.0.0.7',
  headers: { 'user-agent': 'jest-agent' },
};
const AUDIT_ARGS = [
  { userId: 1, referenceId: 'admin-ref' },
  { ip: '10.0.0.7', userAgent: 'jest-agent' },
];
const PROFESSIONAL_REFERENCE_ID = '9b2d4f61-3c8e-4a7b-b5d2-6e1f0a9c8d73';
const mockParam = { referenceId: PROFESSIONAL_REFERENCE_ID };

describe('AdminProfessionalsController', () => {
  let controller: AdminProfessionalsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminProfessionalsController],
      providers: [
        {
          provide: ProfessionalsService,
          useValue: {
            verifyProfessional: mockVerifyProfessional,
            suspendProfessional: mockSuspendProfessional,
            reactivateProfessional: mockReactivateProfessional,
            getStatusHistory: mockGetStatusHistory,
            listForAdmin: mockListForAdmin,
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<AdminProfessionalsController>(
      AdminProfessionalsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('verifyProfessional', () => {
    it('debe requerir el permiso de verificación de profesionales o admin:all', () => {
      // Arrange & Act
      const requiredPermissions = new Reflector().get<string[]>(
        PERMISSIONS_KEY,
        // eslint-disable-next-line @typescript-eslint/unbound-method -- solo se lee su metadata, nunca se invoca desatado de la instancia
        controller.verifyProfessional,
      );

      // Assert
      expect(requiredPermissions).toEqual([
        PERMISSIONS.PROFESSIONALS.VERIFY,
        PERMISSIONS.ADMIN.ALL,
      ]);
    });

    it('debe verificar el profesional con el DTO de verificación y el userId del token', async () => {
      // Arrange
      const dto = {
        documentUrl: 'https://s3.example.com/doc.pdf',
      } as unknown as VerifyProfessionalRequestDTO;
      const expected = {
        referenceId: PROFESSIONAL_REFERENCE_ID,
        isVerified: true,
      };
      mockVerifyProfessional.mockResolvedValue(expected);

      // Act
      const result = await controller.verifyProfessional(
        mockParam,
        dto,
        mockAuditReq,
      );

      // Assert
      expect(result).toEqual(expected);
      expect(mockVerifyProfessional).toHaveBeenCalledWith(
        PROFESSIONAL_REFERENCE_ID,
        dto,
        ...AUDIT_ARGS,
      );
    });
  });

  describe('suspendProfessional', () => {
    it('debe requerir el permiso de verificación de profesionales o admin:all', () => {
      // Arrange & Act
      const requiredPermissions = new Reflector().get<string[]>(
        PERMISSIONS_KEY,
        // eslint-disable-next-line @typescript-eslint/unbound-method -- solo se lee su metadata, nunca se invoca desatado de la instancia
        controller.suspendProfessional,
      );

      // Assert
      expect(requiredPermissions).toEqual([
        PERMISSIONS.PROFESSIONALS.VERIFY,
        PERMISSIONS.ADMIN.ALL,
      ]);
    });

    it('debe suspender el profesional extrayendo la razón del DTO', async () => {
      // Arrange
      const dto = {
        reason: 'Comportamiento inapropiado',
      };
      const expected = {
        referenceId: PROFESSIONAL_REFERENCE_ID,
        isSuspended: true,
      };
      mockSuspendProfessional.mockResolvedValue(expected);

      // Act
      const result = await controller.suspendProfessional(
        mockParam,
        dto,
        mockAuditReq,
      );

      // Assert
      expect(result).toEqual(expected);
      expect(mockSuspendProfessional).toHaveBeenCalledWith(
        PROFESSIONAL_REFERENCE_ID,
        'Comportamiento inapropiado',
        ...AUDIT_ARGS,
      );
    });
  });

  describe('reactivateProfessional', () => {
    it('debe requerir los mismos permisos que suspend', () => {
      const reflector = new Reflector();
      const reactivate = reflector.get<string[]>(
        PERMISSIONS_KEY,
        // eslint-disable-next-line @typescript-eslint/unbound-method -- solo se lee su metadata
        controller.reactivateProfessional,
      );
      const suspend = reflector.get<string[]>(
        PERMISSIONS_KEY,
        // eslint-disable-next-line @typescript-eslint/unbound-method -- solo se lee su metadata
        controller.suspendProfessional,
      );

      expect(reactivate).toEqual(suspend);
      expect(reactivate).toEqual([
        PERMISSIONS.PROFESSIONALS.VERIFY,
        PERMISSIONS.ADMIN.ALL,
      ]);
    });

    it('debe reactivar el profesional extrayendo la razón del DTO', async () => {
      const expected = {
        referenceId: PROFESSIONAL_REFERENCE_ID,
        status: 'APPROVED',
      };
      mockReactivateProfessional.mockResolvedValue(expected);

      const result = await controller.reactivateProfessional(
        mockParam,
        { reason: 'Apelación aceptada' },
        mockAuditReq,
      );

      expect(result).toEqual(expected);
      expect(mockReactivateProfessional).toHaveBeenCalledWith(
        PROFESSIONAL_REFERENCE_ID,
        'Apelación aceptada',
        ...AUDIT_ARGS,
      );
    });
  });

  describe('actor staff del emisor externo', () => {
    const req = {
      ...mockAuditReq,
      user: {
        id: -1,
        staffId: 4,
        referenceId: 'staff-ref',
      } as unknown as IUserDataOnJwt,
    };
    const staffArgs = [
      { referenceId: 'staff-ref', staffId: 4 },
      { ip: '10.0.0.7', userAgent: 'jest-agent' },
    ];

    it('verify, suspend y reactivate no llevan id de usuario', async () => {
      const dto = {} as VerifyProfessionalRequestDTO;

      await controller.verifyProfessional(mockParam, dto, req);
      await controller.suspendProfessional(mockParam, { reason: 'x' }, req);
      await controller.reactivateProfessional(mockParam, { reason: 'y' }, req);

      expect(mockVerifyProfessional).toHaveBeenCalledWith(
        PROFESSIONAL_REFERENCE_ID,
        dto,
        ...staffArgs,
      );
      expect(mockSuspendProfessional).toHaveBeenCalledWith(
        PROFESSIONAL_REFERENCE_ID,
        'x',
        ...staffArgs,
      );
      expect(mockReactivateProfessional).toHaveBeenCalledWith(
        PROFESSIONAL_REFERENCE_ID,
        'y',
        ...staffArgs,
      );
    });
  });

  describe('getStatusHistory', () => {
    it('debe requerir el permiso de gestión de profesionales o admin:all', () => {
      const required = new Reflector().get<string[]>(
        PERMISSIONS_KEY,
        // eslint-disable-next-line @typescript-eslint/unbound-method -- solo se lee su metadata
        controller.getStatusHistory,
      );

      expect(required).toEqual([
        PERMISSIONS.PROFESSIONALS.VERIFY,
        PERMISSIONS.ADMIN.ALL,
      ]);
    });

    it('debe delegar en el servicio con el referenceId y la paginación', async () => {
      const expected = { data: [], pagination: { total: 0 } };
      mockGetStatusHistory.mockResolvedValue(expected);
      const query = { page: 2, pageSize: 5 } as never;

      const result = await controller.getStatusHistory(mockParam, query);

      expect(result).toEqual(expected);
      expect(mockGetStatusHistory).toHaveBeenCalledWith(
        PROFESSIONAL_REFERENCE_ID,
        query,
      );
    });
  });

  // CP-BE-ADM-062
  it('debe delegar el listado y exigir el permiso de lectura', async () => {
    const page = { data: [], pagination: { total: 0 } };
    mockListForAdmin.mockResolvedValue(page);

    await expect(controller.findAll({ search: 'ana' })).resolves.toBe(page);

    expect(mockListForAdmin).toHaveBeenCalledWith({ search: 'ana' });
    expect(
      Reflect.getMetadata(
        PERMISSIONS_KEY,
        Object.getOwnPropertyDescriptor(
          AdminProfessionalsController.prototype,
          'findAll',
        )?.value as object,
      ),
    ).toEqual([PERMISSIONS.PROFESSIONALS.READ, PERMISSIONS.ADMIN.ALL]);
  });
});
