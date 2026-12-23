// Описывает Swagger-схему ответа block preset API.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BlockFieldType } from '../../../../../generated/prisma/enums';

export class BlockPresetFieldResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'owner-team' })
  key: string;

  @ApiProperty({ example: 'Owner team' })
  label: string;

  @ApiPropertyOptional({ type: String, example: 'Users', nullable: true })
  icon?: string | null;

  @ApiProperty({ enum: BlockFieldType, example: BlockFieldType.TEXT })
  type: BlockFieldType;

  @ApiPropertyOptional({
    type: [String],
    nullable: true,
    description: 'Варианты значения для типа SELECT.',
  })
  options?: string[] | null;

  @ApiProperty({ example: 0 })
  order: number;
}

export class BlockPresetResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'null для системных пресетов.',
  })
  workspaceId?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Сегмент/категория пресета (BlockPresetCategory).',
  })
  categoryId?: string | null;

  @ApiProperty({ example: 'payment-gateway' })
  key: string;

  @ApiProperty({ example: 'Payment gateway' })
  name: string;

  @ApiProperty({
    example: 'Server',
    description: 'Имя иконки из курируемого реестра.',
  })
  icon: string;

  @ApiPropertyOptional({ type: String, example: 'indigo', nullable: true })
  accent?: string | null;

  @ApiProperty({
    default: false,
    description: 'Системный пресет доступен только для чтения.',
  })
  isSystem: boolean;

  @ApiProperty({
    default: false,
    description:
      'Помечен ли пресет избранным текущим пользователем (per-user).',
  })
  isFavorite: boolean;

  @ApiProperty({ type: [BlockPresetFieldResponseDto] })
  fields: BlockPresetFieldResponseDto[];
}
