// Описывает Swagger-схемы ответов workspace invitation API.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WorkspaceRole } from '../../../../generated/prisma/enums';

export class WorkspaceInvitationResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  workspaceId: string;

  @ApiProperty({ example: 'teammate@example.com' })
  email: string;

  @ApiProperty({ enum: WorkspaceRole, example: WorkspaceRole.MEMBER })
  role: WorkspaceRole;

  @ApiProperty({ format: 'date-time' })
  expiresAt: Date;

  @ApiPropertyOptional({ type: Date, format: 'date-time', nullable: true })
  acceptedAt?: Date | null;

  @ApiProperty({ format: 'uuid' })
  invitedById: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;
}

export class CreatedWorkspaceInvitationResponseDto extends WorkspaceInvitationResponseDto {
  @ApiProperty({
    example: 'temporary-plaintext-token-for-mvp-frontend-development',
    description:
      'Temporary MVP field. Remove from JSON responses before production.',
  })
  inviteToken: string;
}

export class WorkspaceInvitationAcceptedResponseDto {
  @ApiProperty({
    enum: ['workspace_invitation_accepted'],
    example: 'workspace_invitation_accepted',
  })
  status: 'workspace_invitation_accepted';

  @ApiProperty({ format: 'uuid' })
  workspaceId: string;

  @ApiProperty({ enum: WorkspaceRole, example: WorkspaceRole.MEMBER })
  role: WorkspaceRole;
}
