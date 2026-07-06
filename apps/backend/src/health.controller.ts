// Отвечает за HTTP-запросы проверки состояния backend: liveness и readiness (БД).
import {
  Controller,
  Get,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { PrismaService } from './prisma/prisma.service';

class HealthResponseDto {
  @ApiProperty({ enum: ['ok'], example: 'ok' })
  status: 'ok';
}

@Controller('health')
@ApiTags('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  // Liveness: процесс жив и принимает запросы; зависимости не проверяются.
  @Get()
  @ApiOperation({ summary: 'Check backend liveness' })
  @ApiOkResponse({ type: HealthResponseDto })
  getHealth() {
    return { status: 'ok' };
  }

  // Readiness: backend готов обслуживать запросы, включая доступность базы данных.
  @Get('ready')
  @ApiOperation({ summary: 'Check backend readiness (database reachable)' })
  @ApiOkResponse({ type: HealthResponseDto })
  @ApiServiceUnavailableResponse({ description: 'Database is unreachable' })
  async getReadiness() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException('Database is unreachable');
    }

    return { status: 'ok' };
  }
}
