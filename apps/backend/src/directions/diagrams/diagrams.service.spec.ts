// Проверяет бизнес-операции диаграмм: доступ, optimistic locking и целостность контента.
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { WorkspaceRole } from '../../../generated/prisma/enums';
import { ProjectsService } from '../../core/projects/projects.service';
import { BlockPresetsService } from './block-presets/block-presets.service';
import { DiagramsRepository } from './diagrams.repository';
import { DiagramsService } from './diagrams.service';

const NODE_A = '018f0000-0000-7000-8000-00000000000a';
const NODE_B = '018f0000-0000-7000-8000-00000000000b';
const EDGE_1 = '018f0000-0000-7000-8000-0000000000e1';

const baseUpdateDto = {
  expectedUpdatedAt: '2026-07-01T10:00:00.000Z',
  nodes: [
    {
      id: NODE_A,
      type: 'service',
      title: 'A',
      positionX: 0,
      positionY: 0,
    },
    {
      id: NODE_B,
      type: 'service',
      title: 'B',
      positionX: 10,
      positionY: 10,
    },
  ],
  edges: [
    {
      id: EDGE_1,
      sourceNodeId: NODE_A,
      targetNodeId: NODE_B,
    },
  ],
};

describe('DiagramsService', () => {
  let service: DiagramsService;
  let repository: jest.Mocked<
    Pick<
      DiagramsRepository,
      | 'create'
      | 'findManyForProject'
      | 'findByIdForUser'
      | 'findAccessById'
      | 'replaceContent'
      | 'rename'
      | 'delete'
      | 'publish'
      | 'unpublish'
      | 'findPublishedByPublicId'
    >
  >;
  let projectsService: jest.Mocked<
    Pick<ProjectsService, 'assertAccess' | 'assertAction' | 'touch'>
  >;
  let blockPresetsService: jest.Mocked<
    Pick<BlockPresetsService, 'validateNodeFields'>
  >;

  const mockAccess = (role: WorkspaceRole | undefined) => {
    repository.findAccessById.mockResolvedValue(
      role
        ? ({
            id: 'diagram-id',
            projectId: 'project-id',
            updatedAt: new Date('2026-07-01T10:00:00.000Z'),
            workspaceId: 'workspace-id',
            role,
            publicationStatus: 'DRAFT',
            publicId: null,
            publishedAt: null,
          } as never)
        : null,
    );
  };

  beforeEach(() => {
    repository = {
      create: jest.fn(),
      findManyForProject: jest.fn(),
      findByIdForUser: jest.fn(),
      findAccessById: jest.fn(),
      replaceContent: jest.fn(),
      rename: jest.fn(),
      delete: jest.fn(),
      publish: jest.fn(),
      unpublish: jest.fn(),
      findPublishedByPublicId: jest.fn(),
    };
    projectsService = {
      assertAccess: jest.fn(),
      assertAction: jest.fn(),
      touch: jest.fn(),
    };
    blockPresetsService = {
      validateNodeFields: jest.fn(),
    };

    service = new DiagramsService(
      repository as unknown as DiagramsRepository,
      projectsService as unknown as ProjectsService,
      blockPresetsService as unknown as BlockPresetsService,
    );
  });

  it('creates diagram after editDiagrams permission check', async () => {
    const diagram = { id: 'diagram-id', name: 'System Map' };
    repository.create.mockResolvedValue(diagram as never);

    await expect(
      service.create(
        'project-id',
        { name: ' System Map ', description: ' MVP map ' },
        'user-id',
      ),
    ).resolves.toEqual(diagram);

    expect(projectsService.assertAction).toHaveBeenCalledWith(
      'project-id',
      'user-id',
      'editDiagrams',
    );
    expect(repository.create).toHaveBeenCalledWith({
      projectId: 'project-id',
      name: 'System Map',
      description: 'MVP map',
    });
    expect(projectsService.touch).toHaveBeenCalledWith('project-id');
  });

  it('lists the versioned payment flow pattern for editor insertion', () => {
    expect(service.listPatterns()).toEqual([
      expect.objectContaining({
        key: 'payment-flow',
        name: 'Card payment flow',
        version: 2,
        nodes: expect.arrayContaining([
          expect.objectContaining({ title: 'Payment API' }),
          expect.objectContaining({ title: '3DS / ACS' }),
        ]),
        edges: expect.arrayContaining([
          expect.objectContaining({ label: 'POST /payments' }),
          expect.objectContaining({
            label: 'Payment result',
            metadata: expect.objectContaining({ waypoints: expect.any(Array) }),
          }),
        ]),
      }),
    ]);
  });

  it('lists diagrams after project access check', async () => {
    const diagrams = [{ id: 'diagram-id' }];
    repository.findManyForProject.mockResolvedValue(diagrams as never);

    await expect(
      service.findManyForProject('project-id', 'user-id'),
    ).resolves.toEqual(diagrams);

    expect(projectsService.assertAccess).toHaveBeenCalledWith(
      'project-id',
      'user-id',
    );
  });

  it('returns diagram for workspace member', async () => {
    const diagram = { id: 'diagram-id' };
    repository.findByIdForUser.mockResolvedValue(diagram as never);

    await expect(
      service.findByIdForUser('diagram-id', 'user-id'),
    ).resolves.toEqual(diagram);
  });

  it('hides missing or inaccessible diagram', async () => {
    repository.findByIdForUser.mockResolvedValue(null);

    await expect(
      service.findByIdForUser('diagram-id', 'user-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('replaceContent', () => {
    it('replaces content with client ids and expected updatedAt', async () => {
      mockAccess(WorkspaceRole.MEMBER);
      repository.replaceContent.mockResolvedValue(true as never);
      repository.findByIdForUser.mockResolvedValue({
        id: 'diagram-id',
      } as never);

      await expect(
        service.replaceContent('diagram-id', baseUpdateDto as never, 'user-id'),
      ).resolves.toEqual({ id: 'diagram-id' });

      expect(blockPresetsService.validateNodeFields).toHaveBeenCalledWith(
        'workspace-id',
        expect.any(Array),
      );
      expect(repository.replaceContent).toHaveBeenCalledWith(
        'diagram-id',
        expect.objectContaining({
          expectedUpdatedAt: new Date('2026-07-01T10:00:00.000Z'),
          nodes: expect.arrayContaining([
            expect.objectContaining({ id: NODE_A }),
          ]),
        }),
      );
      expect(projectsService.touch).toHaveBeenCalledWith('project-id');
    });

    it('responds 409 when the diagram was modified concurrently', async () => {
      mockAccess(WorkspaceRole.MEMBER);
      repository.replaceContent.mockResolvedValue(false as never);

      await expect(
        service.replaceContent('diagram-id', baseUpdateDto as never, 'user-id'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(projectsService.touch).not.toHaveBeenCalled();
    });

    it('rejects edges referencing unknown nodes', async () => {
      mockAccess(WorkspaceRole.MEMBER);

      const dto = {
        ...baseUpdateDto,
        edges: [
          {
            id: EDGE_1,
            sourceNodeId: NODE_A,
            targetNodeId: '018f0000-0000-7000-8000-0000000000ff',
          },
        ],
      };

      await expect(
        service.replaceContent('diagram-id', dto as never, 'user-id'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.replaceContent).not.toHaveBeenCalled();
    });

    it('rejects duplicate node ids', async () => {
      mockAccess(WorkspaceRole.MEMBER);

      const dto = {
        ...baseUpdateDto,
        nodes: [baseUpdateDto.nodes[0], baseUpdateDto.nodes[0]],
        edges: [],
      };

      await expect(
        service.replaceContent('diagram-id', dto as never, 'user-id'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('forbids VIEWER from saving content', async () => {
      mockAccess(WorkspaceRole.VIEWER);

      await expect(
        service.replaceContent('diagram-id', baseUpdateDto as never, 'user-id'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('hides diagram from non-members', async () => {
      mockAccess(undefined);

      await expect(
        service.replaceContent('diagram-id', baseUpdateDto as never, 'user-id'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('remaining editor mutations', () => {
    it('renames after edit access check', async () => {
      mockAccess(WorkspaceRole.MEMBER);
      repository.rename.mockResolvedValue({ id: 'diagram-id' } as never);

      await service.rename('diagram-id', ' Renamed ', 'user-id');

      expect(repository.rename).toHaveBeenCalledWith('diagram-id', 'Renamed');
      expect(projectsService.touch).toHaveBeenCalledWith('project-id');
    });

    it('deletes after edit access check', async () => {
      mockAccess(WorkspaceRole.ADMIN);

      await service.remove('diagram-id', 'user-id');

      expect(repository.delete).toHaveBeenCalledWith('diagram-id');
      expect(projectsService.touch).toHaveBeenCalledWith('project-id');
    });

    it.each([
      ['rename', () => service.rename('diagram-id', 'Name', 'user-id')],
      ['delete', () => service.remove('diagram-id', 'user-id')],
      ['rotate', () => service.rotatePublicId('diagram-id', 'user-id')],
    ])('forbids VIEWER from %s', async (_operation, run) => {
      mockAccess(WorkspaceRole.VIEWER);

      await expect(run()).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('publication', () => {
    it('publishes after edit access and returns a random public id', async () => {
      mockAccess(WorkspaceRole.MEMBER);
      repository.publish.mockResolvedValue({
        publicationStatus: 'PUBLISHED',
        publicId: 'published-id',
        publishedAt: new Date(),
      } as never);

      const result = await service.publish('diagram-id', 'user-id');

      expect(result.publicationStatus).toBe('PUBLISHED');
      expect(result.publicId).toBe('published-id');
      expect(repository.publish).toHaveBeenCalledWith(
        'diagram-id',
        expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      );
      expect(projectsService.touch).toHaveBeenCalledWith('project-id');
    });

    it('unpublishes and invalidates the public id', async () => {
      mockAccess(WorkspaceRole.ADMIN);
      repository.unpublish.mockResolvedValue({
        publicationStatus: 'DRAFT',
        publicId: null,
        publishedAt: null,
      } as never);

      await expect(service.unpublish('diagram-id', 'user-id')).resolves.toEqual(
        expect.objectContaining({ publicationStatus: 'DRAFT', publicId: null }),
      );
      expect(repository.unpublish).toHaveBeenCalledWith('diagram-id');
    });

    it('returns only an actually published diagram for a valid public id', async () => {
      const publicId = 'a'.repeat(43);
      repository.findPublishedByPublicId.mockResolvedValue({
        name: 'Flow',
        description: 'Public description',
        projectId: 'private-project-id',
        previewImage: 'private-preview',
        createdAt: new Date('2026-01-01'),
        nodes: [
          {
            id: NODE_A,
            diagramId: 'private-diagram-id',
            presetId: null,
            type: 'service',
            title: 'API',
            description: null,
            positionX: 10,
            positionY: 20,
            metadata: {
              width: 240,
              fields: { provider: 'Acquirer' },
              internalComment: 'private',
            },
            createdAt: new Date('2026-01-01'),
            updatedAt: new Date('2026-01-02'),
            preset: { icon: 'Server', accent: 'blue' },
          },
        ],
        edges: [
          {
            id: EDGE_1,
            diagramId: 'private-diagram-id',
            sourceNodeId: NODE_A,
            targetNodeId: NODE_B,
            label: 'calls',
            metadata: {
              sourceHandle: 'right',
              markerEnd: 'arrowclosed',
              internalComment: 'private',
            },
            createdAt: new Date('2026-01-01'),
            updatedAt: new Date('2026-01-02'),
          },
        ],
      } as never);

      await expect(service.findPublished(publicId)).resolves.toEqual({
        name: 'Flow',
        description: 'Public description',
        nodes: [
          {
            id: NODE_A,
            presetId: null,
            presetIcon: 'Server',
            presetAccent: 'blue',
            type: 'service',
            title: 'API',
            description: null,
            positionX: 10,
            positionY: 20,
            metadata: {
              width: 240,
              fields: { provider: 'Acquirer' },
            },
          },
        ],
        edges: [
          {
            id: EDGE_1,
            sourceNodeId: NODE_A,
            targetNodeId: NODE_B,
            label: 'calls',
            metadata: {
              sourceHandle: 'right',
              markerEnd: 'arrowclosed',
            },
          },
        ],
      });
      expect(repository.findPublishedByPublicId).toHaveBeenCalledWith(publicId);
    });

    it('hides malformed public ids', async () => {
      await expect(service.findPublished('short')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.findPublishedByPublicId).not.toHaveBeenCalled();
    });
  });
});
