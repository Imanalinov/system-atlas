// Подмодуль diagrams: Проверяет бизнес-операции диаграмм: доступ, optimistic locking и целостность контента.
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ProjectType, WorkspaceRole } from '../../../../generated/prisma/enums';
import { ProjectsService } from '../../../core/projects/projects.service';
import { WorkspacesService } from '../../../core/workspaces/workspaces.service';
import { BlockPresetFieldsValidator } from '../block-presets/block-preset-fields.validator';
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
      | 'findProjectCardSummaries'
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
  let blockPresetFieldsValidator: jest.Mocked<
    Pick<BlockPresetFieldsValidator, 'validateNodeFields'>
  >;
  let workspacesService: jest.Mocked<
    Pick<WorkspacesService, 'assertMembership'>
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
      findProjectCardSummaries: jest.fn(),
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
    projectsService.assertAccess.mockResolvedValue({
      type: ProjectType.DIAGRAM,
    } as never);
    projectsService.assertAction.mockResolvedValue({
      type: ProjectType.DIAGRAM,
    } as never);
    blockPresetFieldsValidator = {
      validateNodeFields: jest.fn(),
    };
    workspacesService = {
      assertMembership: jest.fn(),
    };

    service = new DiagramsService(
      repository as unknown as DiagramsRepository,
      projectsService as unknown as ProjectsService,
      workspacesService as unknown as WorkspacesService,
      blockPresetFieldsValidator as unknown as BlockPresetFieldsValidator,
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

  it('loads all diagram card summaries after one workspace membership check', async () => {
    const summaries = [
      {
        projectId: 'project-id',
        previewImage: null,
        itemCount: 2,
      },
    ];
    repository.findProjectCardSummaries.mockResolvedValue(summaries);

    await expect(
      service.findProjectCardSummaries('workspace-id', 'user-id'),
    ).resolves.toEqual(summaries);

    expect(workspacesService.assertMembership).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
    );
    expect(repository.findProjectCardSummaries).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
    );
  });

  it.each([
    [
      'create',
      () => service.create('project-id', { name: 'System Map' }, 'user-id'),
    ],
    ['list', () => service.findManyForProject('project-id', 'user-id')],
  ])('hides diagrams %s for a non-DIAGRAM project', async (_name, run) => {
    projectsService.assertAction.mockResolvedValue({
      type: ProjectType.SYSTEM_MAP,
    } as never);
    projectsService.assertAccess.mockResolvedValue({
      type: ProjectType.SYSTEM_MAP,
    } as never);

    await expect(run()).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.create).not.toHaveBeenCalled();
    expect(repository.findManyForProject).not.toHaveBeenCalled();
    expect(projectsService.touch).not.toHaveBeenCalled();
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

      expect(
        blockPresetFieldsValidator.validateNodeFields,
      ).toHaveBeenCalledWith('workspace-id', expect.any(Array));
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
    ])('forbids VIEWER from %s', async (_operation, run) => {
      mockAccess(WorkspaceRole.VIEWER);

      await expect(run()).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
