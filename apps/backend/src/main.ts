// Отвечает за запуск Nest-приложения.
import 'dotenv/config';
import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { EnvironmentVariables } from './config/env.validation';
import { setupOpenApi } from './openapi';

async function bootstrap() {
  // bufferLogs: ранние логи буферизуются, пока не подключим pino-логгер.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    bufferLogs: true,
  });

  // Системные логи Nest и логи приложения идут через pino (структурированный JSON).
  app.useLogger(app.get(Logger));

  configureApp(app);
  const configService =
    app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);
  setupOpenApi(app, configService.get('NODE_ENV', { infer: true }));

  await app.listen(configService.get('PORT', { infer: true }));
}

void bootstrap();
