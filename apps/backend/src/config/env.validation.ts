// Отвечает за схему и валидацию переменных окружения backend при старте приложения.
import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateIf,
  validateSync,
} from 'class-validator';

export enum NodeEnvironment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

export enum LogLevel {
  Trace = 'trace',
  Debug = 'debug',
  Info = 'info',
  Warn = 'warn',
  Error = 'error',
  Fatal = 'fatal',
}

export enum EmailDeliveryMode {
  Disabled = 'disabled',
  Smtp = 'smtp',
}

export class EnvironmentVariables {
  // Без значения по умолчанию: забытый NODE_ENV на сервере включил бы локальный режим,
  // где коды подтверждения возвращаются в ответах API.
  @IsEnum(NodeEnvironment, {
    message: `NODE_ENV must be set to one of: ${Object.values(NodeEnvironment).join(', ')}`,
  })
  NODE_ENV: NodeEnvironment;

  @IsOptional()
  @Transform(({ value }) => Number.parseInt(String(value), 10))
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 8000;

  // Число доверенных reverse proxy между клиентом и backend.
  @IsOptional()
  @Transform(({ value }) => Number.parseInt(String(value), 10))
  @IsInt()
  @Min(0)
  @Max(10)
  TRUST_PROXY_HOPS: number = 0;

  @IsString()
  @MinLength(1)
  DATABASE_URL: string;

  @IsString()
  @MinLength(16, {
    message: 'JWT_SECRET must be at least 16 characters long',
  })
  JWT_SECRET: string;

  // Список разрешённых CORS origins через запятую; формат проверяется в main.ts.
  @IsOptional()
  @IsString()
  CORS_ORIGIN?: string;

  @IsOptional()
  @IsEnum(LogLevel)
  LOG_LEVEL?: LogLevel;

  @IsOptional()
  @IsEnum(EmailDeliveryMode)
  EMAIL_DELIVERY_MODE: EmailDeliveryMode = EmailDeliveryMode.Disabled;

  @ValidateIf(
    (config: EnvironmentVariables) =>
      config.EMAIL_DELIVERY_MODE === EmailDeliveryMode.Smtp,
  )
  @IsString()
  @MinLength(1)
  SMTP_HOST?: string;

  @ValidateIf(
    (config: EnvironmentVariables) =>
      config.EMAIL_DELIVERY_MODE === EmailDeliveryMode.Smtp,
  )
  @Transform(({ value }) => Number.parseInt(String(value), 10))
  @IsInt()
  @Min(1)
  @Max(65535)
  SMTP_PORT: number = 587;

  @ValidateIf(
    (config: EnvironmentVariables) =>
      config.EMAIL_DELIVERY_MODE === EmailDeliveryMode.Smtp,
  )
  @Transform(
    ({ value }) => value === true || String(value).toLowerCase() === 'true',
  )
  @IsBoolean()
  SMTP_SECURE: boolean = false;

  @ValidateIf(
    (config: EnvironmentVariables) =>
      config.EMAIL_DELIVERY_MODE === EmailDeliveryMode.Smtp,
  )
  @IsString()
  @MinLength(1)
  SMTP_USER?: string;

  @ValidateIf(
    (config: EnvironmentVariables) =>
      config.EMAIL_DELIVERY_MODE === EmailDeliveryMode.Smtp,
  )
  @IsString()
  @MinLength(1)
  SMTP_PASSWORD?: string;

  @ValidateIf(
    (config: EnvironmentVariables) =>
      config.EMAIL_DELIVERY_MODE === EmailDeliveryMode.Smtp,
  )
  @IsString()
  @MinLength(1)
  EMAIL_FROM?: string;
}

// Единая точка отказа: приложение не стартует с неполной/некорректной конфигурацией.
export function validateEnv(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: false,
    exposeDefaultValues: true,
  });
  const errors = validateSync(validated, {
    whitelist: true,
    forbidUnknownValues: false,
  });

  if (errors.length > 0) {
    const details = errors
      .map((error) => Object.values(error.constraints ?? {}).join('; '))
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  // Без доставки писем коды подтверждения и сброса пароля возвращаются в ответе API:
  // это удобно локально, но в production открывает любой аккаунт по email.
  if (
    validated.NODE_ENV === NodeEnvironment.Production &&
    validated.EMAIL_DELIVERY_MODE !== EmailDeliveryMode.Smtp
  ) {
    throw new Error(
      'Invalid environment configuration:\nEMAIL_DELIVERY_MODE must be "smtp" in production',
    );
  }

  return validated;
}
