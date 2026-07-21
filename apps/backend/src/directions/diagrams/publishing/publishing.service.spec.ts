// Проверяет lifecycle публикации и allowlist публичной диаграммы.

import { NotFoundException } from '@nestjs/common';
import { ProjectsService } from '../../../core/projects/projects.service';
import { DiagramsRepository } from '../core/diagrams.repository';
import { DiagramsService } from '../core/diagrams.service';
import { PublishingService } from './publishing.service';

describe('PublishingService', () => {
  const repository = {
    publish: jest.fn(),
    unpublish: jest.fn(),
    findPublishedByPublicId: jest.fn(),
  };
  const diagramsService = {
    assertEditAccess: jest.fn(),
  };
  const projectsService = {
    touch: jest.fn(),
  };
  let service: PublishingService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PublishingService(
      repository as unknown as DiagramsRepository,
      diagramsService as unknown as DiagramsService,
      projectsService as unknown as ProjectsService,
    );
  });

  it('publishes after edit access and returns a random public id', async () => {
    diagramsService.assertEditAccess.mockResolvedValue({
      projectId: 'project-id',
      publicationStatus: 'DRAFT',
      publicId: null,
    });
    repository.publish.mockResolvedValue({
      publicationStatus: 'PUBLISHED',
      publicId: 'published-id',
      publishedAt: new Date(),
    });

    await service.publish('diagram-id', 'user-id');

    expect(repository.publish).toHaveBeenCalledWith(
      'diagram-id',
      expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    );
    expect(projectsService.touch).toHaveBeenCalledWith('project-id');
  });

  it('unpublishes and invalidates the public id', async () => {
    diagramsService.assertEditAccess.mockResolvedValue({
      projectId: 'project-id',
    });
    repository.unpublish.mockResolvedValue({
      publicationStatus: 'DRAFT',
      publicId: null,
      publishedAt: null,
    });

    await expect(service.unpublish('diagram-id', 'user-id')).resolves.toEqual(
      expect.objectContaining({ publicationStatus: 'DRAFT', publicId: null }),
    );
  });

  it('hides malformed public ids before repository access', async () => {
    await expect(service.findPublished('short')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(repository.findPublishedByPublicId).not.toHaveBeenCalled();
  });

  it('removes hidden nodes and their connections from the public response', async () => {
    repository.findPublishedByPublicId.mockResolvedValue({
      name: 'Published',
      description: null,
      nodes: [
        {
          id: 'visible',
          metadata: null,
          preset: null,
        },
        {
          id: 'hidden',
          metadata: { hidden: true },
          preset: null,
        },
        {
          id: 'hidden-child',
          metadata: { parentId: 'hidden' },
          preset: null,
        },
      ],
      edges: [
        {
          id: 'visible-edge',
          sourceNodeId: 'visible',
          targetNodeId: 'visible',
          metadata: null,
        },
        {
          id: 'attached-to-hidden',
          sourceNodeId: 'visible',
          targetNodeId: 'hidden',
          metadata: null,
        },
        {
          id: 'explicitly-hidden',
          sourceNodeId: 'visible',
          targetNodeId: 'visible',
          metadata: { hidden: true },
        },
        {
          id: 'attached-to-hidden-child',
          sourceNodeId: 'visible',
          targetNodeId: 'hidden-child',
          metadata: null,
        },
      ],
    } as never);

    const result = await service.findPublished('a'.repeat(43));

    expect(result.nodes.map((node) => node.id)).toEqual(['visible']);
    expect(result.edges.map((edge) => edge.id)).toEqual(['visible-edge']);
  });
});
