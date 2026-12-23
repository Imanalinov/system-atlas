// Подмодуль diagrams: Описывает Swagger-схемы ответов diagram API.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DiagramResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  projectId: string;

  @ApiProperty({ example: 'Auth Flow' })
  name: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Email verification and refresh token flow.',
    nullable: true,
  })
  description?: string | null;

  @ApiProperty({ enum: ['DRAFT', 'PUBLISHED'] })
  publicationStatus: 'DRAFT' | 'PUBLISHED';

  @ApiProperty({ type: String, nullable: true })
  publicId: string | null;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  publishedAt: Date | null;

  @ApiProperty({
    type: String,
    description:
      'Снапшот-тамбнейл диаграммы (data URL PNG) для preview карточки проекта.',
    nullable: true,
  })
  previewImage: string | null;

  @ApiProperty({ default: true })
  publicShowTitle: boolean;

  @ApiProperty({ default: true })
  publicAllowPanZoom: boolean;

  @ApiProperty({ default: 0 })
  viewCount: number;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  lastViewedAt: Date | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;
}

export class DiagramNodeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  diagramId: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  presetId?: string | null;

  @ApiProperty({ example: 'service' })
  type: string;

  @ApiProperty({ example: 'Auth Service' })
  title: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Handles login and refresh.',
    nullable: true,
  })
  description?: string | null;

  @ApiProperty({ example: 120 })
  positionX: number;

  @ApiProperty({ example: 80 })
  positionY: number;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  metadata?: Record<string, unknown> | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;
}

export class DiagramEdgeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  diagramId: string;

  @ApiProperty({ format: 'uuid' })
  sourceNodeId: string;

  @ApiProperty({ format: 'uuid' })
  targetNodeId: string;

  @ApiPropertyOptional({ type: String, example: 'calls', nullable: true })
  label?: string | null;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    description:
      'Произвольные данные связи: labelPosition (0..1), стороны привязки sourceHandle/targetHandle (top|right|bottom|left), маркеры концов markerStart/markerEnd (none|arrow|arrowclosed), точки перегиба waypoints (массив { x, y }), необязательный шаг flow (flowOrder, flowTitle, flowDescription, flowQuestion, flowBranches).',
  })
  metadata?: Record<string, unknown> | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;
}

export class DiagramCanvasLayoutResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  diagramId: string;

  @ApiProperty({ example: 0 })
  viewportX: number;

  @ApiProperty({ example: 0 })
  viewportY: number;

  @ApiProperty({ example: 1 })
  zoom: number;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  metadata?: Record<string, unknown> | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;
}

export class DiagramDetailResponseDto extends DiagramResponseDto {
  @ApiPropertyOptional({ type: DiagramCanvasLayoutResponseDto, nullable: true })
  layout?: DiagramCanvasLayoutResponseDto | null;

  @ApiProperty({ type: [DiagramNodeResponseDto] })
  nodes: DiagramNodeResponseDto[];

  @ApiProperty({ type: [DiagramEdgeResponseDto] })
  edges: DiagramEdgeResponseDto[];
}

export class DiagramPublicationResponseDto {
  @ApiProperty({ enum: ['DRAFT', 'PUBLISHED'] })
  publicationStatus: 'DRAFT' | 'PUBLISHED';

  @ApiProperty({ type: String, nullable: true })
  publicId: string | null;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  publishedAt: Date | null;

  @ApiProperty()
  showTitle: boolean;

  @ApiProperty()
  allowPanZoom: boolean;

  @ApiProperty()
  viewCount: number;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  lastViewedAt: Date | null;
}

export class PublishedDiagramResponseDto extends DiagramPublicationResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  projectId: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  projectName: string;
}

export class PublicDiagramNodeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  presetId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  presetIcon?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  presetAccent?: string | null;

  @ApiProperty()
  type: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;

  @ApiProperty()
  positionX: number;

  @ApiProperty()
  positionY: number;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  metadata?: Record<string, unknown> | null;
}

export class PublicDiagramEdgeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  sourceNodeId: string;

  @ApiProperty({ format: 'uuid' })
  targetNodeId: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  label?: string | null;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  metadata?: Record<string, unknown> | null;
}

export class PublicDiagramResponseDto {
  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;

  @ApiProperty()
  showTitle: boolean;

  @ApiProperty()
  allowPanZoom: boolean;

  @ApiProperty({ type: [PublicDiagramNodeResponseDto] })
  nodes: PublicDiagramNodeResponseDto[];

  @ApiProperty({ type: [PublicDiagramEdgeResponseDto] })
  edges: PublicDiagramEdgeResponseDto[];
}
