// Описывает Swagger-схему ответа project API.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ProjectAccessMode,
  ProjectType,
} from '../../../../generated/prisma/enums';

export class ProjectResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  workspaceId: string;

  @ApiProperty({ example: 'Platform Map' })
  name: string;

  @ApiProperty({ enum: ProjectType, example: ProjectType.DIAGRAM })
  type: ProjectType;

  @ApiProperty({
    enum: ProjectAccessMode,
    example: ProjectAccessMode.INHERIT,
  })
  accessMode: ProjectAccessMode;

  @ApiPropertyOptional({
    type: String,
    example: 'Architecture diagrams for the MVP backend.',
    nullable: true,
  })
  description?: string | null;

  @ApiProperty({ format: 'uuid' })
  createdById: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;
}
