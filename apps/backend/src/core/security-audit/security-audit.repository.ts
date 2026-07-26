// Предоставляет только добавление событий в append-only security audit журнал.

import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SecurityAuditInput } from './security-audit.types';

@Injectable()
export class SecurityAuditRepository {
  constructor(private readonly prisma: PrismaService) {}

  append(input: SecurityAuditInput, transaction: Prisma.TransactionClient) {
    return transaction.securityAuditEvent.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        workspaceId: input.workspaceId,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        metadata:
          input.metadata === null
            ? undefined
            : (input.metadata as Prisma.InputJsonObject),
      },
    });
  }
}
