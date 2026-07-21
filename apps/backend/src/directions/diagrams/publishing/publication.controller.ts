// Обслуживает защищённые команды публикации диаграммы.

import { Body, Controller, Delete, Patch, Post, Req, UseGuards } from '@nestjs/common';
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
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { RequestUser } from '../../../auth/types/request-user.type';
import { UuidV7Param } from '../../../common/http/uuid-v7-param.decorator';
import { DiagramPublicationResponseDto } from '../core/dto/diagram-response.dto';
import { PublishingService } from './publishing.service';
import { UpdatePublicationSettingsDto } from './dto/update-publication-settings.dto';

type AuthenticatedRequest = Request & { user: RequestUser };

@Controller('diagrams/:diagramId/publication')
@UseGuards(JwtAuthGuard)
@ApiTags('diagrams')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiForbiddenResponse({ description: 'Insufficient workspace role' })
@ApiNotFoundResponse({ description: 'Diagram not found or inaccessible' })
export class PublicationController {
  constructor(private readonly publishingService: PublishingService) {}

  @Post()
  @ApiOperation({ summary: 'Publish diagram and issue a public id' })
  @ApiOkResponse({ type: DiagramPublicationResponseDto })
  publish(
    @UuidV7Param('diagramId') diagramId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.publishingService.publish(diagramId, request.user.id);
  }

  @Post('rotate')
  @ApiOperation({
    summary: 'Rotate public id and invalidate the previous link',
  })
  @ApiOkResponse({ type: DiagramPublicationResponseDto })
  rotatePublicId(
    @UuidV7Param('diagramId') diagramId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.publishingService.rotatePublicId(diagramId, request.user.id);
  }

  @Delete()
  @ApiOperation({ summary: 'Unpublish diagram and invalidate its public link' })
  @ApiOkResponse({ type: DiagramPublicationResponseDto })
  unpublish(
    @UuidV7Param('diagramId') diagramId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.publishingService.unpublish(diagramId, request.user.id);
  }

  @Patch()
  @ApiOperation({ summary: 'Update public diagram display settings' })
  @ApiOkResponse({ type: DiagramPublicationResponseDto })
  updateSettings(
    @UuidV7Param('diagramId') diagramId: string,
    @Body() body: UpdatePublicationSettingsDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.publishingService.updateSettings(
      diagramId,
      request.user.id,
      body,
    );
  }
}
