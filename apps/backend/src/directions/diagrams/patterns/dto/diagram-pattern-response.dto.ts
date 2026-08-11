// Подмодуль diagrams: Описывает read-only API-контракт системных patterns для вставки в editor store.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DiagramPatternNodeResponseDto {
  @ApiProperty()
  key: string;

  @ApiProperty({ format: 'uuid' })
  presetId: string;

  @ApiProperty()
  type: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiProperty()
  positionX: number;

  @ApiProperty()
  positionY: number;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  metadata?: Record<string, unknown>;
}

export class DiagramPatternEdgeResponseDto {
  @ApiProperty()
  key: string;

  @ApiProperty()
  source: string;

  @ApiProperty()
  target: string;

  @ApiPropertyOptional()
  label?: string;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  metadata?: Record<string, unknown>;
}

export class DiagramPatternResponseDto {
  @ApiProperty({ example: 'payment-flow' })
  key: string;

  @ApiProperty({ example: 'Card payment flow' })
  name: string;

  @ApiProperty({ example: 2 })
  version: number;

  @ApiProperty()
  description: string;

  @ApiProperty({ type: [DiagramPatternNodeResponseDto] })
  nodes: DiagramPatternNodeResponseDto[];

  @ApiProperty({ type: [DiagramPatternEdgeResponseDto] })
  edges: DiagramPatternEdgeResponseDto[];
}
