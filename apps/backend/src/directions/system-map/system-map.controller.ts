// Публикует защищённые HTTP-контракты архитектурного probe system-map.

import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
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
import {
  SystemMapProjectCardSummaryResponseDto,
  SystemMapProjectResponseDto,
} from './dto/system-map-response.dto';
import { SystemMapService } from './system-map.service';

type AuthenticatedRequest = Request & {
  user: RequestUser;
};

@Controller()
@UseGuards(JwtAuthGuard)
@ApiTags('system-map')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiForbiddenResponse({ description: 'Insufficient workspace role' })
@ApiNotFoundResponse({
  description: 'System map project/workspace not found or inaccessible',
})
export class SystemMapController {
  constructor(private readonly systemMapService: SystemMapService) {}

  @Get('system-map/projects/:projectId')
  @ApiOperation({ summary: 'Get minimal system-map project content' })
  @ApiOkResponse({ type: SystemMapProjectResponseDto })
  findProject(
    @UuidV7Param('projectId') projectId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.systemMapService.findProject(projectId, request.user.id);
  }

  @Get('workspaces/:workspaceId/system-map-project-card-summaries')
  @ApiOperation({
    summary: 'Load card summaries for all accessible system-map projects',
  })
  @ApiOkResponse({ type: [SystemMapProjectCardSummaryResponseDto] })
  findProjectCardSummaries(
    @UuidV7Param('workspaceId') workspaceId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.systemMapService.findProjectCardSummaries(
      workspaceId,
      request.user.id,
    );
  }
}
