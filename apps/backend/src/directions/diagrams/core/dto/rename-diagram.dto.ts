// Подмодуль diagrams: Описывает тело запроса переименования диаграммы (без замены контента).
import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../../../common/validation/trim.decorator';

export class RenameDiagramDto {
  @ApiProperty({ example: 'Payments flow', minLength: 1, maxLength: 120 })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;
}
