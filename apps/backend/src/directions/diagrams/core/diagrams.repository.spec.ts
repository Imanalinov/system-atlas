// Подмодуль diagrams: Проверяет security-фильтры Prisma-запросов диаграмм и публичный allowlist.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaService } from '../../../prisma/prisma.service';
import { projectAccessWhere } from '../../../core/projects/project-access';
import { ProjectType } from '../../../../generated/prisma/enums';
import { DiagramsRepository } from './diagrams.repository';

describe('DiagramsRepository access contracts', () => {
  const findFirst = jest.fn();
  const findMany = jest.fn();
  const findManyProjects = jest.fn();
  const updateMany = jest.fn();
  const prisma = {
    diagram: {
      findFirst,
      findMany,
    },
    project: {
      findMany: findManyProjects,
    },
    $transaction: jest.fn(async (callback) =>
      callback({ diagram: { findFirst, updateMany } }),
    ),
  };
  const repository = new DiagramsRepository(prisma as unknown as PrismaService);

  beforeEach(() => {
    findFirst.mockReset();
    findMany.mockReset();
    findManyProjects.mockReset();
    updateMany.mockReset();
  });

  it('scopes private diagram lookup to the requesting workspace member', async () => {
    findFirst.mockResolvedValue(null);

    await repository.findByIdForUser('diagram-id', 'user-id');

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'diagram-id',
          project: {
            type: ProjectType.DIAGRAM,
            AND: [projectAccessWhere('user-id')],
          },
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
          project: {
            type: ProjectType.DIAGRAM,
            AND: [projectAccessWhere('user-id')],
          },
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
          project: { type: ProjectType.DIAGRAM },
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

  it('increments views only for a published DIAGRAM project', async () => {
    updateMany.mockResolvedValue({ count: 1 });
    findFirst.mockResolvedValue(null);

    await repository.findPublishedByPublicId('public-id', true);

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          publicId: 'public-id',
          publicationStatus: 'PUBLISHED',
          project: { type: ProjectType.DIAGRAM },
        },
      }),
    );
  });

  it('scopes project lists to DIAGRAM projects at the repository boundary', async () => {
    findMany.mockResolvedValue([]);

    await repository.findManyForProject('project-id');

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          projectId: 'project-id',
          project: { type: ProjectType.DIAGRAM },
        },
      }),
    );
  });

  it('scopes workspace publications to accessible DIAGRAM projects', async () => {
    findMany.mockResolvedValue([]);

    await repository.findPublishedForWorkspace('workspace-id', 'user-id');

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          publicationStatus: 'PUBLISHED',
          project: {
            workspaceId: 'workspace-id',
            type: ProjectType.DIAGRAM,
            AND: [projectAccessWhere('user-id')],
          },
        },
      }),
    );
  });

  it('loads all accessible project card summaries with one project query', async () => {
    findManyProjects.mockResolvedValue([
      {
        id: 'project-with-preview',
        _count: { diagrams: 2 },
        diagrams: [{ previewImage: 'data:image/png;base64,preview' }],
      },
      {
        id: 'empty-project',
        _count: { diagrams: 0 },
        diagrams: [],
      },
    ]);

    await expect(
      repository.findProjectCardSummaries('workspace-id', 'user-id'),
    ).resolves.toEqual([
      {
        projectId: 'project-with-preview',
        previewImage: 'data:image/png;base64,preview',
        itemCount: 2,
      },
      {
        projectId: 'empty-project',
        previewImage: null,
        itemCount: 0,
      },
    ]);

    expect(findManyProjects).toHaveBeenCalledTimes(1);
    expect(findManyProjects).toHaveBeenCalledWith({
      where: {
        workspaceId: 'workspace-id',
        type: ProjectType.DIAGRAM,
        AND: [projectAccessWhere('user-id')],
      },
      select: {
        id: true,
        _count: {
          select: {
            diagrams: true,
          },
        },
        diagrams: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 1,
          select: {
            previewImage: true,
          },
        },
      },
    });
  });
});

// updatedAt диаграммы — версия контента для optimistic lock: его двигают только правки автора.
describe('DiagramsRepository content version', () => {
  const update = jest.fn();
  const updateMany = jest.fn();
  const findFirst = jest.fn();
  const deleteMany = jest.fn();
  const transaction = {
    diagram: { update, updateMany, findFirst },
    diagramNode: { deleteMany },
    diagramEdge: { deleteMany },
  };
  const repository = new DiagramsRepository({
    ...transaction,
    $transaction: jest.fn(async (callback) => callback(transaction)),
  } as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    update.mockResolvedValue({});
    updateMany.mockResolvedValue({ count: 1 });
    findFirst.mockResolvedValue(null);
  });

  it('is not bumped implicitly by Prisma on every write', () => {
    const schema = readFileSync(
      resolve(__dirname, '../../../../prisma/models/diagrams.prisma'),
      'utf8',
    );
    const diagramModel = /^model Diagram \{[\s\S]*?^\}/m.exec(schema)?.[0];
    const updatedAtField = diagramModel
      ?.split('\n')
      .find((line) => /^\s*updatedAt\s/.test(line));

    expect(updatedAtField).toContain('@default(now())');
    expect(updatedAtField).not.toContain('@updatedAt');
  });

  it.each([
    ['publish', () => repository.publish('diagram-id', 'public-id')],
    ['unpublish', () => repository.unpublish('diagram-id')],
    [
      'publication settings',
      () =>
        repository.updatePublicationSettings('diagram-id', {
          showTitle: false,
        }),
    ],
  ])('stays unchanged after %s', async (_name, write) => {
    await write();

    expect(update.mock.calls[0][0].data).not.toHaveProperty('updatedAt');
  });

  it('stays unchanged after an anonymous view', async () => {
    await repository.findPublishedByPublicId('public-id', true);

    expect(updateMany.mock.calls[0][0].data).not.toHaveProperty('updatedAt');
  });

  it('moves forward on rename and content replacement', async () => {
    await repository.rename('diagram-id', 'New name');
    await repository.replaceContent('diagram-id', {
      expectedUpdatedAt: new Date('2026-07-25T12:00:00.000Z'),
      nodes: [],
      edges: [],
    });

    expect(update.mock.calls[0][0].data.updatedAt).toBeInstanceOf(Date);
    expect(updateMany.mock.calls[0][0].data.updatedAt).toBeInstanceOf(Date);
  });
});
