// Описывает Swagger-схему ответа block preset category API.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BlockPresetCategoryResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'null для системных категорий.',
  })
  workspaceId?: string | null;

  @ApiProperty({ example: 'payments' })
  key: string;

  @ApiProperty({ example: 'Payments' })
  name: string;

  @ApiProperty({ example: 0 })
  order: number;

  @ApiProperty({ default: false })
  isSystem: boolean;
}
