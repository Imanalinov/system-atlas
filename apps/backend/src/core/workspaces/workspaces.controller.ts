// Отвечает за HTTP-запросы workspace.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RequestUser } from '../../auth/types/request-user.type';
import { UuidV7Param } from '../../common/http/uuid-v7-param.decorator';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { UpdateWorkspaceMemberRoleDto } from './dto/update-workspace-member-role.dto';
import { WorkspaceMemberResponseDto } from './dto/workspace-member-response.dto';
import { WorkspaceResponseDto } from './dto/workspace-response.dto';
import { WorkspacesService } from './workspaces.service';

type AuthenticatedRequest = Request & {
  user: RequestUser;
};

@Controller('workspaces')
@UseGuards(JwtAuthGuard)
@ApiTags('workspaces')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiForbiddenResponse({ description: 'Insufficient workspace role' })
@ApiNotFoundResponse({ description: 'Workspace not found or inaccessible' })
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @Post()
  @ApiOperation({ summary: 'Create workspace for current user' })
  @ApiCreatedResponse({ type: WorkspaceResponseDto })
  create(
    @Body() createWorkspaceDto: CreateWorkspaceDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.workspacesService.create(createWorkspaceDto, request.user.id);
  }

  @Get()
  @ApiOperation({ summary: 'List workspaces where current user is a member' })
  @ApiOkResponse({ type: [WorkspaceResponseDto] })
  findMany(@Req() request: AuthenticatedRequest) {
    return this.workspacesService.findManyForUser(request.user.id);
  }

  @Get(':workspaceId')
  @ApiOperation({
    summary: 'Get workspace by id when current user is a member',
  })
  @ApiOkResponse({ type: WorkspaceResponseDto })
  findById(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.workspacesService.findByIdForUser(workspaceId, request.user.id);
  }

  @Patch(':workspaceId')
  @ApiOperation({ summary: 'Rename workspace (OWNER or ADMIN)' })
  @ApiOkResponse({ type: WorkspaceResponseDto })
  rename(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Body() updateWorkspaceDto: UpdateWorkspaceDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.workspacesService.rename(
      workspaceId,
      updateWorkspaceDto,
      request.user.id,
    );
  }

  @Delete(':workspaceId')
  @HttpCode(204)
  @ApiOperation({
    summary:
      'Delete workspace with all projects (OWNER only, not the last workspace)',
  })
  @ApiNoContentResponse({ description: 'Workspace deleted' })
  remove(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.workspacesService.remove(workspaceId, request.user.id);
  }

  @Get(':workspaceId/members')
  @ApiOperation({ summary: 'List workspace members with roles' })
  @ApiOkResponse({ type: [WorkspaceMemberResponseDto] })
  findMembers(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.workspacesService.findMembers(workspaceId, request.user.id);
  }

  @Patch(':workspaceId/members/:userId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Update workspace member role' })
  @ApiNoContentResponse({ description: 'Member role updated' })
  updateMemberRole(
    @UuidV7Param('workspaceId') workspaceId: string,
    @UuidV7Param('userId') userId: string,
    @Body() updateRoleDto: UpdateWorkspaceMemberRoleDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.workspacesService.updateMemberRole(
      workspaceId,
      request.user.id,
      userId,
      updateRoleDto.role,
    );
  }

  @Delete(':workspaceId/members/:userId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove workspace member' })
  @ApiNoContentResponse({ description: 'Member removed' })
  removeMember(
    @UuidV7Param('workspaceId') workspaceId: string,
    @UuidV7Param('userId') userId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.workspacesService.removeMember(
      workspaceId,
      request.user.id,
      userId,
    );
  }
}
