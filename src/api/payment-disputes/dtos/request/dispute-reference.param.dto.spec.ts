import { ValidationPipe } from '@nestjs/common';
import { WithdrawDisputeParamsDTO } from './dispute-reference.param.dto';

describe('WithdrawDisputeParamsDTO', () => {
  const pipe = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  const meta = { type: 'param', metatype: WithdrawDisputeParamsDTO } as const;
  const UUID_A = '11111111-1111-4111-8111-111111111111';
  const UUID_B = '22222222-2222-4222-8222-222222222222';

  it('DEF-BE-046: acepta los dos params de la ruta (id del pago y referenceId de la disputa) con la pipe global', async () => {
    // Act
    const result = (await pipe.transform(
      { id: UUID_A, referenceId: UUID_B },
      meta,
    )) as WithdrawDisputeParamsDTO;

    // Assert
    expect(result.id).toBe(UUID_A);
    expect(result.referenceId).toBe(UUID_B);
  });

  it('rechaza un UUID mal formado en cualquiera de los dos', async () => {
    // Act & Assert
    await expect(
      pipe.transform({ id: 'x', referenceId: UUID_B }, meta),
    ).rejects.toThrow();
    await expect(
      pipe.transform({ id: UUID_A, referenceId: 'x' }, meta),
    ).rejects.toThrow();
  });
});
