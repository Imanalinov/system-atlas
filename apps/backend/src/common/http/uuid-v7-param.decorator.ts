// Валидирует UUIDv7 route-параметры до передачи запроса в application layer.

import { Param, ParseUUIDPipe } from '@nestjs/common';

const uuidV7Pipe = new ParseUUIDPipe({ version: '7' });

export const UuidV7Param = (name: string): ParameterDecorator =>
  Param(name, uuidV7Pipe);
