// Описывает тело запроса создания проекта.
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Trim } from '../../../common/validation/trim.decorator';
import { ProjectType } from '../../../../generated/prisma/enums';

export class CreateProjectDto {
  @ApiPropertyOptional({
    example: 'Platform Map',
    minLength: 1,
    maxLength: 120,
    description: 'Если не передано, проект получает имя по умолчанию вида "Unnamed N".',
  })
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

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
