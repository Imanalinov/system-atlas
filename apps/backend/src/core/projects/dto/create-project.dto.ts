// Описывает тело запроса создания проекта.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ProjectType } from '../../../../generated/prisma/enums';

export class CreateProjectDto {
  @ApiProperty({ example: 'Platform Map', minLength: 1, maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({
    example: 'Architecture diagrams for the MVP backend.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({
    enum: ProjectType,
    example: ProjectType.DIAGRAM,
    default: ProjectType.DIAGRAM,
  })
  @IsOptional()
  @IsEnum(ProjectType)
  type?: ProjectType;
}
