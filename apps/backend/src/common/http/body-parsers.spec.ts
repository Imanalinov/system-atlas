// Проверяет явные HTTP-лимиты для тел запросов.

import * as express from 'express';
import * as request from 'supertest';
import { createJsonBodyParser, HTTP_BODY_LIMIT_BYTES } from './body-parsers';

describe('HTTP body parsers', () => {
  it('returns 413 when a JSON body exceeds the configured limit', async () => {
    const app = express();
    app.use(createJsonBodyParser());
    app.post('/body', (_request, response) => response.sendStatus(204));

    const oversizedBody = JSON.stringify({
      value: 'x'.repeat(HTTP_BODY_LIMIT_BYTES),
    });

    await request(app)
      .post('/body')
      .set('Content-Type', 'application/json')
      .send(oversizedBody)
      .expect(413);
  });
});
