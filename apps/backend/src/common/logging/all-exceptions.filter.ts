// Отвечает за логирование необработанных ошибок (5xx со стектрейсом); HTTP-ответ
// формирует дефолтный Nest-фильтр, поэтому контракт ответов об ошибках не меняется.
import { ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';
import { PinoLogger } from 'nestjs-pino';

@Catch()
export class AllExceptionsFilter extends BaseExceptionFilter {
  constructor(
    httpAdapterHost: HttpAdapterHost,
    private readonly logger: PinoLogger,
  ) {
    super(httpAdapterHost.httpAdapter);
    this.logger.setContext('Exceptions');
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const status = exception instanceof HttpException ? exception.getStatus() : 500;

    // 5xx — это баг/сбой: пишем стектрейс. 4xx обрабатываются как ожидаемые и логируются
    // на уровне запроса (customLogLevel = warn), отдельный лог тут не нужен.
    if (status >= 500) {
      this.logger.error({ err: exception }, 'Unhandled exception');
    }

    super.catch(exception, host);
  }
}
