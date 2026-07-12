// Проверяет обязательность SMTP-настроек только при включённой email-доставке.
import { EmailDeliveryMode, validateEnv } from './env.validation';

const baseConfig = {
  DATABASE_URL: 'postgresql://user:password@localhost:5432/system_atlas',
  JWT_SECRET: 'test-jwt-secret-long-enough',
};

describe('email environment validation', () => {
  it('allows local development with email delivery disabled', () => {
    expect(validateEnv(baseConfig)).toMatchObject({
      EMAIL_DELIVERY_MODE: EmailDeliveryMode.Disabled,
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
