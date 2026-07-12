// Отправляет одноразовые auth-коды через опциональный SMTP transport.
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { EmailVerificationPurpose } from '../../../generated/prisma/enums';
import {
  EmailDeliveryMode,
  EnvironmentVariables,
} from '../../config/env.validation';

type VerificationEmail = {
  email: string;
  code: string;
  expiresAt: Date;
  purpose: EmailVerificationPurpose;
};

@Injectable()
export class EmailSenderService implements OnModuleInit {
  private readonly logger = new Logger(EmailSenderService.name);
  private readonly deliveryMode: EmailDeliveryMode;
  private readonly transporter: Transporter | null;
  private readonly from: string | null;

  constructor(configService: ConfigService<EnvironmentVariables, true>) {
    this.deliveryMode = configService.get('EMAIL_DELIVERY_MODE', {
      infer: true,
    });

    if (this.deliveryMode !== EmailDeliveryMode.Smtp) {
      this.transporter = null;
      this.from = null;
      return;
    }

    this.from = configService.get('EMAIL_FROM', { infer: true });
    this.transporter = nodemailer.createTransport({
      host: configService.get('SMTP_HOST', { infer: true }),
      port: configService.get('SMTP_PORT', { infer: true }),
      secure: configService.get('SMTP_SECURE', { infer: true }),
      auth: {
        user: configService.get('SMTP_USER', { infer: true }),
        pass: configService.get('SMTP_PASSWORD', { infer: true }),
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }

  async onModuleInit() {
    if (!this.transporter) {
      this.logger.warn(
        'Email delivery is disabled; verification codes remain available in development responses',
      );
      return;
    }

    await this.transporter.verify();
    this.logger.log('SMTP transport verified');
  }

  async sendVerificationCode(message: VerificationEmail): Promise<boolean> {
    if (!this.transporter || !this.from) return false;

    const isPasswordReset =
      message.purpose === EmailVerificationPurpose.PASSWORD_RESET;
    const subject = isPasswordReset
      ? 'System Atlas password reset code'
      : 'Confirm your System Atlas email';
    const action = isPasswordReset
      ? 'reset your password'
      : 'confirm your email';
    const expiresAt = message.expiresAt.toISOString();

    const result = await this.transporter.sendMail({
      from: this.from,
      to: message.email,
      subject,
      text: [
        `Use this code to ${action}:`,
        '',
        message.code,
        '',
        `The code expires at ${expiresAt}.`,
        'If you did not request this email, you can ignore it.',
      ].join('\n'),
    });

    this.logger.log(`Email sent: ${result.messageId}`);
    return true;
  }
}
