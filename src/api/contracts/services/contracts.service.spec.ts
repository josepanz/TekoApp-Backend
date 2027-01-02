import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ContractStatus, Prisma } from '@prisma/client';
import { PERMISSIONS } from '@common/enum/permissions.enum';
import { ContractsService } from './contracts.service';
import { ContractsDbService } from '@modules/contracts-db/services/contracts-db.service';
import { BudgetsDbService } from '@modules/budgets-db/services/budgets-db.service';
import { LegalConsentsDbService } from '@modules/legal-consents-db/services/legal-consents-db.service';
import { StorageService } from '@modules/storage/services/storage.service';
import { ReportService } from '@modules/report/services/report.service';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';

const mockFindByReferenceIdWithFullContext = jest.fn();
const mockFindByBudgetOptionId = jest.fn();
const mockFindActiveVersionByType = jest.fn();
const mockCreate = jest.fn();
const mockFindByReferenceId = jest.fn();
const mockSignAsClientTransaction = jest.fn();
const mockSignAsProfessionalTransaction = jest.fn();
const mockSetPdfKey = jest.fn();
const mockFindAuditPaginated = jest.fn();
const mockFindByUserId = jest.fn();
const mockGetPresignedUrlQueue = jest.fn();
const mockUploadFilesQueue = jest.fn();
const mockGenerate = jest.fn();
const mockNotificationsCreate = jest.fn();

const CLIENT_USER_ID = 1;
const PROFESSIONAL_USER_ID = 2;
const PROFESSIONAL_ID = 20;

const mockOption = {
  id: 100,
  label: 'Estándar',
  description: null,
  totalPrice: new Prisma.Decimal(500),
  estimatedHours: null,
  isSelected: true,
  lineItems: [
    {
      itemType: 'LABOR',
      description: 'Mano de obra',
      quantity: new Prisma.Decimal(1),
      unitPrice: new Prisma.Decimal(500),
      subtotal: new Prisma.Decimal(500),
      catalogItem: null,
      selectionType: 'REQUIRED',
      alternativeGroup: null,
      isSelected: true,
    },
  ],
  serviceRequest: {
    service: {
      id: 10,
      userId: CLIENT_USER_ID,
      title: 'Pintura de living',
      description: 'Pintar el living',
      category: { name: 'Pintura' },
    },
    professional: { id: PROFESSIONAL_ID, userId: PROFESSIONAL_USER_ID },
  },
};

const mockContract = {
  id: 5,
  referenceId: 'contract-ref',
  status: ContractStatus.PENDING_CLIENT_SIGNATURE,
  clientUserId: CLIENT_USER_ID,
  client: { firstName: 'Juan', lastName: 'Pérez' },
  professional: {
    id: PROFESSIONAL_ID,
    userId: PROFESSIONAL_USER_ID,
    user: { firstName: 'Ana', lastName: 'Gómez' },
  },
  contentSnapshot: {
    service: { title: 'Pintura de living', description: 'Pintar el living' },
    budgetOption: { label: 'Estándar', totalPrice: 500 },
    lineItems: [],
  },
  legalTermsVersion: null,
  clientSignatureName: null,
  professionalSignatureName: null,
  clientSignedAt: null,
  professionalSignedAt: null,
  pdfKey: null,
};

