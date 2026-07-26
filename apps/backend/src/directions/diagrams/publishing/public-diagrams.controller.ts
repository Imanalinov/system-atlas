// Подмодуль diagrams: Отвечает только за публичную allowlist-выдачу опубликованных диаграмм без auth.
import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { PublicDiagramResponseDto } from '../core/dto/diagram-response.dto';
import { PublishingService } from './publishing.service';

@Controller('public/diagrams')
@ApiTags('public diagrams')
export class PublicDiagramsController {
  constructor(private readonly publishingService: PublishingService) {}

  @Get(':publicId')
  @ApiOperation({ summary: 'Get a published diagram by its public id' })
  @ApiOkResponse({ type: PublicDiagramResponseDto })
  @ApiNotFoundResponse({ description: 'Published diagram not found' })
  @ApiQuery({ name: 'preview', required: false, type: String })
  findPublished(
    @Param('publicId') publicId: string,
    @Query('preview') preview?: string,
  ) {
    return this.publishingService.findPublished(publicId, preview !== '1');
  }
}
