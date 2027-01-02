import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  AdditionalBudgetStatus,
  BudgetLineItemSelectionType,
  BudgetLineItemType,
  RequestStatus,
  ServiceStatus,
} from '@prisma/client';
import { BudgetsService } from './budgets.service';
import { BudgetsDbService } from '@modules/budgets-db/services/budgets-db.service';
import { ServicesDbService } from '@modules/services-db/services/services-db.service';
import { MaterialCatalogDbService } from '@modules/material-catalog-db/services/material-catalog-db.service';
import { NotificationsService } from '@api/notifications/services/notifications.service';
import { NotificationType } from '@modules/notifications-db/enums/notification-type.enum';

const mockFindByRequestId = jest.fn();
const mockFindByReferenceId = jest.fn();
const mockReplaceOptionsTransaction = jest.fn();
const mockSelectOptionTransaction = jest.fn();
const mockFindServiceByReferenceId = jest.fn();
const mockFindServiceRequestByReferenceId = jest.fn();
const mockFindProfessionalByUserId = jest.fn();
const mockFindProfessionalById = jest.fn();
const mockFindManyByReferenceIds = jest.fn();
const mockNotificationsCreate = jest.fn();
const mockCreateAdditional = jest.fn();
const mockFindAdditionalByService = jest.fn();
const mockAnswerAdditionalTransaction = jest.fn();

const SERVICE_REF = 'svc-1';
const REQUEST_REF = 'req-1';
const SERVICE_PK = 100;
const REQUEST_PK = 10;

const mockService = {
  id: SERVICE_PK,
  referenceId: SERVICE_REF,
  userId: 1,
  category: { maxBudgetOptionsPerRequest: 3 },
};

const mockRequest = {
  id: REQUEST_PK,
  referenceId: REQUEST_REF,
  professionalId: 5,
  status: RequestStatus.PENDING,
};

const mockProfessional = { id: 5, userId: 10 };

