// Подмодуль diagrams: Описывает тело запроса полной замены контента диаграммы (nodes, edges, layout).
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsISO8601,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Trim } from '../../../../common/validation/trim.decorator';
import {
  DIAGRAM_PREVIEW_MAX_DATA_URL_LENGTH,
  IsDiagramPreviewImage,
} from './diagram-preview-image.validator';
import {
  DIAGRAM_MAX_EDGES,
  DIAGRAM_MAX_NODES,
} from '../diagram-limits.constants';

export class UpdateDiagramNodeDto {
  // Стабильный client-generated UUID: сохраняется в БД как есть и не меняется между save.
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all')
  id: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Ссылка на пресет блока (BlockPreset). null/отсутствует — блок без пресета.',
  })
  @IsOptional()
  @IsUUID()
  presetId?: string;

  @ApiProperty({ example: 'service' })
  @IsString()
  type: string;

  @ApiProperty({ example: 'Customer' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ example: 'Initiates the payment.', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ example: 120 })
  @IsNumber()
  positionX: number;

  @ApiProperty({ example: 80 })
  @IsNumber()
  positionY: number;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateDiagramEdgeDto {
  // Стабильный client-generated UUID: сохраняется в БД как есть и не меняется между save.
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all')
  id: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('all')
  sourceNodeId: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('all')
  targetNodeId: string;

  @ApiPropertyOptional({ example: 'Next', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  label?: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    description:
      'Произвольные данные связи: labelPosition (0..1), стороны привязки sourceHandle/targetHandle (top|right|bottom|left), маркеры концов markerStart/markerEnd (none|arrow|arrowclosed), точки перегиба waypoints (массив { x, y }), необязательный шаг flow (flowOrder, flowTitle, flowDescription, flowQuestion, flowBranches).',
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateDiagramLayoutDto {
  @ApiProperty({ example: 0 })
  @IsNumber()
  viewportX: number;

  @ApiProperty({ example: 0 })
  @IsNumber()
  viewportY: number;

  @ApiProperty({ example: 1 })
  @IsNumber()
  zoom: number;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateDiagramDto {
  @ApiPropertyOptional({ example: 'Auth Flow', minLength: 1, maxLength: 120 })
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  // Optimistic lock: updatedAt диаграммы, которую клиент загружал; при несовпадении — 409.
  @ApiProperty({
    format: 'date-time',
    description:
      'updatedAt диаграммы на момент её загрузки клиентом; при несовпадении сервер отвечает 409.',
  })
  @IsISO8601()
  expectedUpdatedAt: string;

  @ApiProperty({
    type: [UpdateDiagramNodeDto],
    maxItems: DIAGRAM_MAX_NODES,
  })
  @IsArray()
  @ArrayMaxSize(DIAGRAM_MAX_NODES)
  @ValidateNested({ each: true })
  @Type(() => UpdateDiagramNodeDto)
  nodes: UpdateDiagramNodeDto[];

  @ApiProperty({
    type: [UpdateDiagramEdgeDto],
    maxItems: DIAGRAM_MAX_EDGES,
  })
  @IsArray()
  @ArrayMaxSize(DIAGRAM_MAX_EDGES)
  @ValidateNested({ each: true })
  @Type(() => UpdateDiagramEdgeDto)
  edges: UpdateDiagramEdgeDto[];

  @ApiPropertyOptional({
    description:
      'Снапшот-тамбнейл диаграммы: PNG data URL до 512 KiB и не более 400x300 пикселей.',
    maxLength: DIAGRAM_PREVIEW_MAX_DATA_URL_LENGTH,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(DIAGRAM_PREVIEW_MAX_DATA_URL_LENGTH)
  @IsDiagramPreviewImage()
  previewImage?: string;

  @ApiPropertyOptional({ type: UpdateDiagramLayoutDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateDiagramLayoutDto)
  layout?: UpdateDiagramLayoutDto;
}
