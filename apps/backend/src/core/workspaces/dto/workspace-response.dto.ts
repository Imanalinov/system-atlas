// Описывает Swagger-схему ответа workspace API.
import { ApiProperty } from '@nestjs/swagger';
import { WorkspaceRole } from '../../../../generated/prisma/enums';

export class WorkspaceResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Personal Workspace' })
  name: string;

  @ApiProperty({ format: 'uuid' })
  ownerId: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;

  @ApiProperty({
    enum: WorkspaceRole,
    description: 'Роль текущего пользователя в workspace',
  })
  role: WorkspaceRole;
}
