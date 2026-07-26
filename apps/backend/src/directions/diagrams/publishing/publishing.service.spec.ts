// Проверяет lifecycle публикации и allowlist публичной диаграммы.

import { NotFoundException } from '@nestjs/common';
import { SecurityAuditAction } from '../../../../generated/prisma/enums';
import { ProjectsService } from '../../../core/projects/projects.service';
import { SecurityAuditService } from '../../../core/security-audit/security-audit.service';
import { WorkspacesService } from '../../../core/workspaces/workspaces.service';
import { DiagramsRepository } from '../core/diagrams.repository';
import { DiagramsService } from '../core/diagrams.service';
import { PublishingService } from './publishing.service';

describe('PublishingService', () => {
  const repository = {
    publish: jest.fn(),
    unpublish: jest.fn(),
    updatePublicationSettings: jest.fn(),
    findPublishedByPublicId: jest.fn(),
    findPublishedForWorkspace: jest.fn(),
  };
  const diagramsService = {
    assertEditAccess: jest.fn(),
  };
  const projectsService = {
    touch: jest.fn(),
  };
  const workspacesService = {
    assertMembership: jest.fn(),
  };
  const securityAuditService = {
    runWithAudit: jest.fn(
      async (_input: unknown, operation: (transaction: object) => unknown) =>
        operation({ marker: 'transaction' }),
    ),
  };
  let service: PublishingService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PublishingService(
      repository as unknown as DiagramsRepository,
      diagramsService as unknown as DiagramsService,
      projectsService as unknown as ProjectsService,
      workspacesService as unknown as WorkspacesService,
      securityAuditService as unknown as SecurityAuditService,
    );
  });

  it('publishes after edit access and returns a random public id', async () => {
    diagramsService.assertEditAccess.mockResolvedValue({
      projectId: 'project-id',
      workspaceId: 'workspace-id',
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
      { marker: 'transaction' },
    );
    expect(projectsService.touch).toHaveBeenCalledWith('project-id', {
      marker: 'transaction',
    });
    expect(securityAuditService.runWithAudit).toHaveBeenCalledWith(
      {
        actorId: 'user-id',
        action: SecurityAuditAction.DIAGRAM_PUBLISHED,
        workspaceId: 'workspace-id',
        resourceType: 'diagram',
        resourceId: 'diagram-id',
        metadata: null,
      },
      expect.any(Function),
    );
  });

  it('unpublishes and invalidates the public id', async () => {
    diagramsService.assertEditAccess.mockResolvedValue({
      projectId: 'project-id',
      workspaceId: 'workspace-id',
    });
    repository.unpublish.mockResolvedValue({
      publicationStatus: 'DRAFT',
      publicId: null,
      publishedAt: null,
    });

    await expect(service.unpublish('diagram-id', 'user-id')).resolves.toEqual(
      expect.objectContaining({ publicationStatus: 'DRAFT', publicId: null }),
    );
    expect(securityAuditService.runWithAudit).toHaveBeenCalledWith(
      {
        actorId: 'user-id',
        action: SecurityAuditAction.DIAGRAM_UNPUBLISHED,
        workspaceId: 'workspace-id',
        resourceType: 'diagram',
        resourceId: 'diagram-id',
        metadata: null,
      },
      expect.any(Function),
    );
  });

  it('records public id rotation without storing the public id', async () => {
    diagramsService.assertEditAccess.mockResolvedValue({
      projectId: 'project-id',
      workspaceId: 'workspace-id',
    });
    repository.publish.mockResolvedValue({
      publicationStatus: 'PUBLISHED',
      publicId: 'new-public-id',
      publishedAt: new Date(),
    });

    await service.rotatePublicId('diagram-id', 'user-id');

    expect(securityAuditService.runWithAudit).toHaveBeenCalledWith(
      {
        actorId: 'user-id',
        action: SecurityAuditAction.DIAGRAM_PUBLIC_ID_ROTATED,
        workspaceId: 'workspace-id',
        resourceType: 'diagram',
        resourceId: 'diagram-id',
        metadata: null,
      },
      expect.any(Function),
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
      publicShowTitle: true,
      publicAllowPanZoom: true,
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
    expect(result).toMatchObject({ showTitle: true, allowPanZoom: true });
    expect(repository.findPublishedByPublicId).toHaveBeenCalledWith(
      'a'.repeat(43),
      true,
    );
  });

  it('updates public display settings after edit access check', async () => {
    diagramsService.assertEditAccess.mockResolvedValue({
      projectId: 'project',
    });
    repository.updatePublicationSettings.mockResolvedValue({
      publicationStatus: 'PUBLISHED',
      publicId: 'public-id',
      publishedAt: new Date(),
      publicShowTitle: false,
      publicAllowPanZoom: false,
      viewCount: 3,
      lastViewedAt: new Date(),
    });

    await expect(
      service.updateSettings('diagram-id', 'user-id', {
        showTitle: false,
        allowPanZoom: false,
      }),
    ).resolves.toMatchObject({
      showTitle: false,
      allowPanZoom: false,
      viewCount: 3,
    });
  });

  it('does not record an author iframe preview as a view', async () => {
    repository.findPublishedByPublicId.mockResolvedValue({
      name: 'Preview',
      description: null,
      publicShowTitle: true,
      publicAllowPanZoom: true,
      nodes: [],
      edges: [],
    });

    await service.findPublished('a'.repeat(43), false);

    expect(repository.findPublishedByPublicId).toHaveBeenCalledWith(
      'a'.repeat(43),
      false,
    );
  });

  it('lists published diagrams for workspace members', async () => {
    repository.findPublishedForWorkspace.mockResolvedValue([
      {
        id: 'diagram-id',
        projectId: 'project-id',
        name: 'Payment flow',
        project: { name: 'Docs' },
        publicationStatus: 'PUBLISHED',
        publicId: 'public-id',
        publishedAt: new Date(),
        publicShowTitle: true,
        publicAllowPanZoom: true,
        viewCount: 12,
        lastViewedAt: null,
      },
    ]);

    await expect(
      service.findPublishedForWorkspace('workspace-id', 'user-id'),
    ).resolves.toEqual([
      expect.objectContaining({
        id: 'diagram-id',
        projectName: 'Docs',
        viewCount: 12,
      }),
    ]);
    expect(workspacesService.assertMembership).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
    );
  });
});
