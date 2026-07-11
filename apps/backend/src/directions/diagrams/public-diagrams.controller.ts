// Отвечает только за публичную allowlist-выдачу опубликованных диаграмм без auth.
import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { DiagramsService } from './diagrams.service';
import { PublicDiagramResponseDto } from './dto/diagram-response.dto';

@Controller('public/diagrams')
@ApiTags('public diagrams')
export class PublicDiagramsController {
  constructor(private readonly diagramsService: DiagramsService) {}

  @Get(':publicId')
  @ApiOperation({ summary: 'Get a published diagram by its public id' })
  @ApiOkResponse({ type: PublicDiagramResponseDto })
  @ApiNotFoundResponse({ description: 'Published diagram not found' })
  findPublished(@Param('publicId') publicId: string) {
    return this.diagramsService.findPublished(publicId);
  }
}
