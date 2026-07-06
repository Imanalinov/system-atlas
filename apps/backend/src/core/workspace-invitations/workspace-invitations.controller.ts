// Отвечает за HTTP-запросы приглашений в workspace.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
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
import { AcceptWorkspaceInvitationDto } from './dto/accept-workspace-invitation.dto';
import { CreateWorkspaceInvitationDto } from './dto/create-workspace-invitation.dto';
import {
  CreatedWorkspaceInvitationResponseDto,
  WorkspaceInvitationAcceptedResponseDto,
  WorkspaceInvitationResponseDto,
} from './dto/workspace-invitation-response.dto';
import { WorkspaceInvitationsService } from './workspace-invitations.service';

type AuthenticatedRequest = Request & {
  user: RequestUser;
};

@Controller()
@UseGuards(JwtAuthGuard)
@ApiTags('workspace invitations')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiForbiddenResponse({ description: 'Insufficient workspace role' })
@ApiNotFoundResponse({
  description: 'Workspace/user not found or inaccessible',
})
@ApiBadRequestResponse({ description: 'Invalid invitation request or token' })
export class WorkspaceInvitationsController {
  constructor(
    private readonly workspaceInvitationsService: WorkspaceInvitationsService,
  ) {}

  @Post('workspaces/:workspaceId/invitations')
  @ApiOperation({ summary: 'Create workspace invitation' })
  @ApiCreatedResponse({ type: CreatedWorkspaceInvitationResponseDto })
  create(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Body() createInvitationDto: CreateWorkspaceInvitationDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.workspaceInvitationsService.create(
      workspaceId,
      createInvitationDto,
      request.user.id,
    );
  }

  @Get('workspaces/:workspaceId/invitations')
  @ApiOperation({ summary: 'List pending workspace invitations' })
  @ApiOkResponse({ type: [WorkspaceInvitationResponseDto] })
  findPendingForWorkspace(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.workspaceInvitationsService.findPendingForWorkspace(
      workspaceId,
      request.user.id,
    );
  }

  @Delete('workspaces/:workspaceId/invitations/:invitationId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Revoke pending workspace invitation' })
  @ApiNoContentResponse({ description: 'Invitation revoked' })
  revoke(
    @UuidV7Param('workspaceId') workspaceId: string,
    @UuidV7Param('invitationId') invitationId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.workspaceInvitationsService.revoke(
      workspaceId,
      invitationId,
      request.user.id,
    );
  }

  @Post('workspace-invitations/accept')
  @ApiOperation({ summary: 'Accept workspace invitation' })
  @ApiOkResponse({ type: WorkspaceInvitationAcceptedResponseDto })
  accept(
    @Body() acceptInvitationDto: AcceptWorkspaceInvitationDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.workspaceInvitationsService.accept(
      acceptInvitationDto,
      request.user.id,
    );
  }
}
