// Собирает единый OpenAPI-контракт backend для runtime Swagger UI и offline generation.

import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NodeEnvironment } from './config/env.validation';

export const API_GLOBAL_PREFIX = 'api/v1';
export const API_GLOBAL_PREFIX_OPTIONS = {
  exclude: ['health', 'health/ready'],
};

export const configureApiPrefix = (app: INestApplication) => {
  app.setGlobalPrefix(API_GLOBAL_PREFIX, API_GLOBAL_PREFIX_OPTIONS);
};

export const createOpenApiDocument = (app: INestApplication) => {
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

  return SwaggerModule.createDocument(app, config);
};

// В production описание API не публикуется: контракт хранится в репозитории (openapi.json).
export const setupOpenApi = (
  app: INestApplication,
  environment: NodeEnvironment,
) => {
  if (environment === NodeEnvironment.Production) return;

  SwaggerModule.setup('api/docs', app, createOpenApiDocument(app), {
    jsonDocumentUrl: 'api/docs-json',
  });
};
