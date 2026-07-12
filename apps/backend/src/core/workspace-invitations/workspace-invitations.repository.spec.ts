// Проверяет workspace scope и безопасную выдачу приглашений.
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspaceInvitationsRepository } from './workspace-invitations.repository';

describe('WorkspaceInvitationsRepository access contracts', () => {
  const findMany = jest.fn();
  const deleteMany = jest.fn();
  const prisma = {
    workspaceInvitation: { findMany, deleteMany },
  };
  const repository = new WorkspaceInvitationsRepository(
    prisma as unknown as PrismaService,
  );

  beforeEach(() => {
    findMany.mockReset();
    deleteMany.mockReset();
  });

  it('lists pending invitations only for the supplied workspace', async () => {
    findMany.mockResolvedValue([]);

    await repository.findPendingForWorkspace('workspace-id');

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          workspaceId: 'workspace-id',
          acceptedAt: null,
        }),
      }),
    );
    const query = findMany.mock.calls[0][0];
    expect(query.select).not.toHaveProperty('tokenHash');
  });

  it('scopes invitation revoke by both invitation and workspace ids', async () => {
    deleteMany.mockResolvedValue({ count: 0 });

    await repository.deletePending('invitation-id', 'workspace-id');

    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'invitation-id',
        workspaceId: 'workspace-id',
        acceptedAt: null,
      },
    });
  });
});
