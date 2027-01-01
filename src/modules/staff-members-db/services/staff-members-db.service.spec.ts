/**
 * Suite: alta just-in-time de staff.
 * Casos: CP-BE-ADM-012..014 (ver test/qa/casos/CP-ADM.md)
 * Tipo: unitaria   Prioridad: P0
 * Precondiciones: Prisma mockeado.
 * Trazabilidad: openspec/decisions.md "Dos emisores".
 */
import { Prisma } from '@prisma/client';
import {
  STAFF_LAST_SEEN_REFRESH_MS,
  StaffMembersDbService,
} from './staff-members-db.service';

const mockStaffMembers = {
  findUnique: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
};
const mockPrisma = { extended: { staffMembers: mockStaffMembers } };

const identity = { guardianSub: 'sub-1', email: 'a@b.test' };
const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });

describe('StaffMembersDbService.resolveOnAccess', () => {
  let service: StaffMembersDbService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new StaffMembersDbService(mockPrisma as never);
  });

  it('da de alta al staff en su primera request', async () => {
    mockStaffMembers.findUnique.mockResolvedValue(null);
    mockStaffMembers.create.mockResolvedValue({ id: 1 });

    const staff = await service.resolveOnAccess(identity);

    expect(staff).toEqual({ id: 1 });
    const data: unknown = expect.objectContaining<Record<string, unknown>>({
      guardianSub: 'sub-1',
      email: 'a@b.test',
    });
    expect(mockStaffMembers.create).toHaveBeenCalledWith({
      data,
    });
  });

  it('completa email y nombre al dar de alta a un staff sin email', async () => {
    mockStaffMembers.findUnique.mockResolvedValue(null);
    mockStaffMembers.create.mockResolvedValue({ id: 1 });
    const loadProfile = jest
      .fn()
      .mockResolvedValue({ email: 'u@b.test', displayName: 'Ana' });

    await service.resolveOnAccess({ guardianSub: 'sub-1' }, loadProfile);

    const data: unknown = expect.objectContaining<Record<string, unknown>>({
      email: 'u@b.test',
      displayName: 'Ana',
    });
    expect(mockStaffMembers.create).toHaveBeenCalledWith({ data });
  });

  it.each<[string, object | null, object]>([
    ['ya existe', { status: 'ACTIVE', lastSeenAt: new Date() }, {}],
    ['trae email en el token', null, { email: 'a@b.test' }],
  ])('no consulta el perfil si el staff %s', async (_caso, row, extra) => {
    mockStaffMembers.findUnique.mockResolvedValue(row);
    mockStaffMembers.create.mockResolvedValue({ id: 1 });
    const loadProfile = jest.fn();

    await service.resolveOnAccess(
      { guardianSub: 'sub-1', ...extra },
      loadProfile,
    );

    expect(loadProfile).not.toHaveBeenCalled();
  });

  it('ante P2002 en el alta relee la fila que ganó la carrera', async () => {
    mockStaffMembers.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 2 });
    mockStaffMembers.create.mockRejectedValue(uniqueViolation());

    const staff = await service.resolveOnAccess(identity);

    expect(staff).toEqual({ id: 2 });
  });

  it('propaga cualquier otro error del alta', async () => {
    mockStaffMembers.findUnique.mockResolvedValue(null);
    mockStaffMembers.create.mockRejectedValue(new Error('sin conexión'));

    await expect(service.resolveOnAccess(identity)).rejects.toThrow(
      'sin conexión',
    );
  });

  it.each<[string, object]>([
    ['visto hace poco', { status: 'ACTIVE', lastSeenAt: new Date() }],
    ['deshabilitado', { status: 'DISABLED', lastSeenAt: null }],
  ])('no escribe si el staff está %s', async (_caso, row) => {
    mockStaffMembers.findUnique.mockResolvedValue(row);

    const staff = await service.resolveOnAccess(identity);

    expect(staff).toBe(row);
    expect(mockStaffMembers.update).not.toHaveBeenCalled();
  });

  const stale = (extra: object) => ({
    id: 3,
    referenceId: 'ref',
    status: 'ACTIVE',
    lastSeenAt: null,
    email: null,
    displayName: null,
    ...extra,
  });
  const updatedData = () => {
    const [[args]] = mockStaffMembers.update.mock.calls as [
      [{ data: Record<string, unknown> }],
    ];
    return args.data;
  };

  it.each<[string, object, object]>([
    [
      'email',
      { displayName: 'Previo' },
      { email: 'u@b.test', displayName: undefined },
    ],
    ['nombre', { email: 'p@b.test' }, { email: undefined, displayName: 'Ana' }],
  ])(
    'completa con userinfo al staff existente sin %s, sin pisar el resto',
    async (_dato, row, expected) => {
      mockStaffMembers.findUnique.mockResolvedValue(stale(row));
      const loadProfile = jest
        .fn()
        .mockResolvedValue({ email: 'u@b.test', displayName: 'Ana' });

      await service.resolveOnAccess({ guardianSub: 'sub-1' }, loadProfile);

      expect(updatedData()).toMatchObject(expected);
    },
  );

  it('no consulta el perfil si el staff ya tiene email y nombre', async () => {
    mockStaffMembers.findUnique.mockResolvedValue(
      stale({ email: 'u@b.test', displayName: 'Ana' }),
    );
    const loadProfile = jest.fn();

    await service.resolveOnAccess({ guardianSub: 'sub-1' }, loadProfile);

    expect(loadProfile).not.toHaveBeenCalled();
  });

  it('actualiza lastSeenAt aunque userinfo no devuelva datos', async () => {
    mockStaffMembers.findUnique.mockResolvedValue(stale({}));

    await service.resolveOnAccess(
      { guardianSub: 'sub-1' },
      jest.fn().mockResolvedValue({}),
    );

    expect(updatedData()).toMatchObject({
      email: undefined,
      displayName: undefined,
      lastChangedBy: 'ref',
    });
  });

  it('refresca lastSeenAt cuando quedó viejo', async () => {
    mockStaffMembers.findUnique.mockResolvedValue({
      id: 3,
      referenceId: 'ref',
      status: 'ACTIVE',
      lastSeenAt: new Date(Date.now() - STAFF_LAST_SEEN_REFRESH_MS - 1000),
    });
    mockStaffMembers.update.mockResolvedValue({ id: 3 });

    await service.resolveOnAccess(identity);

    const data: unknown = expect.objectContaining<Record<string, unknown>>({
      lastChangedBy: 'ref',
    });
    expect(mockStaffMembers.update).toHaveBeenCalledWith({
      where: { id: 3 },
      data,
    });
  });
});
