// Описывает Swagger-схему ответа участника workspace.
import { ApiProperty } from '@nestjs/swagger';
import { WorkspaceRole } from '../../../../generated/prisma/enums';

export class WorkspaceMemberResponseDto {
  @ApiProperty({ format: 'uuid', description: 'Id пользователя.' })
  userId: string;

  @ApiProperty({ example: 'member@example.com' })
  email: string;

  @ApiProperty({ example: 'Jane Doe' })
  name: string;

  @ApiProperty({ enum: WorkspaceRole, example: WorkspaceRole.MEMBER })
  role: WorkspaceRole;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;
}
