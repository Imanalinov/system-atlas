// Описывает тело запроса смены роли участника workspace.
import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { WorkspaceRole } from '../../../../generated/prisma/enums';

// Роль OWNER нельзя назначить через этот flow (передача владения — отдельный сценарий).
const ASSIGNABLE_ROLES = [
  WorkspaceRole.ADMIN,
  WorkspaceRole.MEMBER,
  WorkspaceRole.VIEWER,
] as const;

export class UpdateWorkspaceMemberRoleDto {
  @ApiProperty({ enum: ASSIGNABLE_ROLES, example: WorkspaceRole.MEMBER })
  @IsIn(ASSIGNABLE_ROLES as unknown as string[])
  role: (typeof ASSIGNABLE_ROLES)[number];
}
