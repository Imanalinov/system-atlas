// Подмодуль diagrams: Проверяет security-фильтры Prisma-запросов диаграмм и публичный allowlist.
import { PrismaService } from '../../../prisma/prisma.service';
import { projectAccessWhere } from '../../../core/projects/project-access';
import { DiagramsRepository } from './diagrams.repository';

describe('DiagramsRepository access contracts', () => {
  const findFirst = jest.fn();
  const prisma = {
    diagram: {
      findFirst,
    },
    $transaction: jest.fn(async (callback) =>
      callback({ diagram: { findFirst } }),
    ),
  };
  const repository = new DiagramsRepository(prisma as unknown as PrismaService);

  beforeEach(() => {
    findFirst.mockReset();
  });

  it('scopes private diagram lookup to the requesting workspace member', async () => {
    findFirst.mockResolvedValue(null);

    await repository.findByIdForUser('diagram-id', 'user-id');

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'diagram-id',
          project: projectAccessWhere('user-id'),
        },
      }),
    );
  });

  it('scopes mutation access lookup to the requesting workspace member', async () => {
    findFirst.mockResolvedValue(null);

    await repository.findAccessById('diagram-id', 'user-id');

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'diagram-id',
          project: projectAccessWhere('user-id'),
        },
      }),
    );
  });

  it('returns public content only for an explicitly published public id', async () => {
    findFirst.mockResolvedValue(null);

    await repository.findPublishedByPublicId('public-id', false);

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          publicId: 'public-id',
          publicationStatus: 'PUBLISHED',
        },
        select: expect.objectContaining({
          name: true,
          description: true,
          nodes: expect.any(Object),
          edges: expect.any(Object),
        }),
      }),
    );

    const query = findFirst.mock.calls[0][0];
    expect(query.select).not.toHaveProperty('id');
    expect(query.select).not.toHaveProperty('projectId');
    expect(query.select).not.toHaveProperty('previewImage');
    expect(query.select.nodes.select).not.toHaveProperty('diagramId');
    expect(query.select.nodes.select).not.toHaveProperty('createdAt');
    expect(query.select.nodes.select).not.toHaveProperty('updatedAt');
    expect(query.select.edges.select).not.toHaveProperty('diagramId');
    expect(query.select.edges.select).not.toHaveProperty('createdAt');
    expect(query.select.edges.select).not.toHaveProperty('updatedAt');
  });
});