describe('ContractsService', () => {
  let service: ContractsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContractsService,
        {
          provide: ContractsDbService,
          useValue: {
            findByBudgetOptionId: mockFindByBudgetOptionId,
            create: mockCreate,
            findByReferenceId: mockFindByReferenceId,
            signAsClientTransaction: mockSignAsClientTransaction,
            signAsProfessionalTransaction: mockSignAsProfessionalTransaction,
            setPdfKey: mockSetPdfKey,
            findAuditPaginated: mockFindAuditPaginated,
            findByUserId: mockFindByUserId,
          },
        },
        {
          provide: BudgetsDbService,
          useValue: {
            findByReferenceIdWithFullContext:
              mockFindByReferenceIdWithFullContext,
          },
        },
        {
          provide: LegalConsentsDbService,
          useValue: { findActiveVersionByType: mockFindActiveVersionByType },
        },
        {
          provide: StorageService,
          useValue: {
            getPresignedUrlQueue: mockGetPresignedUrlQueue,
            uploadFilesQueue: mockUploadFilesQueue,
          },
        },
        { provide: ReportService, useValue: { generate: mockGenerate } },
        {
          provide: NotificationsService,
          useValue: { create: mockNotificationsCreate },
        },
      ],
    }).compile();

    service = module.get<ContractsService>(ContractsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('generateContract', () => {
    it('H-06: el snapshot del contrato solo lleva los ítems elegidos por el cliente', async () => {
      // Arrange
      const base = mockOption.lineItems[0];
      mockFindByReferenceIdWithFullContext.mockResolvedValue({
        ...mockOption,
        lineItems: [
          base,
          {
            ...base,
            description: 'Repuesto económico',
            selectionType: 'ALTERNATIVE',
            alternativeGroup: 'repuesto',
            isSelected: false,
          },
          {
            ...base,
            description: 'Repuesto original',
            selectionType: 'ALTERNATIVE',
            alternativeGroup: 'repuesto',
            isSelected: true,
          },
        ],
      });
      mockFindByBudgetOptionId.mockResolvedValue(null);
      mockFindActiveVersionByType.mockResolvedValue(null);
      mockCreate.mockResolvedValue(mockContract);

      // Act
      await service.generateContract('option-ref', CLIENT_USER_ID, 'user-ref');

      // Assert
      const { contentSnapshot } = (
        mockCreate.mock.calls[0] as unknown[]
      )[0] as {
        contentSnapshot: { lineItems: { description: string }[] };
      };
      expect(contentSnapshot.lineItems.map((li) => li.description)).toEqual([
        'Mano de obra',
        'Repuesto original',
      ]);
    });

    it('H-06: un presupuesto adicional (sin propuesta) no genera contrato', async () => {
      // Arrange
      mockFindByReferenceIdWithFullContext.mockResolvedValue({
        ...mockOption,
        serviceRequest: null,
      });

      // Act & Assert
      await expect(
        service.generateContract('option-ref', CLIENT_USER_ID, 'user-ref'),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe crear el contrato cuando el cliente dueño del servicio genera desde la opción seleccionada', async () => {
      // Arrange
      mockFindByReferenceIdWithFullContext.mockResolvedValue(mockOption);
      mockFindByBudgetOptionId.mockResolvedValue(null);
      mockFindActiveVersionByType.mockResolvedValue(null);
      mockCreate.mockResolvedValue(mockContract);

      // Act
      const result = await service.generateContract(
        'option-ref',
        CLIENT_USER_ID,
        'user-ref',
      );

      // Assert
      expect(mockCreate).toHaveBeenCalled();
      expect(result.referenceId).toBe('contract-ref');
      // I-05 (#12, IMPRESCINDIBLE): el profesional se entera de que el contrato existe.
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.CONTRACT_CREATED }),
        PROFESSIONAL_USER_ID,
      );
    });

    it('debe rechazar la generación si quien la pide no es el cliente dueño del servicio', async () => {
      // Arrange
      mockFindByReferenceIdWithFullContext.mockResolvedValue(mockOption);

      // Act & Assert
      await expect(
        service.generateContract('option-ref', 999, 'user-ref'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe rechazar la generación si la opción todavía no fue seleccionada', async () => {
      // Arrange
      mockFindByReferenceIdWithFullContext.mockResolvedValue({
        ...mockOption,
        isSelected: false,
      });

      // Act & Assert
      await expect(
        service.generateContract('option-ref', CLIENT_USER_ID, 'user-ref'),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe devolver el contrato existente sin crear uno nuevo si ya se generó antes (idempotente)', async () => {
      // Arrange
      mockFindByReferenceIdWithFullContext.mockResolvedValue(mockOption);
      mockFindByBudgetOptionId.mockResolvedValue(mockContract);

      // Act
      const result = await service.generateContract(
        'option-ref',
        CLIENT_USER_ID,
        'user-ref',
      );

      // Assert
      expect(mockCreate).not.toHaveBeenCalled();
      expect(result.referenceId).toBe('contract-ref');
      // Ya existía — ese profesional ya fue notificado la primera vez, no de nuevo acá.
      expect(mockNotificationsCreate).not.toHaveBeenCalled();
    });

    it('debe lanzar NotFoundException si la opción de presupuesto no existe', async () => {
      // Arrange
      mockFindByReferenceIdWithFullContext.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.generateContract('option-ref', CLIENT_USER_ID, 'user-ref'),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe devolver el contrato creado por la request concurrente que ganó la carrera (P2002)', async () => {
      // Arrange — dos requests generan el mismo contrato a la vez: el pre-chequeo de ambas no ve
      // nada (findByBudgetOptionId null), la segunda en llegar a `create` choca con el unique
      // constraint y debe recuperar el contrato que ya creó la primera, no fallar.
      mockFindByReferenceIdWithFullContext.mockResolvedValue(mockOption);
      mockFindByBudgetOptionId
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockContract);
      mockFindActiveVersionByType.mockResolvedValue(null);
      const uniqueConstraintError = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        { code: 'P2002', clientVersion: '6.0.0' },
      );
      mockCreate.mockRejectedValue(uniqueConstraintError);

      // Act
      const result = await service.generateContract(
        'option-ref',
        CLIENT_USER_ID,
        'user-ref',
      );

      // Assert
      expect(mockFindByBudgetOptionId).toHaveBeenCalledTimes(2);
      expect(result.referenceId).toBe('contract-ref');
    });

    it('debe relanzar el error si el P2002 no corresponde a una carrera resuelta (no aparece el contrato)', async () => {
      // Arrange
      mockFindByReferenceIdWithFullContext.mockResolvedValue(mockOption);
      mockFindByBudgetOptionId
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      mockFindActiveVersionByType.mockResolvedValue(null);
      const uniqueConstraintError = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        { code: 'P2002', clientVersion: '6.0.0' },
      );
      mockCreate.mockRejectedValue(uniqueConstraintError);

      // Act & Assert
      await expect(
        service.generateContract('option-ref', CLIENT_USER_ID, 'user-ref'),
      ).rejects.toThrow(uniqueConstraintError);
    });

    it('debe relanzar cualquier otro error de create que no sea P2002', async () => {
      // Arrange
      mockFindByReferenceIdWithFullContext.mockResolvedValue(mockOption);
      mockFindByBudgetOptionId.mockResolvedValue(null);
      mockFindActiveVersionByType.mockResolvedValue(null);
      const otherError = new Error('DB caída');
      mockCreate.mockRejectedValue(otherError);

      // Act & Assert
      await expect(
        service.generateContract('option-ref', CLIENT_USER_ID, 'user-ref'),
      ).rejects.toThrow(otherError);
    });
  });

  describe('getContract', () => {
    it('debe informar viewerRole PROFESSIONAL cuando lo pide el profesional del contrato', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(mockContract);

      // Act
      const result = await service.getContract(
        'contract-ref',
        PROFESSIONAL_USER_ID,
      );

      // Assert
      expect(result.viewerRole).toBe('PROFESSIONAL');
    });

    it('debe informar viewerRole CLIENT cuando lo pide el cliente del contrato', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(mockContract);

      // Act
      const result = await service.getContract('contract-ref', CLIENT_USER_ID);

      // Assert
      expect(result.viewerRole).toBe('CLIENT');
    });

    it('debe lanzar NotFoundException si el contrato no existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.getContract('contract-ref', CLIENT_USER_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe rechazar con 403 a quien no es cliente ni profesional del contrato', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(mockContract);

      // Act & Assert
      await expect(service.getContract('contract-ref', 999)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('signContract', () => {
    it('debe permitir al cliente firmar primero y dejar el contrato pendiente de la firma del profesional', async () => {
      // Arrange
      mockFindByReferenceId
        .mockResolvedValueOnce(mockContract)
        .mockResolvedValueOnce({
          ...mockContract,
          status: ContractStatus.PENDING_PROFESSIONAL_SIGNATURE,
        })
        .mockResolvedValueOnce({
          ...mockContract,
          status: ContractStatus.PENDING_PROFESSIONAL_SIGNATURE,
        });
      mockSignAsClientTransaction.mockResolvedValue(1);

      // Act
      const result = await service.signContract(
        'contract-ref',
        CLIENT_USER_ID,
        {
          fullName: 'Juan Pérez',
          accepted: true,
        },
      );

      // Assert
      expect(mockSignAsClientTransaction).toHaveBeenCalled();
      expect(result.status).toBe(ContractStatus.PENDING_PROFESSIONAL_SIGNATURE);
      // I-05 (#13, IMPRESCINDIBLE): "te toca firmar" — avisa al profesional, no al cliente.
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.CONTRACT_AWAITING_SIGNATURE,
        }),
        PROFESSIONAL_USER_ID,
      );
    });

    it('debe generar el PDF recién cuando firma el profesional y el contrato queda SIGNED', async () => {
      // Arrange
      const pendingProfessionalContract = {
        ...mockContract,
        status: ContractStatus.PENDING_PROFESSIONAL_SIGNATURE,
      };
      const signedContract = { ...mockContract, status: ContractStatus.SIGNED };
      mockFindByReferenceId
        .mockResolvedValueOnce(pendingProfessionalContract)
        .mockResolvedValueOnce(signedContract)
        .mockResolvedValueOnce(signedContract);
      mockSignAsProfessionalTransaction.mockResolvedValue(1);
      mockGenerate.mockResolvedValue(Buffer.from('pdf'));
      mockUploadFilesQueue.mockResolvedValue([{}]);

      // Act
      const result = await service.signContract(
        'contract-ref',
        PROFESSIONAL_USER_ID,
        { fullName: 'Ana Gómez', accepted: true },
      );

      // Assert
      expect(mockGenerate).toHaveBeenCalled();
      expect(mockUploadFilesQueue).toHaveBeenCalled();
      expect(mockSetPdfKey).toHaveBeenCalled();
      expect(result.status).toBe(ContractStatus.SIGNED);
      // I-05 (#14, IMPRESCINDIBLE): ambas firmas + PDF listo — avisa a las dos partes.
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.CONTRACT_SIGNED }),
        CLIENT_USER_ID,
      );
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.CONTRACT_SIGNED }),
        PROFESSIONAL_USER_ID,
      );
    });

    it('debe rechazar con 409 una firma fuera de turno o duplicada', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(mockContract);
      mockSignAsClientTransaction.mockResolvedValue(0);

      // Act & Assert
      await expect(
        service.signContract('contract-ref', CLIENT_USER_ID, {
          fullName: 'Juan Pérez',
          accepted: true,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('debe rechazar la firma si el checkbox de aceptación no viene en true', async () => {
      // Act & Assert
      await expect(
        service.signContract('contract-ref', CLIENT_USER_ID, {
          fullName: 'Juan Pérez',
          accepted: false,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe rechazar la firma de quien no es cliente ni profesional del contrato', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(mockContract);

      // Act & Assert
      await expect(
        service.signContract('contract-ref', 999, {
          fullName: 'Alguien más',
          accepted: true,
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('listMine', () => {
    it('debe mapear el título del servicio desde el contentSnapshot congelado', async () => {
      // Arrange
      mockFindByUserId.mockResolvedValue([
        { ...mockContract, service: { referenceId: 'svc-ref-1' } },
      ]);

      // Act
      const result = await service.listMine(CLIENT_USER_ID);

      // Assert
      expect(result.data[0].serviceTitle).toBe('Pintura de living');
      // DEF-BE-056: el resumen trae el referenceId del servicio
      expect(result.data[0].serviceReferenceId).toBe('svc-ref-1');
    });
  });

  describe('getPdfUrl', () => {
    const baseUser = {
      id: CLIENT_USER_ID,
      referenceId: 'ref',
      email: 'a@a.com',
      firstName: 'A',
      lastName: 'B',
      accessLevelId: 1,
      userStatus: 'ACTIVE' as const,
      profileStatus: 'COMPLETE' as const,
      permissions: [],
      roles: [],
    };

    it('debe rechazar con 403 si el contrato todavía no está firmado por ambos', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(mockContract);

      // Act & Assert
      await expect(service.getPdfUrl('contract-ref', baseUser)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('debe devolver la URL presignada cuando el contrato está SIGNED', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        ...mockContract,
        status: ContractStatus.SIGNED,
        pdfKey: 'contracts/abc.pdf',
      });
      mockGetPresignedUrlQueue.mockResolvedValue('https://s3/presigned');

      // Act
      const result = await service.getPdfUrl('contract-ref', baseUser);

      // Assert
      expect(result.url).toBe('https://s3/presigned');
    });

    it('debe lanzar NotFoundException si el contrato no existe', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getPdfUrl('contract-ref', baseUser)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('debe permitir a staff con permiso de auditoría descargar el PDF sin ser parte del contrato', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        ...mockContract,
        status: ContractStatus.SIGNED,
        pdfKey: 'contracts/abc.pdf',
      });
      mockGetPresignedUrlQueue.mockResolvedValue('https://s3/presigned');
      const staffUser = {
        ...baseUser,
        id: 999,
        permissions: [PERMISSIONS.CONTRACTS.AUDIT_VIEW],
      };

      // Act
      const result = await service.getPdfUrl('contract-ref', staffUser);

      // Assert
      expect(result.url).toBe('https://s3/presigned');
    });

    it('debe rechazar con 403 a quien no es parte del contrato ni tiene permiso de auditoría', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        ...mockContract,
        status: ContractStatus.SIGNED,
        pdfKey: 'contracts/abc.pdf',
      });
      const strangerUser = { ...baseUser, id: 999, permissions: [] };

      // Act & Assert
      await expect(
        service.getPdfUrl('contract-ref', strangerUser),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('listAudit', () => {
    it('debe mapear los contratos de auditoría con sus referenceId anidados', async () => {
      // Arrange
      const auditRow = {
        referenceId: 'contract-ref',
        status: ContractStatus.SIGNED,
        service: { referenceId: 'service-ref' },
        client: { referenceId: 'client-ref' },
        professional: { referenceId: 'professional-ref' },
        createdAt: new Date('2026-09-01'),
        clientSignedAt: new Date('2026-09-02'),
        professionalSignedAt: new Date('2026-09-03'),
      };
      mockFindAuditPaginated.mockResolvedValue({
        data: [auditRow],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });

      // Act
      const result = await service.listAudit({ page: 1, limit: 20 });

      // Assert
      expect(result.data[0]).toMatchObject({
        referenceId: 'contract-ref',
        serviceReferenceId: 'service-ref',
        clientReferenceId: 'client-ref',
        professionalReferenceId: 'professional-ref',
        pdfAvailable: true,
      });
      expect(result.pagination.total).toBe(1);
    });
  });
});
