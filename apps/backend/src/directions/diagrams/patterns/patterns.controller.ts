// Обслуживает приватный каталог системных паттернов редактора.

import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { DiagramPatternResponseDto } from './dto/diagram-pattern-response.dto';
import { PatternsService } from './patterns.service';

@Controller('diagram-patterns')
@UseGuards(JwtAuthGuard)
@ApiTags('diagrams')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
export class PatternsController {
  constructor(private readonly patternsService: PatternsService) {}

  @Get()
  @ApiOperation({ summary: 'List system patterns available in the editor' })
  @ApiOkResponse({ type: [DiagramPatternResponseDto] })
  list() {
    return this.patternsService.list();
  }
}
