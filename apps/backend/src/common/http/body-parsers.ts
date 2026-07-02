// Создаёт HTTP body parsers с явными лимитами размера запросов.

import { json, urlencoded, type RequestHandler } from 'express';

export const HTTP_BODY_LIMIT_BYTES = 2 * 1024 * 1024;

export function createJsonBodyParser(): RequestHandler {
  return json({ limit: HTTP_BODY_LIMIT_BYTES });
}

export function createUrlencodedBodyParser(): RequestHandler {
  return urlencoded({
    extended: true,
    limit: HTTP_BODY_LIMIT_BYTES,
  });
}
