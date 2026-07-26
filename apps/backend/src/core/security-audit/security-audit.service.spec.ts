// Проверяет общую транзакцию бизнес-операции и append-only audit insert.

import { PinoLogger } from 'nestjs-pino';
import { SecurityAuditAction } from '../../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import { SecurityAuditRepository } from './security-audit.repository';
import { SecurityAuditService } from './security-audit.service';

describe('SecurityAuditService', () => {
  const input = {
    actorId: '018f3b5a-7b6c-7000-8000-000000000001',
    action: SecurityAuditAction.DIAGRAM_PUBLISHED,
    workspaceId: '018f3b5a-7b6c-7000-8000-000000000002',
    resourceType: 'diagram' as const,
    resourceId: '018f3b5a-7b6c-7000-8000-000000000003',
    metadata: null,
  };
  const transaction = { marker: 'transaction' };
  const append = jest.fn();
  const logger = {
    setContext: jest.fn(),
    error: jest.fn(),
  };
  const prisma = {
    $transaction: jest.fn(
      (callback: (value: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    ),
  };
  let service: SecurityAuditService;

  beforeEach(() => {
    jest.clearAllMocks();
    append.mockResolvedValue({ id: 'event-id' });
    service = new SecurityAuditService(
      prisma as unknown as PrismaService,
      { append } as unknown as SecurityAuditRepository,
      logger as unknown as PinoLogger,
    );
  });

  it('runs the mutation and audit insert with the same transaction client', async () => {
    const operation = jest.fn().mockResolvedValue('result');

    await expect(service.runWithAudit(input, operation)).resolves.toBe(
      'result',
    );

    expect(operation).toHaveBeenCalledWith(transaction);
    expect(append).toHaveBeenCalledWith(input, transaction);
  });

  it('rejects and emits a safe error log when audit append fails', async () => {
    const error = new Error('database unavailable');
    append.mockRejectedValue(error);

    await expect(
      service.runWithAudit(input, jest.fn().mockResolvedValue('result')),
    ).rejects.toBe(error);

    expect(logger.error).toHaveBeenCalledWith(
      {
        err: error,
        auditAction: SecurityAuditAction.DIAGRAM_PUBLISHED,
        actorId: input.actorId,
        workspaceId: input.workspaceId,
        resourceType: 'diagram',
        resourceId: input.resourceId,
      },
      'Security audit append failed; transaction rolled back',
    );
  });

  it('does not append an audit event when the business mutation fails', async () => {
    const error = new Error('mutation failed');

    await expect(
      service.runWithAudit(input, jest.fn().mockRejectedValue(error)),
    ).rejects.toBe(error);

    expect(append).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });
});
