// Проверяет, что security audit repository предоставляет только append-only запись.

import { SecurityAuditAction } from '../../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import { SecurityAuditRepository } from './security-audit.repository';

describe('SecurityAuditRepository', () => {
  it('appends a minimal event without update or delete operations', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'event-id' });
    const transaction = {
      securityAuditEvent: { create },
    };
    const repository = new SecurityAuditRepository({} as PrismaService);

    await repository.append(
      {
        actorId: '018f3b5a-7b6c-7000-8000-000000000001',
        action: SecurityAuditAction.DIAGRAM_PUBLISHED,
        workspaceId: '018f3b5a-7b6c-7000-8000-000000000002',
        resourceType: 'diagram',
        resourceId: '018f3b5a-7b6c-7000-8000-000000000003',
        metadata: null,
      },
      transaction as never,
    );

    expect(create).toHaveBeenCalledWith({
      data: {
        actorId: '018f3b5a-7b6c-7000-8000-000000000001',
        action: SecurityAuditAction.DIAGRAM_PUBLISHED,
        workspaceId: '018f3b5a-7b6c-7000-8000-000000000002',
        resourceType: 'diagram',
        resourceId: '018f3b5a-7b6c-7000-8000-000000000003',
        metadata: undefined,
      },
    });
    expect('update' in repository).toBe(false);
    expect('delete' in repository).toBe(false);
  });
});
