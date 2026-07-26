// Записывает минимальные типизированные security-события без секретов и контента.

import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { Prisma } from '../../../generated/prisma/client';
import { SecurityAuditAction } from '../../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import { SecurityAuditRepository } from './security-audit.repository';
import { SecurityAuditInput } from './security-audit.types';

@Injectable()
export class SecurityAuditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: SecurityAuditRepository,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(SecurityAuditService.name);
  }

  runWithAudit<TResult, TAction extends SecurityAuditAction>(
    input:
      | SecurityAuditInput<TAction>
      | ((result: TResult) => SecurityAuditInput<TAction>),
    operation: (transaction: Prisma.TransactionClient) => Promise<TResult>,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const result = await operation(transaction);
      const eventInput = typeof input === 'function' ? input(result) : input;

      try {
        await this.repository.append(
          eventInput as SecurityAuditInput,
          transaction,
        );
      } catch (error) {
        this.logger.error(
          {
            err: error,
            auditAction: eventInput.action,
            actorId: eventInput.actorId,
            workspaceId: eventInput.workspaceId,
            resourceType: eventInput.resourceType,
            resourceId: eventInput.resourceId,
          },
          'Security audit append failed; transaction rolled back',
        );
        throw error;
      }

      return result;
    });
  }
}
