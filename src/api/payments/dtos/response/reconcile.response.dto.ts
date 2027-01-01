import { ApiProperty } from '@nestjs/swagger';

export class ReconcileResponseDTO {
  @ApiProperty() checked!: number;
  @ApiProperty() completed!: number;
  @ApiProperty() failed!: number;
  @ApiProperty() unchanged!: number;
  @ApiProperty() errors!: number;
}
