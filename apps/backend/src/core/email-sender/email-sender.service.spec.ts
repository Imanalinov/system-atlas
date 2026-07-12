// Проверяет disabled fallback и отправку auth-кодов через SMTP transport.
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { EmailVerificationPurpose } from '../../../generated/prisma/enums';
import {
  EmailDeliveryMode,
  EnvironmentVariables,
} from '../../config/env.validation';
import { EmailSenderService } from './email-sender.service';

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(),
}));

const createTransportMock = nodemailer.createTransport as jest.Mock;

describe('EmailSenderService', () => {
  const verificationCode = {
    email: 'user@example.com',
    code: '123456',
    expiresAt: new Date('2026-07-12T18:00:00.000Z'),
    purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
  };

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('keeps delivery disabled without creating an SMTP transport', async () => {
    const configService = {
      get: jest.fn().mockReturnValue(EmailDeliveryMode.Disabled),
    };
    const service = new EmailSenderService(
      configService as unknown as ConfigService<EnvironmentVariables, true>,
    );

    await expect(service.sendVerificationCode(verificationCode)).resolves.toBe(
      false,
    );
    expect(createTransportMock).not.toHaveBeenCalled();
  });

  it('verifies SMTP and sends a verification code without exposing credentials', async () => {
    const transporter = {
      verify: jest.fn().mockResolvedValue(true),
      sendMail: jest.fn().mockResolvedValue({ messageId: 'message-id' }),
    };
    const values: Partial<EnvironmentVariables> = {
      EMAIL_DELIVERY_MODE: EmailDeliveryMode.Smtp,
      EMAIL_FROM: 'System Atlas <sender@gmail.com>',
      SMTP_HOST: 'smtp.gmail.com',
      SMTP_PORT: 587,
      SMTP_SECURE: false,
      SMTP_USER: 'sender@gmail.com',
      SMTP_PASSWORD: 'app-password',
    };
    const configService = {
      get: jest.fn((key: keyof EnvironmentVariables) => values[key]),
    };
    createTransportMock.mockReturnValue(transporter);
    const service = new EmailSenderService(
      configService as unknown as ConfigService<EnvironmentVariables, true>,
    );

    await service.onModuleInit();
    await expect(service.sendVerificationCode(verificationCode)).resolves.toBe(
      true,
    );

    expect(transporter.verify).toHaveBeenCalledTimes(1);
    expect(transporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: values.EMAIL_FROM,
        to: verificationCode.email,
        subject: 'Confirm your System Atlas email',
        text: expect.stringContaining(verificationCode.code),
      }),
    );
  });
});