describe('BudgetsService', () => {
  let service: BudgetsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BudgetsService,
        {
          provide: BudgetsDbService,
          useValue: {
            findByRequestId: mockFindByRequestId,
            findByReferenceId: mockFindByReferenceId,
            replaceOptionsTransaction: mockReplaceOptionsTransaction,
            selectOptionTransaction: mockSelectOptionTransaction,
            createAdditional: mockCreateAdditional,
            findAdditionalByService: mockFindAdditionalByService,
            answerAdditionalTransaction: mockAnswerAdditionalTransaction,
          },
        },
        {
          provide: ServicesDbService,
          useValue: {
            findServiceByReferenceId: mockFindServiceByReferenceId,
            findServiceRequestByReferenceId:
              mockFindServiceRequestByReferenceId,
            findProfessionalByUserId: mockFindProfessionalByUserId,
            findProfessionalById: mockFindProfessionalById,
          },
        },
        {
          provide: MaterialCatalogDbService,
          useValue: { findManyByReferenceIds: mockFindManyByReferenceIds },
        },
        {
          provide: NotificationsService,
          useValue: { create: mockNotificationsCreate },
        },
      ],
    }).compile();

    service = module.get<BudgetsService>(BudgetsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('replaceOptions', () => {
    beforeEach(() => {
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindServiceRequestByReferenceId.mockResolvedValue(mockRequest);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
    });

    it('debe recalcular subtotal/totalPrice server-side sin confiar en lo que manda el cliente', async () => {
      // Arrange
      mockFindManyByReferenceIds.mockResolvedValue([
        { id: 3, referenceId: 'catalog-1' },
      ]);
      mockReplaceOptionsTransaction.mockResolvedValue([]);
      const dto = {
        options: [
          {
            label: 'Estándar',
            lineItems: [
              {
                itemType: BudgetLineItemType.MATERIAL,
                catalogItemReferenceId: 'catalog-1',
                description: 'Cerámica',
                quantity: 10,
                unitPrice: 5000,
              },
            ],
          },
        ],
      };

      // Act
      await service.replaceOptions(
        SERVICE_REF,
        REQUEST_REF,
        dto,
        10,
        'prof-ref-1',
      );

      // Assert
      expect(mockReplaceOptionsTransaction).toHaveBeenCalledWith(
        REQUEST_PK,
        'prof-ref-1',
        [
          expect.objectContaining({
            label: 'Estándar',
            totalPrice: 50000,
            lineItems: [
              expect.objectContaining({ catalogItemId: 3, subtotal: 50000 }),
            ],
          }),
        ],
      );
      // I-05 (#9, IMPRESCINDIBLE): el cliente se entera de que ya puede revisar opciones.
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.BUDGET_OPTIONS_READY,
        }),
        mockService.userId,
      );
    });

    it('debe lanzar ForbiddenException cuando quien llama no es el autor de la propuesta', async () => {
      // Arrange
      mockFindProfessionalByUserId.mockResolvedValue({ id: 999, userId: 20 });

      // Act & Assert
      await expect(
        service.replaceOptions(
          SERVICE_REF,
          REQUEST_REF,
          { options: [] },
          20,
          'prof-ref-1',
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockReplaceOptionsTransaction).not.toHaveBeenCalled();
    });

    it('debe lanzar ForbiddenException cuando quien llama no tiene perfil profesional', async () => {
      // Arrange
      mockFindProfessionalByUserId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.replaceOptions(
          SERVICE_REF,
          REQUEST_REF,
          { options: [] },
          20,
          'prof-ref-1',
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockReplaceOptionsTransaction).not.toHaveBeenCalled();
    });

    it('debe lanzar NotFoundException cuando el servicio no existe', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.replaceOptions(
          SERVICE_REF,
          REQUEST_REF,
          { options: [] },
          10,
          'prof-ref-1',
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockFindServiceRequestByReferenceId).not.toHaveBeenCalled();
    });

    it('debe lanzar NotFoundException cuando la solicitud no existe para ese servicio', async () => {
      // Arrange
      mockFindServiceRequestByReferenceId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.replaceOptions(
          SERVICE_REF,
          REQUEST_REF,
          { options: [] },
          10,
          'prof-ref-1',
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockReplaceOptionsTransaction).not.toHaveBeenCalled();
    });

    it('debe lanzar BadRequestException cuando la solicitud ya no está pendiente', async () => {
      // Arrange
      mockFindServiceRequestByReferenceId.mockResolvedValue({
        ...mockRequest,
        status: RequestStatus.ACCEPTED,
      });

      // Act & Assert
      await expect(
        service.replaceOptions(
          SERVICE_REF,
          REQUEST_REF,
          { options: [] },
          10,
          'prof-ref-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe lanzar BadRequestException cuando se excede el máximo de opciones de la categoría', async () => {
      // Arrange
      const dto = {
        options: Array.from({ length: 4 }, (_, i) => ({
          label: `Opción ${i}`,
          lineItems: [
            {
              itemType: BudgetLineItemType.LABOR,
              description: 'Mano de obra',
              quantity: 1,
              unitPrice: 1000,
            },
          ],
        })),
      };

      // Act & Assert
      await expect(
        service.replaceOptions(SERVICE_REF, REQUEST_REF, dto, 10, 'prof-ref-1'),
      ).rejects.toThrow(BadRequestException);
      expect(mockReplaceOptionsTransaction).not.toHaveBeenCalled();
    });

    it('debe lanzar BadRequestException cuando un catalogItemReferenceId no existe', async () => {
      // Arrange
      mockFindManyByReferenceIds.mockResolvedValue([]);
      const dto = {
        options: [
          {
            label: 'Estándar',
            lineItems: [
              {
                itemType: BudgetLineItemType.MATERIAL,
                catalogItemReferenceId: 'catalog-inexistente',
                description: 'Cerámica',
                quantity: 10,
                unitPrice: 5000,
              },
            ],
          },
        ],
      };

      // Act & Assert
      await expect(
        service.replaceOptions(SERVICE_REF, REQUEST_REF, dto, 10, 'prof-ref-1'),
      ).rejects.toThrow(BadRequestException);
      expect(mockReplaceOptionsTransaction).not.toHaveBeenCalled();
    });
  });

  describe('listOptions', () => {
    it('debe permitir al cliente dueño del servicio ver las opciones', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindServiceRequestByReferenceId.mockResolvedValue(mockRequest);
      mockFindProfessionalByUserId.mockResolvedValue(null);
      mockFindByRequestId.mockResolvedValue([]);

      // Act
      const result = await service.listOptions(SERVICE_REF, REQUEST_REF, 1);

      // Assert
      expect(result).toEqual({ data: [] });
    });

    it('debe lanzar ForbiddenException cuando quien pide no es ni el dueño ni el autor', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindServiceRequestByReferenceId.mockResolvedValue(mockRequest);
      mockFindProfessionalByUserId.mockResolvedValue({ id: 999, userId: 30 });

      // Act & Assert
      await expect(
        service.listOptions(SERVICE_REF, REQUEST_REF, 30),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('selectOption', () => {
    beforeEach(() => {
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindServiceRequestByReferenceId.mockResolvedValue(mockRequest);
    });

    it('debe lanzar ForbiddenException cuando quien selecciona no es el dueño del servicio', async () => {
      // Act & Assert
      await expect(
        service.selectOption(SERVICE_REF, REQUEST_REF, 'option-1', 999),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe lanzar NotFoundException cuando la opción no pertenece a la solicitud', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        id: 1,
        serviceRequestId: 999,
      });

      // Act & Assert
      await expect(
        service.selectOption(SERVICE_REF, REQUEST_REF, 'option-1', 1),
      ).rejects.toThrow(NotFoundException);
    });

    it('DEF-BE-032: debe lanzar ConflictException sin transaccionar cuando la oferta ya no está PENDING', async () => {
      // Arrange
      mockFindServiceRequestByReferenceId.mockResolvedValue({
        ...mockRequest,
        status: RequestStatus.REJECTED,
      });
      mockFindByReferenceId.mockResolvedValue({
        id: 1,
        serviceRequestId: REQUEST_PK,
        lineItems: [],
      });

      // Act & Assert
      await expect(
        service.selectOption(SERVICE_REF, REQUEST_REF, 'option-1', 1),
      ).rejects.toThrow(ConflictException);
      expect(mockSelectOptionTransaction).not.toHaveBeenCalled();
    });

    it('debe lanzar ConflictException cuando el servicio ya no está disponible', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        id: 1,
        serviceRequestId: REQUEST_PK,
        lineItems: [],
      });
      mockSelectOptionTransaction.mockResolvedValue(0);

      // Act & Assert
      await expect(
        service.selectOption(SERVICE_REF, REQUEST_REF, 'option-1', 1),
      ).rejects.toThrow(ConflictException);
    });

    it('debe retornar la opción seleccionada cuando la transacción tiene éxito', async () => {
      // Arrange
      mockFindByReferenceId.mockResolvedValue({
        id: 1,
        serviceRequestId: REQUEST_PK,
        lineItems: [],
      });
      mockSelectOptionTransaction.mockResolvedValue(1);
      mockFindProfessionalById.mockResolvedValue(mockProfessional);
      mockFindByRequestId.mockResolvedValue([
        { referenceId: 'option-1', isSelected: true, lineItems: [] },
      ]);

      // Act
      const result = await service.selectOption(
        SERVICE_REF,
        REQUEST_REF,
        'option-1',
        1,
      );

      // Assert
      expect(result).toEqual(
        expect.objectContaining({ referenceId: 'option-1', isSelected: true }),
      );
      expect(mockSelectOptionTransaction).toHaveBeenCalledWith(
        1,
        REQUEST_PK,
        SERVICE_PK,
        mockRequest.professionalId,
        { selectedItemReferenceIds: [], totalPrice: 0 },
      );
      // I-05 (#10, IMPRESCINDIBLE): el profesional autor de la opción se entera de la asignación.
      expect(mockFindProfessionalById).toHaveBeenCalledWith(
        mockRequest.professionalId,
      );
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.BUDGET_OPTION_SELECTED,
        }),
        mockProfessional.userId,
      );
    });
  });

  // ─── H-06: selección de ítems ─────────────────────────────────────────────────────────────────
  const item = (
    referenceId: string,
    selectionType: BudgetLineItemSelectionType,
    subtotal: number,
    alternativeGroup: string | null = null,
  ) => ({ referenceId, selectionType, alternativeGroup, subtotal });

  // Trabajo base obligatorio, repuesto en 3 alternativas, trabajo extra opcional.
  const optionWithVariants = {
    id: 1,
    serviceRequestId: REQUEST_PK,
    lineItems: [
      item('base', BudgetLineItemSelectionType.REQUIRED, 100000),
      item('eco', BudgetLineItemSelectionType.ALTERNATIVE, 20000, 'repuesto'),
      item('orig', BudgetLineItemSelectionType.ALTERNATIVE, 50000, 'repuesto'),
      item('prem', BudgetLineItemSelectionType.ALTERNATIVE, 80000, 'repuesto'),
      item('extra', BudgetLineItemSelectionType.OPTIONAL, 30000),
    ],
  };

  describe('selectOption con variantes (H-06)', () => {
    beforeEach(() => {
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindServiceRequestByReferenceId.mockResolvedValue(mockRequest);
      mockFindByReferenceId.mockResolvedValue(optionWithVariants);
    });

    it('debe calcular el total con el obligatorio aunque el cliente lo omita, la alternativa y el opcional elegidos', async () => {
      // Arrange
      mockSelectOptionTransaction.mockResolvedValue(1);
      mockFindByRequestId.mockResolvedValue([
        { referenceId: 'option-1', lineItems: [] },
      ]);

      // Act
      await service.selectOption(SERVICE_REF, REQUEST_REF, 'option-1', 1, {
        selectedItemReferenceIds: ['orig', 'extra'],
      });

      // Assert
      const selection = (
        mockSelectOptionTransaction.mock.calls[0] as unknown[]
      )[4] as {
        selectedItemReferenceIds: string[];
        totalPrice: number;
      };
      expect(selection.totalPrice).toBe(180000);
      expect(new Set(selection.selectedItemReferenceIds)).toEqual(
        new Set(['base', 'orig', 'extra']),
      );
    });

    it('debe rechazar con 400 si falta elegir la alternativa de un grupo', async () => {
      // Act & Assert
      await expect(
        service.selectOption(SERVICE_REF, REQUEST_REF, 'option-1', 1, {
          selectedItemReferenceIds: ['extra'],
        }),
      ).rejects.toMatchObject({
        response: { errorCode: 'BUDGET_SELECTION_MISSING_ALTERNATIVE' },
      });
      expect(mockSelectOptionTransaction).not.toHaveBeenCalled();
    });

    it('debe rechazar con 400 si se eligen dos alternativas del mismo grupo', async () => {
      // Act & Assert
      await expect(
        service.selectOption(SERVICE_REF, REQUEST_REF, 'option-1', 1, {
          selectedItemReferenceIds: ['eco', 'prem'],
        }),
      ).rejects.toMatchObject({
        response: { errorCode: 'BUDGET_SELECTION_MULTIPLE_ALTERNATIVES' },
      });
    });

    it('debe rechazar con 400 un ítem que no pertenece a la opción', async () => {
      // Act & Assert
      await expect(
        service.selectOption(SERVICE_REF, REQUEST_REF, 'option-1', 1, {
          selectedItemReferenceIds: ['eco', 'ajeno'],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('replaceOptions con variantes (H-06)', () => {
    beforeEach(() => {
      mockFindServiceByReferenceId.mockResolvedValue(mockService);
      mockFindServiceRequestByReferenceId.mockResolvedValue(mockRequest);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockReplaceOptionsTransaction.mockResolvedValue([]);
    });

    const labor = {
      itemType: BudgetLineItemType.LABOR,
      description: 'x',
      quantity: 1,
    };

    it('debe tomar por defecto obligatorios + primera alternativa, sin opcionales', async () => {
      // Arrange
      const dto = {
        options: [
          {
            label: 'Con variantes',
            lineItems: [
              { ...labor, unitPrice: 100 },
              {
                ...labor,
                unitPrice: 20,
                selectionType: BudgetLineItemSelectionType.ALTERNATIVE,
                alternativeGroup: ' repuesto ',
              },
              {
                ...labor,
                unitPrice: 50,
                selectionType: BudgetLineItemSelectionType.ALTERNATIVE,
                alternativeGroup: 'repuesto',
              },
              {
                ...labor,
                unitPrice: 30,
                selectionType: BudgetLineItemSelectionType.OPTIONAL,
                alternativeGroup: 'ignorado',
              },
            ],
          },
        ],
      };

      // Act
      await service.replaceOptions(SERVICE_REF, REQUEST_REF, dto, 10, 'p');

      // Assert
      const [option] = (
        mockReplaceOptionsTransaction.mock.calls[0] as unknown[]
      )[2] as {
        totalPrice: number;
        lineItems: { isSelected: boolean; alternativeGroup: string | null }[];
      }[];
      expect(option.totalPrice).toBe(120);
      expect(option.lineItems.map((li) => li.isSelected)).toEqual([
        true,
        true,
        false,
        false,
      ]);
      expect(option.lineItems.map((li) => li.alternativeGroup)).toEqual([
        null,
        'repuesto',
        'repuesto',
        null,
      ]);
    });

    it('debe rechazar un grupo de alternativas con un solo ítem', async () => {
      // Arrange
      const dto = {
        options: [
          {
            label: 'Mal armado',
            lineItems: [
              {
                ...labor,
                unitPrice: 20,
                selectionType: BudgetLineItemSelectionType.ALTERNATIVE,
                alternativeGroup: 'repuesto',
              },
            ],
          },
        ],
      };

      // Act & Assert
      await expect(
        service.replaceOptions(SERVICE_REF, REQUEST_REF, dto, 10, 'p'),
      ).rejects.toMatchObject({
        response: { errorCode: 'BUDGET_ALTERNATIVE_GROUP_TOO_SMALL' },
      });
    });

    it('debe rechazar una opción con solo ítems opcionales', async () => {
      // Arrange
      const dto = {
        options: [
          {
            label: 'Solo opcionales',
            lineItems: [
              {
                ...labor,
                unitPrice: 20,
                selectionType: BudgetLineItemSelectionType.OPTIONAL,
              },
            ],
          },
        ],
      };

      // Act & Assert
      await expect(
        service.replaceOptions(SERVICE_REF, REQUEST_REF, dto, 10, 'p'),
      ).rejects.toMatchObject({
        response: { errorCode: 'BUDGET_ONLY_OPTIONAL_ITEMS' },
      });
    });
  });

  // ─── H-06: presupuestos adicionales ───────────────────────────────────────────────────────────
  describe('presupuestos adicionales (H-06)', () => {
    const acceptedService = {
      ...mockService,
      status: ServiceStatus.ACCEPTED,
      professionalId: mockProfessional.id,
    };
    const additionalDto = {
      label: 'Trabajo encontrado',
      lineItems: [
        {
          itemType: BudgetLineItemType.LABOR,
          description: 'Cambio de caño',
          quantity: 2,
          unitPrice: 15000,
        },
      ],
    };
    const pendingAdditional = {
      ...optionWithVariants,
      id: 7,
      serviceRequestId: null,
      serviceId: SERVICE_PK,
      additionalStatus: AdditionalBudgetStatus.PENDING,
    };

    it('el profesional asignado crea el adicional con total calculado por el servidor y avisa al cliente', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(acceptedService);
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);
      mockCreateAdditional.mockResolvedValue({
        referenceId: 'add-1',
        lineItems: [],
      });

      // Act
      await service.createAdditionalBudget(SERVICE_REF, additionalDto, 10, 'p');

      // Assert
      expect(mockCreateAdditional).toHaveBeenCalledWith(
        SERVICE_PK,
        'p',
        expect.objectContaining({ totalPrice: 30000 }),
      );
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.BUDGET_ADDITIONAL_SENT,
        }),
        mockService.userId,
      );
    });

    it('un profesional no asignado no puede enviar un adicional', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(acceptedService);
      mockFindProfessionalByUserId.mockResolvedValue({ id: 99, userId: 50 });

      // Act & Assert
      await expect(
        service.createAdditionalBudget(SERVICE_REF, additionalDto, 50, 'p'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCreateAdditional).not.toHaveBeenCalled();
    });

    it('no se envía un adicional con el servicio completado', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue({
        ...acceptedService,
        status: ServiceStatus.COMPLETED,
      });
      mockFindProfessionalByUserId.mockResolvedValue(mockProfessional);

      // Act & Assert
      await expect(
        service.createAdditionalBudget(SERVICE_REF, additionalDto, 10, 'p'),
      ).rejects.toMatchObject({
        response: { errorCode: 'ADDITIONAL_BUDGET_NOT_ALLOWED' },
      });
    });

    it('el cliente acepta parcialmente: total solo con lo elegido', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(acceptedService);
      mockFindByReferenceId.mockResolvedValue(pendingAdditional);
      mockAnswerAdditionalTransaction.mockResolvedValue(1);
      mockFindProfessionalById.mockResolvedValue(mockProfessional);

      // Act
      await service.acceptAdditionalBudget(
        SERVICE_REF,
        'add-1',
        { selectedItemReferenceIds: ['eco'] },
        mockService.userId,
        'c',
      );

      // Assert
      expect(mockAnswerAdditionalTransaction).toHaveBeenCalledWith(
        7,
        'ACCEPTED',
        'c',
        expect.objectContaining({ totalPrice: 120000 }),
      );
      expect(mockNotificationsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.BUDGET_ADDITIONAL_ANSWERED,
        }),
        mockProfessional.userId,
      );
    });

    it('otro cliente no puede aceptar el adicional (IDOR)', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(acceptedService);
      mockFindByReferenceId.mockResolvedValue(pendingAdditional);

      // Act & Assert
      await expect(
        service.acceptAdditionalBudget(
          SERVICE_REF,
          'add-1',
          { selectedItemReferenceIds: ['eco'] },
          999,
          'x',
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockAnswerAdditionalTransaction).not.toHaveBeenCalled();
    });

    it('un adicional de otro servicio da 404', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(acceptedService);
      mockFindByReferenceId.mockResolvedValue({
        ...pendingAdditional,
        serviceId: 555,
      });

      // Act & Assert
      await expect(
        service.rejectAdditionalBudget(
          SERVICE_REF,
          'add-1',
          mockService.userId,
          'c',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('un adicional ya respondido no se vuelve a responder', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(acceptedService);
      mockFindByReferenceId.mockResolvedValue({
        ...pendingAdditional,
        additionalStatus: AdditionalBudgetStatus.REJECTED,
      });

      // Act & Assert
      await expect(
        service.acceptAdditionalBudget(
          SERVICE_REF,
          'add-1',
          { selectedItemReferenceIds: ['eco'] },
          mockService.userId,
          'c',
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('el rechazo no aplica selección', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(acceptedService);
      mockFindByReferenceId.mockResolvedValue(pendingAdditional);
      mockAnswerAdditionalTransaction.mockResolvedValue(1);

      // Act
      await service.rejectAdditionalBudget(
        SERVICE_REF,
        'add-1',
        mockService.userId,
        'c',
      );

      // Assert
      expect(mockAnswerAdditionalTransaction).toHaveBeenCalledWith(
        7,
        'REJECTED',
        'c',
      );
    });

    it('listar adicionales: un tercero recibe 403', async () => {
      // Arrange
      mockFindServiceByReferenceId.mockResolvedValue(acceptedService);
      mockFindProfessionalByUserId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.listAdditionalBudgets(SERVICE_REF, 999),
      ).rejects.toThrow(ForbiddenException);
      expect(mockFindAdditionalByService).not.toHaveBeenCalled();
    });
  });
});
