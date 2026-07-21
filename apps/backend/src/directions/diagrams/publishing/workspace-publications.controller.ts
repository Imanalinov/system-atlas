// Возвращает участнику workspace список опубликованных диаграмм и агрегированную статистику.

import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { RequestUser } from '../../../auth/types/request-user.type';
import { UuidV7Param } from '../../../common/http/uuid-v7-param.decorator';
import { PublishedDiagramResponseDto } from '../core/dto/diagram-response.dto';
import { PublishingService } from './publishing.service';

type AuthenticatedRequest = Request & { user: RequestUser };

@Controller('workspaces/:workspaceId/published-diagrams')
@UseGuards(JwtAuthGuard)
@ApiTags('diagrams')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiNotFoundResponse({ description: 'Workspace not found or inaccessible' })
export class WorkspacePublicationsController {
  constructor(private readonly publishingService: PublishingService) {}

  @Get()
  @ApiOperation({ summary: 'List published diagrams for a workspace' })
  @ApiOkResponse({ type: [PublishedDiagramResponseDto] })
  findMany(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.publishingService.findPublishedForWorkspace(
      workspaceId,
      request.user.id,
    );
  }
}
