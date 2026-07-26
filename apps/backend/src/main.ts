// Отвечает за запуск Nest-приложения и глобальную настройку HTTP API.
import 'dotenv/config';
import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import * as cookieParser from 'cookie-parser';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import {
  createJsonBodyParser,
  createUrlencodedBodyParser,
} from './common/http/body-parsers';
import { EnvironmentVariables } from './config/env.validation';
import { configureApiPrefix, setupOpenApi } from './openapi';

function getCorsOrigin(configuredOrigins: string | undefined) {
  if (!configuredOrigins) {
    return false;
  }

  const origins = configuredOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  for (const origin of origins) {
    if (origin === '*') {
      throw new Error(
        'CORS_ORIGIN cannot contain "*" when credentials are enabled',
      );
    }

    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      throw new Error(`CORS_ORIGIN contains an invalid origin: ${origin}`);
    }

    if (
      !['http:', 'https:'].includes(parsedOrigin.protocol) ||
      parsedOrigin.origin !== origin
    ) {
      throw new Error(`CORS_ORIGIN must contain HTTP origins only: ${origin}`);
    }
  }

  return origins.length > 0 ? origins : false;
}

async function bootstrap() {
  // bufferLogs: ранние логи буферизуются, пока не подключим pino-логгер.
  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
    bufferLogs: true,
  });

  // Системные логи Nest и логи приложения идут через pino (структурированный JSON).
  app.useLogger(app.get(Logger));

  const configService =
    app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);

  app
    .getHttpAdapter()
    .getInstance()
    .set('trust proxy', configService.get('TRUST_PROXY_HOPS', { infer: true }));

  app.enableCors({
    origin: getCorsOrigin(configService.get('CORS_ORIGIN', { infer: true })),
    credentials: true,
  });

  app.use(createJsonBodyParser());
  app.use(createUrlencodedBodyParser());
  app.use(cookieParser());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  configureApiPrefix(app);

  setupOpenApi(app);

  await app.listen(configService.get('PORT', { infer: true }));
}

void bootstrap();
