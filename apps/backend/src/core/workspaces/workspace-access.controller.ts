// Предоставляет защищённые endpoints workspace groups и project access settings.

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RequestUser } from '../../auth/types/request-user.type';
import { UuidV7Param } from '../../common/http/uuid-v7-param.decorator';
import {
  CreateWorkspaceGroupDto,
  UpdateProjectAccessModeDto,
  UpdateWorkspaceDefaultAccessDto,
  UpdateWorkspaceGroupDto,
  WorkspaceAccessOverviewDto,
  WorkspaceGroupResponseDto,
} from './dto/workspace-access.dto';
import { WorkspaceAccessService } from './workspace-access.service';

type AuthenticatedRequest = Request & { user: RequestUser };

@Controller()
@UseGuards(JwtAuthGuard)
@ApiTags('workspace access')
@ApiBearerAuth('access-token')
export class WorkspaceAccessController {
  constructor(private readonly service: WorkspaceAccessService) {}

  @Get('workspaces/:workspaceId/access-overview')
  @ApiOkResponse({ type: WorkspaceAccessOverviewDto })
  findOverview(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.findOverview(workspaceId, request.user.id);
  }

  @Patch('workspaces/:workspaceId/project-access-default')
  @ApiOperation({ summary: 'Update inherited project access for workspace' })
  updateDefault(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Body() body: UpdateWorkspaceDefaultAccessDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.updateDefault(
      workspaceId,
      request.user.id,
      body.defaultProjectAccess,
    );
  }

  @Post('workspaces/:workspaceId/groups')
  @ApiCreatedResponse({ type: WorkspaceGroupResponseDto })
  createGroup(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Body() body: CreateWorkspaceGroupDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.createGroup(workspaceId, request.user.id, body.name);
  }

  @Patch('workspaces/:workspaceId/groups/:groupId')
  updateGroup(
    @UuidV7Param('workspaceId') workspaceId: string,
    @UuidV7Param('groupId') groupId: string,
    @Body() body: UpdateWorkspaceGroupDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.updateGroup(
      workspaceId,
      groupId,
      request.user.id,
      body.name,
    );
  }

  @Delete('workspaces/:workspaceId/groups/:groupId')
  @HttpCode(204)
  @ApiNoContentResponse()
  deleteGroup(
    @UuidV7Param('workspaceId') workspaceId: string,
    @UuidV7Param('groupId') groupId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.deleteGroup(workspaceId, groupId, request.user.id);
  }

  @Put('workspaces/:workspaceId/groups/:groupId/members/:userId')
  @HttpCode(204)
  addGroupMember(
    @UuidV7Param('workspaceId') workspaceId: string,
    @UuidV7Param('groupId') groupId: string,
    @UuidV7Param('userId') userId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.addGroupMember(
      workspaceId,
      groupId,
      userId,
      request.user.id,
    );
  }

  @Delete('workspaces/:workspaceId/groups/:groupId/members/:userId')
  @HttpCode(204)
  removeGroupMember(
    @UuidV7Param('workspaceId') workspaceId: string,
    @UuidV7Param('groupId') groupId: string,
    @UuidV7Param('userId') userId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.removeGroupMember(
      workspaceId,
      groupId,
      userId,
      request.user.id,
    );
  }

  @Patch('projects/:projectId/access')
  updateProjectMode(
    @UuidV7Param('projectId') projectId: string,
    @Body() body: UpdateProjectAccessModeDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.updateProjectMode(
      projectId,
      request.user.id,
      body.accessMode,
    );
  }

  @Put('projects/:projectId/access/members/:userId')
  @HttpCode(204)
  addProjectMember(
    @UuidV7Param('projectId') projectId: string,
    @UuidV7Param('userId') userId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.addProjectMember(
      projectId,
      userId,
      request.user.id,
    );
  }

  @Delete('projects/:projectId/access/members/:userId')
  @HttpCode(204)
  removeProjectMember(
    @UuidV7Param('projectId') projectId: string,
    @UuidV7Param('userId') userId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.removeProjectMember(
      projectId,
      userId,
      request.user.id,
    );
  }

  @Put('projects/:projectId/access/groups/:groupId')
  @HttpCode(204)
  addProjectGroup(
    @UuidV7Param('projectId') projectId: string,
    @UuidV7Param('groupId') groupId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.addProjectGroup(
      projectId,
      groupId,
      request.user.id,
    );
  }

  @Delete('projects/:projectId/access/groups/:groupId')
  @HttpCode(204)
  removeProjectGroup(
    @UuidV7Param('projectId') projectId: string,
    @UuidV7Param('groupId') groupId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.removeProjectGroup(
      projectId,
      groupId,
      request.user.id,
    );
  }
}
