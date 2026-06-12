// Описывает тело запроса создания приглашения в workspace.
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum } from 'class-validator';
import { WorkspaceRole } from '../../../../generated/prisma/enums';

export class CreateWorkspaceInvitationDto {
  @ApiProperty({ example: 'teammate@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({
    enum: WorkspaceRole,
    example: WorkspaceRole.MEMBER,
    description: 'OWNER is not allowed for invitations.',
  })
  @IsEnum(WorkspaceRole)
  role: WorkspaceRole;
}
