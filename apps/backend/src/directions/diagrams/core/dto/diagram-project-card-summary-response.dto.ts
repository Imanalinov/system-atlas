// Описывает batch-ответ diagrams для direction-neutral карточек проектов.

import { ApiProperty } from '@nestjs/swagger';

export class DiagramProjectCardSummaryResponseDto {
  @ApiProperty({ format: 'uuid' })
  projectId: string;

  @ApiProperty({
    type: String,
    description: 'Preview первой диаграммы проекта.',
    nullable: true,
  })
  previewImage: string | null;

  @ApiProperty({ minimum: 0 })
  itemCount: number;
}
