// Описывает минимальные API-ответы архитектурного probe направления system-map.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SystemMapProjectResponseDto {
  @ApiProperty({ format: 'uuid' })
  projectId: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;

  @ApiProperty({ enum: ['ARCHITECTURE_PROBE'] })
  status: 'ARCHITECTURE_PROBE';
}

export class SystemMapProjectCardSummaryResponseDto {
  @ApiProperty({ format: 'uuid' })
  projectId: string;

  @ApiProperty({ minimum: 0, example: 0 })
  itemCount: number;
}
