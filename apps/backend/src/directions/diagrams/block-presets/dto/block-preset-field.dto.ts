// Описывает определение кастомного поля пресета блока во входящем запросе.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { BlockFieldType } from '../../../../../generated/prisma/enums';

export class BlockPresetFieldDto {
  @ApiProperty({ example: 'Owner team', minLength: 1, maxLength: 80 })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  label: string;

  @ApiPropertyOptional({
    enum: BlockFieldType,
    default: BlockFieldType.TEXT,
  })
  @IsOptional()
  @IsEnum(BlockFieldType)
  type?: BlockFieldType;

  @ApiPropertyOptional({
    example: 'Users',
    maxLength: 64,
    description: 'Имя иконки из курируемого frontend-реестра.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  icon?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Варианты значения для типа SELECT.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  options?: string[];

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;
}
