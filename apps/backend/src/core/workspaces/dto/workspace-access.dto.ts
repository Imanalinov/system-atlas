// Валидирует workspace groups, default access и project access overrides.

import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../../common/validation/trim.decorator';
import {
  ProjectAccessMode,
  WorkspaceDefaultProjectAccess,
} from '../../../../generated/prisma/enums';

export class UpdateWorkspaceDefaultAccessDto {
  @ApiProperty({ enum: WorkspaceDefaultProjectAccess })
  @IsEnum(WorkspaceDefaultProjectAccess)
  defaultProjectAccess: WorkspaceDefaultProjectAccess;
}

export class CreateWorkspaceGroupDto {
  @ApiProperty({ example: 'Backend team' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name: string;
}

export class UpdateWorkspaceGroupDto {
  @ApiProperty({ example: 'Platform team' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name: string;
}

export class UpdateProjectAccessModeDto {
  @ApiProperty({ enum: ProjectAccessMode })
  @IsEnum(ProjectAccessMode)
  accessMode: ProjectAccessMode;
}

export class WorkspaceGroupResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: [String], format: 'uuid' })
  memberIds: string[];
}

export class ProjectAccessOverviewItemDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: ProjectAccessMode })
  accessMode: ProjectAccessMode;

  @ApiProperty({ type: [String], format: 'uuid' })
  directMemberIds: string[];

  @ApiProperty({ type: [String], format: 'uuid' })
  groupIds: string[];
}

export class WorkspaceAccessOverviewDto {
  @ApiProperty({ enum: WorkspaceDefaultProjectAccess })
  defaultProjectAccess: WorkspaceDefaultProjectAccess;

  @ApiProperty({ type: [WorkspaceGroupResponseDto] })
  groups: WorkspaceGroupResponseDto[];

  @ApiProperty({ type: [ProjectAccessOverviewItemDto] })
  projects: ProjectAccessOverviewItemDto[];
}
