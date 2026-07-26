// Проверяет access/type boundary и batch-card contract направления system-map.

import { NotFoundException } from '@nestjs/common';
import { ProjectType } from '../../../generated/prisma/enums';
import { ProjectsService } from '../../core/projects/projects.service';
import { SystemMapService } from './system-map.service';

describe('SystemMapService', () => {
  let service: SystemMapService;
  let projectsService: jest.Mocked<
    Pick<ProjectsService, 'assertAccess' | 'findManyForWorkspace'>
  >;

  beforeEach(() => {
    projectsService = {
      assertAccess: jest.fn(),
      findManyForWorkspace: jest.fn(),
    };
    service = new SystemMapService(
      projectsService as unknown as ProjectsService,
    );
  });

  it('returns content only for an accessible SYSTEM_MAP project', async () => {
    projectsService.assertAccess.mockResolvedValue({
      id: 'system-map-id',
      name: 'Platform',
      description: 'Canonical architecture',
      type: ProjectType.SYSTEM_MAP,
    } as never);

    await expect(
      service.findProject('system-map-id', 'user-id'),
    ).resolves.toEqual({
      projectId: 'system-map-id',
      name: 'Platform',
      description: 'Canonical architecture',
      status: 'ARCHITECTURE_PROBE',
    });
    expect(projectsService.assertAccess).toHaveBeenCalledWith(
      'system-map-id',
      'user-id',
    );
  });

  it('does not treat another project type as system-map content', async () => {
    projectsService.assertAccess.mockResolvedValue({
      id: 'diagram-id',
      type: ProjectType.DIAGRAM,
    } as never);

    await expect(
      service.findProject('diagram-id', 'user-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns card summaries only for accessible SYSTEM_MAP projects', async () => {
    projectsService.findManyForWorkspace.mockResolvedValue([
      { id: 'system-map-1', type: ProjectType.SYSTEM_MAP },
      { id: 'diagram-1', type: ProjectType.DIAGRAM },
      { id: 'system-map-2', type: ProjectType.SYSTEM_MAP },
    ] as never);

    await expect(
      service.findProjectCardSummaries('workspace-id', 'user-id'),
    ).resolves.toEqual([
      { projectId: 'system-map-1', itemCount: 0 },
      { projectId: 'system-map-2', itemCount: 0 },
    ]);
    expect(projectsService.findManyForWorkspace).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
    );
  });
});
