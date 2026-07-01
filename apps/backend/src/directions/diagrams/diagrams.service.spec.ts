// Проверяет бизнес-операции диаграмм и доступ через project membership.
import { NotFoundException } from '@nestjs/common';
import { ProjectsService } from '../../core/projects/projects.service';
import { BlockPresetsService } from './block-presets/block-presets.service';
import { DiagramsRepository } from './diagrams.repository';
import { DiagramsService } from './diagrams.service';

describe('DiagramsService', () => {
  let service: DiagramsService;
  let repository: jest.Mocked<
    Pick<
      DiagramsRepository,
      'create' | 'findManyForProject' | 'findByIdForUser'
    >
  >;
  let projectsService: jest.Mocked<
    Pick<
      ProjectsService,
      | 'assertAccess'
      | 'assertCreateDiagramAccess'
      | 'findByIdForUser'
      | 'touch'
    >
  >;
  let blockPresetsService: jest.Mocked<
    Pick<BlockPresetsService, 'validateNodeFields'>
  >;

  beforeEach(() => {
    repository = {
      create: jest.fn(),
      findManyForProject: jest.fn(),
      findByIdForUser: jest.fn(),
    };
    projectsService = {
      assertAccess: jest.fn(),
      assertCreateDiagramAccess: jest.fn(),
      findByIdForUser: jest.fn(),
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

  it('creates diagram after project diagram-creation access check', async () => {
    const diagram = { id: 'diagram-id', name: 'System Map' };
    repository.create.mockResolvedValue(diagram as never);

    await expect(
      service.create(
        'project-id',
        { name: ' System Map ', description: ' MVP map ' },
        'user-id',
      ),
    ).resolves.toEqual(diagram);

    expect(projectsService.assertCreateDiagramAccess).toHaveBeenCalledWith(
      'project-id',
      'user-id',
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
});
