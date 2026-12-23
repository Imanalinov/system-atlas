// Описывает тело запроса обновления пресета блока (поля заменяются целиком, если переданы).
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Trim } from '../../../../common/validation/trim.decorator';
import { BlockPresetFieldDto } from './block-preset-field.dto';

export class UpdateBlockPresetDto {
  @ApiPropertyOptional({ example: 'Payment gateway', minLength: 1, maxLength: 80 })
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Сегмент/категория пресета; null — убрать из сегмента.',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string | null;

  @ApiPropertyOptional({
    example: 'Server',
    minLength: 1,
    maxLength: 64,
    description: 'Имя иконки из курируемого frontend-реестра.',
  })
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  icon?: string;

  @ApiPropertyOptional({ example: 'indigo', maxLength: 32 })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  accent?: string;

  @ApiPropertyOptional({
    type: [BlockPresetFieldDto],
    description: 'Если передано — полностью заменяет набор полей пресета.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => BlockPresetFieldDto)
  fields?: BlockPresetFieldDto[];
}
