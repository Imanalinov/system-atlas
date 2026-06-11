// Отвечает за HTTP-запрос проверки состояния backend.
import { Controller, Get } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';

class HealthResponseDto {
  @ApiProperty({ enum: ['ok'], example: 'ok' })
  status: 'ok';
}

@Controller('health')
@ApiTags('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Check backend health' })
  @ApiOkResponse({ type: HealthResponseDto })
  getHealth() {
    return { status: 'ok' };
  }
}
