import { ApiProperty } from '@nestjs/swagger';

/** Sesión abierta del usuario. No expone la familia ni los hashes de token. */
export class SessionResponseDTO {
  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'Identificador público de la sesión.',
  })
  id!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Mozilla/5.0' })
  userAgent!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '203.0.113.10' })
  ip!: string | null;

  @ApiProperty({ description: 'Inicio de la sesión.' })
  createdAt!: Date;

  @ApiProperty({ description: 'Último inicio o renovación.' })
  lastUsedAt!: Date;

  @ApiProperty({ description: 'Vencimiento de la sesión.' })
  expiresAt!: Date;

  @ApiProperty({ description: 'Es la sesión del access token usado.' })
  current!: boolean;
}

export class RevokedSessionsResponseDTO {
  @ApiProperty({ example: 2, description: 'Sesiones cerradas.' })
  revoked!: number;
}
