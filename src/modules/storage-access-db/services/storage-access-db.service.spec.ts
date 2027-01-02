import { StorageAccessDbService } from './storage-access-db.service';

describe('StorageAccessDbService', () => {
  describe('findNonAttachableImageKeys', () => {
    const disputesCount = jest.fn().mockResolvedValue(0);
    const service = new StorageAccessDbService({
      extended: { paymentDisputes: { count: disputesCount } },
    } as never);
    const findOwner = jest.spyOn(service, 'findOwnerByKey');

    afterEach(() => {
      findOwner.mockReset();
      disputesCount.mockReset().mockResolvedValue(0);
    });

    it('acepta una subida nueva de /uploads/image que ningún registro referencia', async () => {
      // Arrange
      findOwner.mockResolvedValue(null);

      // Act
      const rejected = await service.findNonAttachableImageKeys([
        '0123456789abcdef.jpg',
        'fedcba9876543210',
      ]);

      // Assert
      expect(rejected).toEqual([]);
    });

    it('rechaza keys con carpetas o con otra forma sin consultar la base', async () => {
      // Act
      const rejected = await service.findNonAttachableImageKeys([
        'onboarding/merchants/ref/1/doc.jpg',
        'contracts/ref.pdf',
        '../0123456789abcdef.jpg',
      ]);

      // Assert
      expect(rejected).toHaveLength(3);
      expect(findOwner).not.toHaveBeenCalled();
    });

    it('rechaza una key que ya referencia otro registro, salvo que ya estuviera adjunta al mismo', async () => {
      // Arrange
      findOwner.mockResolvedValue({
        kind: 'service-image',
        clientUserId: 1,
        professionalUserId: null,
        status: 'PENDING',
      } as never);

      // Act
      const rejected = await service.findNonAttachableImageKeys(
        ['0123456789abcdef.jpg', 'aaaaaaaaaaaaaaaa.png'],
        ['aaaaaaaaaaaaaaaa.png'],
      );

      // Assert
      expect(rejected).toEqual(['0123456789abcdef.jpg']);
    });

    it('rechaza una key que ya figura como evidencia de una disputa (H-10)', async () => {
      // Arrange
      findOwner.mockResolvedValue(null);
      disputesCount.mockImplementation(
        ({ where }: { where: { evidenceKeys: { has: string } } }) =>
          Promise.resolve(
            where.evidenceKeys.has === 'bbbbbbbbbbbbbbbb.jpg' ? 1 : 0,
          ),
      );

      // Act
      const rejected = await service.findNonAttachableImageKeys([
        'bbbbbbbbbbbbbbbb.jpg',
        'cccccccccccccccc.jpg',
      ]);

      // Assert
      expect(rejected).toEqual(['bbbbbbbbbbbbbbbb.jpg']);
    });
  });
});
