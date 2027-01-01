/**
 * Suite: AuthSessionsApiService (listar y cerrar sesiones propias)
 * Casos: CP-BE-SES-030..033 (ver test/qa/casos/CP-SES.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: UserSessionsDbService mockeado
 * Trazabilidad: AUTH-1
 */
import { ConflictException, NotFoundException } from '@nestjs/common';

import { UserSessionsDbService } from '@modules/user-sessions-db/services/user-sessions-db.service';

import { AuthSessionsApiService } from './auth-sessions-api.service';

const mockFindActive = jest.fn();
const mockRevokeOne = jest.fn();
const mockRevokeOthers = jest.fn();

const row = (overrides: Record<string, unknown> = {}) => ({
  referenceId: 'ref-1',
  familyId: 'fam-1',
  userAgent: 'agent',
  ipAddress: '10.0.0.1',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  lastUsedAt: new Date('2026-01-02T00:00:00Z'),
  expiresAt: new Date('2026-02-01T00:00:00Z'),
  ...overrides,
});

describe('AuthSessionsApiService', () => {
  const service = new AuthSessionsApiService({
    findActiveByUserId: mockFindActive,
    revokeByReferenceId: mockRevokeOne,
    revokeOthers: mockRevokeOthers,
  } as unknown as UserSessionsDbService);

  afterEach(() => jest.clearAllMocks());

  describe('list', () => {
    it('expone solo los campos públicos y marca la sesión actual', async () => {
      mockFindActive.mockResolvedValue([
        row(),
        row({
          referenceId: 'ref-2',
          familyId: 'fam-2',
          userAgent: null,
          ipAddress: null,
        }),
      ]);

      const result = await service.list(7, 'fam-2');

      expect(mockFindActive).toHaveBeenCalledWith(7);
      expect(result).toEqual([
        {
          id: 'ref-1',
          userAgent: 'agent',
          ip: '10.0.0.1',
          createdAt: row().createdAt,
          lastUsedAt: row().lastUsedAt,
          expiresAt: row().expiresAt,
          current: false,
        },
        expect.objectContaining({
          id: 'ref-2',
          userAgent: null,
          ip: null,
          current: true,
        }),
      ]);
    });

    it('sin sid en el access token ninguna sesión es la actual', async () => {
      mockFindActive.mockResolvedValue([row()]);

      const [session] = await service.list(7, undefined);

      expect(session.current).toBe(false);
    });
  });

  describe('revoke', () => {
    it('revoca la sesión propia con motivo USER_REVOKED', async () => {
      mockRevokeOne.mockResolvedValue(1);

      await expect(service.revoke(7, 'ref-1')).resolves.toBeUndefined();

      expect(mockRevokeOne).toHaveBeenCalledWith(7, 'ref-1', 'USER_REVOKED');
    });

    it('responde 404 si no existe, es ajena o ya no está activa', async () => {
      mockRevokeOne.mockResolvedValue(0);

      await expect(service.revoke(7, 'ref-x')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('revokeOthers', () => {
    it('revoca las demás y devuelve la cantidad', async () => {
      mockRevokeOthers.mockResolvedValue(3);

      await expect(service.revokeOthers(7, 'fam-1')).resolves.toEqual({
        revoked: 3,
      });

      expect(mockRevokeOthers).toHaveBeenCalledWith(7, 'fam-1', 'USER_REVOKED');
    });

    it('responde 409 CURRENT_SESSION_UNKNOWN si el token no trae sid', async () => {
      const error: unknown = await service
        .revokeOthers(7, undefined)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        errorCode: 'CURRENT_SESSION_UNKNOWN',
      });
      expect(mockRevokeOthers).not.toHaveBeenCalled();
    });
  });
});
