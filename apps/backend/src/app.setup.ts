// Настраивает HTTP-слой приложения: proxy, CORS, парсеры, валидация и префикс API.
// Общая точка для production-запуска и тестов с настоящей базой.
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import * as cookieParser from 'cookie-parser';
import {
  createJsonBodyParser,
  createUrlencodedBodyParser,
} from './common/http/body-parsers';
import { EnvironmentVariables } from './config/env.validation';
import { configureApiPrefix } from './openapi';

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

export function configureApp(app: NestExpressApplication) {
  const configService =
    app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);

  app.set(
    'trust proxy',
    configService.get('TRUST_PROXY_HOPS', { infer: true }),
  );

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
}
