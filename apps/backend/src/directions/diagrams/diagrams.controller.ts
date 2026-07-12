// Отвечает за HTTP-запросы диаграмм.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RequestUser } from '../../auth/types/request-user.type';
import { UuidV7Param } from '../../common/http/uuid-v7-param.decorator';
import { DiagramsService } from './diagrams.service';
import {
  DIAGRAM_MAX_EDGES,
  DIAGRAM_MAX_NODES,
  DIAGRAM_SAVE_RATE_LIMIT,
  DIAGRAM_SAVE_RATE_WINDOW_MS,
} from './diagram-limits.constants';
import { CreateDiagramDto } from './dto/create-diagram.dto';
import { DiagramPatternResponseDto } from './dto/diagram-pattern-response.dto';
import { RenameDiagramDto } from './dto/rename-diagram.dto';
import { UpdateDiagramDto } from './dto/update-diagram.dto';
import {
  DiagramDetailResponseDto,
  DiagramPublicationResponseDto,
  DiagramResponseDto,
} from './dto/diagram-response.dto';

type AuthenticatedRequest = Request & {
  user: RequestUser;
};

@Controller()
@UseGuards(JwtAuthGuard)
@ApiTags('diagrams')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiForbiddenResponse({ description: 'Insufficient workspace role' })
@ApiNotFoundResponse({
  description: 'Diagram/project not found or inaccessible',
})
export class DiagramsController {
  constructor(private readonly diagramsService: DiagramsService) {}

  @Get('diagram-patterns')
  @ApiOperation({ summary: 'List system patterns available in the editor' })
  @ApiOkResponse({ type: [DiagramPatternResponseDto] })
  listPatterns() {
    return this.diagramsService.listPatterns();
  }

  @Post('projects/:projectId/diagrams')
  @ApiOperation({ summary: 'Create diagram inside a project' })
  @ApiCreatedResponse({ type: DiagramResponseDto })
  create(
    @UuidV7Param('projectId') projectId: string,
    @Body() createDiagramDto: CreateDiagramDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.diagramsService.create(
      projectId,
      createDiagramDto,
      request.user.id,
    );
  }

  @Get('projects/:projectId/diagrams')
  @ApiOperation({ summary: 'List diagrams inside a project' })
  @ApiOkResponse({ type: [DiagramResponseDto] })
  findManyForProject(
    @UuidV7Param('projectId') projectId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.diagramsService.findManyForProject(projectId, request.user.id);
  }

  @Get('diagrams/:diagramId')
  @ApiOperation({ summary: 'Get diagram by id' })
  @ApiOkResponse({ type: DiagramDetailResponseDto })
  findById(
    @UuidV7Param('diagramId') diagramId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.diagramsService.findByIdForUser(diagramId, request.user.id);
  }

  @Put('diagrams/:diagramId')
  @Throttle({
    default: {
      limit: DIAGRAM_SAVE_RATE_LIMIT,
      ttl: DIAGRAM_SAVE_RATE_WINDOW_MS,
    },
  })
  @ApiOperation({ summary: 'Replace diagram content (nodes, edges, layout)' })
  @ApiOkResponse({ type: DiagramDetailResponseDto })
  @ApiBadRequestResponse({
    description: `Invalid diagram payload or more than ${DIAGRAM_MAX_NODES} nodes / ${DIAGRAM_MAX_EDGES} edges`,
  })
  @ApiConflictResponse({
    description:
      'Diagram was modified concurrently (expectedUpdatedAt mismatch)',
  })
  @ApiTooManyRequestsResponse({
    description: `More than ${DIAGRAM_SAVE_RATE_LIMIT} saves per minute from one IP`,
  })
  replaceContent(
    @UuidV7Param('diagramId') diagramId: string,
    @Body() updateDiagramDto: UpdateDiagramDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.diagramsService.replaceContent(
      diagramId,
      updateDiagramDto,
      request.user.id,
    );
  }

  @Patch('diagrams/:diagramId')
  @ApiOperation({ summary: 'Rename diagram (name only, content untouched)' })
  @ApiOkResponse({ type: DiagramResponseDto })
  rename(
    @UuidV7Param('diagramId') diagramId: string,
    @Body() renameDiagramDto: RenameDiagramDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.diagramsService.rename(
      diagramId,
      renameDiagramDto.name,
      request.user.id,
    );
  }

  @Delete('diagrams/:diagramId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete diagram' })
  @ApiNoContentResponse({ description: 'Diagram deleted' })
  remove(
    @UuidV7Param('diagramId') diagramId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.diagramsService.remove(diagramId, request.user.id);
  }

  @Post('diagrams/:diagramId/publication')
  @ApiOperation({ summary: 'Publish diagram and issue a public id' })
  @ApiOkResponse({ type: DiagramPublicationResponseDto })
  publish(
    @UuidV7Param('diagramId') diagramId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.diagramsService.publish(diagramId, request.user.id);
  }

  @Post('diagrams/:diagramId/publication/rotate')
  @ApiOperation({
    summary: 'Rotate public id and invalidate the previous link',
  })
  @ApiOkResponse({ type: DiagramPublicationResponseDto })
  rotatePublicId(
    @UuidV7Param('diagramId') diagramId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.diagramsService.rotatePublicId(diagramId, request.user.id);
  }

  @Delete('diagrams/:diagramId/publication')
  @ApiOperation({ summary: 'Unpublish diagram and invalidate its public link' })
  @ApiOkResponse({ type: DiagramPublicationResponseDto })
  unpublish(
    @UuidV7Param('diagramId') diagramId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.diagramsService.unpublish(diagramId, request.user.id);
  }
}
