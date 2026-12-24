// Проверяет, что описание API открыто локально и закрыто в production.
import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { NodeEnvironment } from './config/env.validation';
import { setupOpenApi } from './openapi';

@Controller('ping')
class PingController {
  @Get()
  ping() {
    return 'pong';
  }
}

describe('setupOpenApi', () => {
  let app: INestApplication;

  const startApp = async (environment: NodeEnvironment) => {
    const testingModule = await Test.createTestingModule({
      controllers: [PingController],
    }).compile();
    app = testingModule.createNestApplication({ logger: false });
    setupOpenApi(app, environment);
    await app.init();
    return request(app.getHttpServer());
  };

  afterEach(() => app.close());

  it.each(['/api/docs', '/api/docs-json', '/api/docs-yaml'])(
    'hides %s in production',
    async (path) => {
      const client = await startApp(NodeEnvironment.Production);

      await client.get(path).expect(404);
      await client.get('/ping').expect(200);
    },
  );

  it('serves the docs in development', async () => {
    const client = await startApp(NodeEnvironment.Development);

    await client.get('/api/docs').expect(200);
    const contract = await client.get('/api/docs-json').expect(200);
    expect(contract.body.info.title).toBe('System Atlas Backend API');
  });
});
