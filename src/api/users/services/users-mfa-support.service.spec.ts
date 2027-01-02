/**
 * Suite: restablecimiento de MFA por soporte.
 * Casos: CP-BE-MFA-040..044 (ver test/qa/casos/CP-MFA.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: dependencias simuladas.
 */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UsersMfaSupportService } from './users-mfa-support.service';

const mockFindResetTarget = jest.fn();
const mockSupportReset = jest.fn();
const mockSend = jest.fn();

const target = (over: Record<string, unknown> = {}) => ({
  id: 10,
  email: 'ana@example.test',
  firstName: 'Ana',
  lastName: 'Ruiz',
  status: 'ACTIVE',
  preferredLanguage: { code: 'en' },
  mfa: { id: 1, enabledAt: new Date() },
  permissions: [],
  roles: [],
  ...over,
});

const operator = (permissions: string[] = ['user.mfa:reset'], id = -1) =>
  ({ id, referenceId: 'staff-ref', permissions }) as never;

const staffRole = [
  {
    role: {
      rolePermissions: [{ permission: { name: 'categories.catalog:manage' } }],
    },
  },
];

describe('UsersMfaSupportService', () => {
  const service = new UsersMfaSupportService(
    { findResetTarget: mockFindResetTarget } as never,
    { supportReset: mockSupportReset } as never,
    { send: mockSend } as never,
  );

  beforeEach(() => {
    mockFindResetTarget.mockResolvedValue(target());
    mockSupportReset.mockResolvedValue(2);
    mockSend.mockResolvedValue(undefined);
  });
  afterEach(() => jest.clearAllMocks());

  it('debe dar de baja el MFA con actor y motivo y avisar en el idioma del usuario', async () => {
    await service.reset('u', 'perdió el teléfono', operator());

    expect(mockSupportReset).toHaveBeenCalledWith({
      mfaId: 1,
      userId: 10,
      actor: 'staff-ref',
      reason: 'MFA_SUPPORT_RESET: perdió el teléfono',
    });
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'ana@example.test',
        subject: 'We reset your two-step verification',
      }),
    );
  });

  it('debe completar el restablecimiento aunque el correo falle', async () => {
    mockSend.mockRejectedValue(new Error('smtp'));

    await expect(
      service.reset('u', 'perdió el teléfono', operator()),
    ).resolves.toBeUndefined();
  });

  it.each([
    ['inexistente', null],
    ['eliminada', target({ status: 'DELETED' })],
  ])('debe responder 404 ante una cuenta %s', async (_, row) => {
    mockFindResetTarget.mockResolvedValue(row);

    await expect(
      service.reset('u', 'perdió el teléfono', operator()),
    ).rejects.toThrow(NotFoundException);
    expect(mockSupportReset).not.toHaveBeenCalled();
  });

  it('debe rechazar cuando no hay MFA activo', async () => {
    mockFindResetTarget.mockResolvedValue(
      target({ mfa: { id: 1, enabledAt: null } }),
    );

    await expect(
      service.reset('u', 'perdió el teléfono', operator()),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('no debe permitir restablecer la cuenta propia', async () => {
    await expect(
      service.reset('u', 'perdió el teléfono', operator(['admin:all'], 10)),
    ).rejects.toThrow(ForbiddenException);
  });

  it('debe exigir admin:all para una cuenta de staff', async () => {
    mockFindResetTarget.mockResolvedValue(target({ roles: staffRole }));

    await expect(
      service.reset('u', 'perdió el teléfono', operator()),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.reset('u', 'perdió el teléfono', operator(['admin:all'])),
    ).resolves.toBeUndefined();
  });
});
