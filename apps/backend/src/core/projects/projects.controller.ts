// Отвечает за HTTP-запросы проектов.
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
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectResponseDto } from './dto/project-response.dto';
import { ProjectsService } from './projects.service';

type AuthenticatedRequest = Request & {
  user: RequestUser;
};

@Controller()
@UseGuards(JwtAuthGuard)
@ApiTags('projects')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiForbiddenResponse({ description: 'Insufficient workspace role' })
@ApiNotFoundResponse({
  description: 'Project/workspace not found or inaccessible',
})
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post('workspaces/:workspaceId/projects')
  @ApiOperation({ summary: 'Create project inside a workspace' })
  @ApiCreatedResponse({ type: ProjectResponseDto })
  create(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Body() createProjectDto: CreateProjectDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.projectsService.create(
      workspaceId,
      createProjectDto,
      request.user.id,
    );
  }

  @Get('workspaces/:workspaceId/projects')
  @ApiOperation({ summary: 'List projects inside a workspace' })
  @ApiOkResponse({ type: [ProjectResponseDto] })
  findManyForWorkspace(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.projectsService.findManyForWorkspace(
      workspaceId,
      request.user.id,
    );
  }

  @Get('projects/:projectId')
  @ApiOperation({ summary: 'Get project by id' })
  @ApiOkResponse({ type: ProjectResponseDto })
  findById(
    @UuidV7Param('projectId') projectId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.projectsService.findByIdForUser(projectId, request.user.id);
  }

  @Patch('projects/:projectId')
  @ApiOperation({ summary: 'Update project name/description' })
  @ApiOkResponse({ type: ProjectResponseDto })
  update(
    @UuidV7Param('projectId') projectId: string,
    @Body() updateProjectDto: UpdateProjectDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.projectsService.update(
      projectId,
      updateProjectDto,
      request.user.id,
    );
  }

  @Delete('projects/:projectId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete project' })
  @ApiNoContentResponse({ description: 'Project deleted' })
  remove(
    @UuidV7Param('projectId') projectId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.projectsService.remove(projectId, request.user.id);
  }
}
