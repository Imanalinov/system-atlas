// Описывает тело запроса создания диаграммы.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  DIAGRAM_TEMPLATE_KEYS,
  DiagramTemplateKey,
} from '../templates/diagram-templates';

export class CreateDiagramDto {
  @ApiProperty({ example: 'Auth Flow', minLength: 1, maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({
    example: 'Email verification and refresh token flow.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({
    enum: DIAGRAM_TEMPLATE_KEYS,
    description: 'System template used to initialize nodes, edges and layout.',
  })
  @IsOptional()
  @IsString()
  @IsIn(DIAGRAM_TEMPLATE_KEYS)
  templateKey?: DiagramTemplateKey;
}
