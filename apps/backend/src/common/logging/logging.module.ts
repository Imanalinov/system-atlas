// Отвечает за глобальное структурированное логирование (pino): авто-лог HTTP-запросов,
// request-id, уровень логирования по статусу и безопасные сериализаторы (без секретов).
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { EnvironmentVariables, NodeEnvironment } from '../../config/env.validation';

// Заголовки и тело не логируем целиком: req сводим к id/method/url, res — к статусу,
// чтобы Authorization/Cookie и пароли не попадали в логи.
type RequestWithUser = IncomingMessage & {
  id?: string;
  user?: { id?: string };
  originalUrl?: string;
};

@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService<EnvironmentVariables, true>) => {
        const isProduction =
          configService.get('NODE_ENV', { infer: true }) === NodeEnvironment.Production;
        const logLevel = configService.get('LOG_LEVEL', { infer: true });

        return {
          pinoHttp: {
            level: logLevel ?? (isProduction ? 'info' : 'debug'),
            // Принимаем request-id от прокси (x-request-id) либо генерируем свой и отдаём в ответ.
            genReqId: (req: IncomingMessage, res: ServerResponse) => {
              const header = req.headers['x-request-id'];
              const id = (Array.isArray(header) ? header[0] : header) ?? randomUUID();
              res.setHeader('x-request-id', id);
              return id;
            },
            autoLogging: {
              ignore: (req: IncomingMessage) => (req.url ?? '').startsWith('/health'),
            },
            // userId доступен после JwtAuthGuard к моменту лога ответа.
            customProps: (req: IncomingMessage) => ({
              userId: (req as RequestWithUser).user?.id,
            }),
            customLogLevel: (_req: IncomingMessage, res: ServerResponse, err?: Error) => {
              if (err || res.statusCode >= 500) return 'error';
              if (res.statusCode >= 400) return 'warn';
              return 'info';
            },
            serializers: {
              req: (req: RequestWithUser) => ({
                id: req.id,
                method: req.method,
                url: req.originalUrl ?? req.url,
              }),
              res: (res: ServerResponse) => ({
                statusCode: res.statusCode,
              }),
            },
            transport: isProduction
              ? undefined
              : {
                  target: 'pino-pretty',
                  options: {
                    singleLine: true,
                    translateTime: 'SYS:standard',
                  },
                },
          },
        };
      },
    }),
  ],
})
export class LoggingModule {}
