// Проверяет membership-фильтры Prisma-запросов workspace.
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspacesRepository } from './workspaces.repository';

describe('WorkspacesRepository access contracts', () => {
  const findFirst = jest.fn();
  const findMany = jest.fn();
  const prisma = {
    workspace: { findFirst, findMany },
  };
  const repository = new WorkspacesRepository(
    prisma as unknown as PrismaService,
  );

  beforeEach(() => {
    findFirst.mockReset();
    findMany.mockReset();
  });

  it('lists only workspaces where the user is a member', async () => {
    findMany.mockResolvedValue([]);

    await repository.findManyForUser('user-id');

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { members: { some: { userId: 'user-id' } } },
      }),
    );
  });

  it('scopes workspace lookup by id to the requesting member', async () => {
    findFirst.mockResolvedValue(null);

    await repository.findByIdForUser('workspace-id', 'user-id');

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'workspace-id',
          members: { some: { userId: 'user-id' } },
        },
      }),
    );
  });
});
