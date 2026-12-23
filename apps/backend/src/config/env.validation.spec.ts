// Проверяет явный выбор окружения, SMTP-настройки и число доверенных proxy.
import {
  EmailDeliveryMode,
  NodeEnvironment,
  validateEnv,
} from './env.validation';

const baseConfig = {
  NODE_ENV: NodeEnvironment.Development,
  DATABASE_URL: 'postgresql://user:password@localhost:5432/system_atlas',
  JWT_SECRET: 'test-jwt-secret-long-enough',
};

describe('node environment validation', () => {
  // Без NODE_ENV сервер молча работал бы как локальная среда и отдавал коды в ответах API.
  it.each([undefined, '', 'prod'])(
    'refuses to start with NODE_ENV=%s',
    (environment) => {
      expect(() =>
        validateEnv({ ...baseConfig, NODE_ENV: environment }),
      ).toThrow(
        'NODE_ENV must be set to one of: development, production, test',
      );
    },
  );
});

describe('email environment validation', () => {
  it('allows local development with email delivery disabled', () => {
    expect(validateEnv(baseConfig)).toMatchObject({
      EMAIL_DELIVERY_MODE: EmailDeliveryMode.Disabled,
    });
  });

  it.each([undefined, EmailDeliveryMode.Disabled])(
    'rejects production with email delivery mode %s',
    (mode) => {
      expect(() =>
        validateEnv({
          ...baseConfig,
          NODE_ENV: NodeEnvironment.Production,
          ...(mode ? { EMAIL_DELIVERY_MODE: mode } : {}),
        }),
      ).toThrow('EMAIL_DELIVERY_MODE must be "smtp" in production');
    },
  );

  it('accepts production with a complete SMTP configuration', () => {
    expect(
      validateEnv({
        ...baseConfig,
        NODE_ENV: NodeEnvironment.Production,
        EMAIL_DELIVERY_MODE: EmailDeliveryMode.Smtp,
        SMTP_HOST: 'smtp.example.com',
        SMTP_USER: 'sender@example.com',
        SMTP_PASSWORD: 'app-password',
        EMAIL_FROM: 'System Atlas <sender@example.com>',
      }),
    ).toMatchObject({
      NODE_ENV: NodeEnvironment.Production,
      EMAIL_DELIVERY_MODE: EmailDeliveryMode.Smtp,
    });
  });

  it('rejects incomplete SMTP configuration', () => {
    expect(() =>
      validateEnv({
        ...baseConfig,
        EMAIL_DELIVERY_MODE: EmailDeliveryMode.Smtp,
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('parses a complete STARTTLS SMTP configuration', () => {
    expect(
      validateEnv({
        ...baseConfig,
        EMAIL_DELIVERY_MODE: EmailDeliveryMode.Smtp,
        SMTP_HOST: 'smtp.gmail.com',
        SMTP_PORT: '587',
        SMTP_SECURE: 'false',
        SMTP_USER: 'sender@gmail.com',
        SMTP_PASSWORD: 'app-password',
        EMAIL_FROM: 'System Atlas <sender@gmail.com>',
      }),
    ).toMatchObject({
      EMAIL_DELIVERY_MODE: EmailDeliveryMode.Smtp,
      SMTP_PORT: 587,
      SMTP_SECURE: false,
    });
  });
});

describe('proxy environment validation', () => {
  it('does not trust forwarded headers by default', () => {
    expect(validateEnv(baseConfig)).toMatchObject({
      TRUST_PROXY_HOPS: 0,
    });
  });

  it('parses an explicit trusted proxy hop count', () => {
    expect(
      validateEnv({
        ...baseConfig,
        TRUST_PROXY_HOPS: '1',
      }),
    ).toMatchObject({
      TRUST_PROXY_HOPS: 1,
    });
  });

  it.each(['-1', '11', 'not-a-number'])(
    'rejects invalid trusted proxy hop count %s',
    (value) => {
      expect(() =>
        validateEnv({
          ...baseConfig,
          TRUST_PROXY_HOPS: value,
        }),
      ).toThrow('Invalid environment configuration');
    },
  );
});
