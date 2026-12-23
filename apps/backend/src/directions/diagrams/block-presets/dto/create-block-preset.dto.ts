// Описывает тело запроса создания пресета блока в workspace.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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

export class CreateBlockPresetDto {
  @ApiProperty({ example: 'Payment gateway', minLength: 1, maxLength: 80 })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Сегмент/категория пресета (BlockPresetCategory). null — без сегмента.',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiProperty({
    example: 'Server',
    minLength: 1,
    maxLength: 64,
    description: 'Имя иконки из курируемого frontend-реестра.',
  })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  icon: string;

  @ApiPropertyOptional({
    example: 'indigo',
    maxLength: 32,
    description: 'Цветовой токен акцента блока.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  accent?: string;

  @ApiPropertyOptional({ type: [BlockPresetFieldDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => BlockPresetFieldDto)
  fields?: BlockPresetFieldDto[];
}
