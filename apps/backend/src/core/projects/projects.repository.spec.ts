// Проверяет membership-фильтры Prisma-запросов проектов.
import { PrismaService } from '../../prisma/prisma.service';
import { projectAccessWhere } from './project-access';
import { ProjectsRepository } from './projects.repository';

describe('ProjectsRepository access contracts', () => {
  const findFirst = jest.fn();
  const prisma = {
    project: { findFirst },
  };
  const repository = new ProjectsRepository(prisma as unknown as PrismaService);

  beforeEach(() => {
    findFirst.mockReset();
  });

  it.each(['findByIdForUser', 'findByIdWithRole'] as const)(
    '%s scopes project id to the requesting workspace member',
    async (method) => {
      findFirst.mockResolvedValue(null);

      await repository[method]('project-id', 'user-id');

      expect(findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'project-id',
            AND: [projectAccessWhere('user-id')],
          },
        }),
      );
    },
  );
});
