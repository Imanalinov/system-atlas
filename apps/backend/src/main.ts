// Отвечает за запуск Nest-приложения и глобальную настройку HTTP API.
import 'dotenv/config';
import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as cookieParser from 'cookie-parser';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import {
  createJsonBodyParser,
  createUrlencodedBodyParser,
} from './common/http/body-parsers';
import { EnvironmentVariables } from './config/env.validation';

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

function setupSwagger(app: Awaited<ReturnType<typeof NestFactory.create>>) {
  const config = new DocumentBuilder()
    .setTitle('System Atlas Backend API')
    .setDescription(
      'REST API contract for the System Atlas backend MVP. Refresh tokens are stored in an httpOnly cookie and are not exposed in JSON responses.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT access token returned by auth success responses.',
      },
      'access-token',
    )
    .addCookieAuth(
      'refreshToken',
      {
        type: 'apiKey',
        in: 'cookie',
        description: 'HttpOnly refresh token cookie used by refresh/logout.',
      },
      'refresh-token',
    )
    .build();
  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api/docs', app, document, {
    jsonDocumentUrl: 'api/docs-json',
  });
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

  app.setGlobalPrefix('api/v1', {
    exclude: ['health', 'health/ready'],
  });

  setupSwagger(app);

  await app.listen(configService.get('PORT', { infer: true }));
}

void bootstrap();
