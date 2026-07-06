// Проверяет бизнес-операции проектов и доступ через матрицу прав workspace.
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ProjectType, WorkspaceRole } from '../../../generated/prisma/enums';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { ProjectsRepository } from './projects.repository';
import { ProjectsService } from './projects.service';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let repository: jest.Mocked<
    Pick<
      ProjectsRepository,
      | 'create'
      | 'countForWorkspace'
      | 'findManyForWorkspace'
      | 'findByIdForUser'
      | 'findByIdWithRole'
      | 'update'
      | 'delete'
    >
  >;
  let workspacesService: jest.Mocked<
    Pick<WorkspacesService, 'assertMembership' | 'assertAction'>
  >;

  beforeEach(() => {
    repository = {
      create: jest.fn(),
      countForWorkspace: jest.fn(),
      findManyForWorkspace: jest.fn(),
      findByIdForUser: jest.fn(),
      findByIdWithRole: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    workspacesService = {
      assertMembership: jest.fn(),
      assertAction: jest.fn(),
    };

    service = new ProjectsService(
      repository as unknown as ProjectsRepository,
      workspacesService as unknown as WorkspacesService,
    );
  });

  it('creates project after createProject permission check', async () => {
    const project = { id: 'project-id', name: 'Atlas' };
    repository.create.mockResolvedValue(project as never);

    await expect(
      service.create(
        'workspace-id',
        { name: ' Atlas ', description: ' MVP ' },
        'user-id',
      ),
    ).resolves.toEqual(project);

    expect(workspacesService.assertAction).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
      'createProject',
    );
    expect(repository.create).toHaveBeenCalledWith({
      workspaceId: 'workspace-id',
      type: ProjectType.DIAGRAM,
      name: 'Atlas',
      description: 'MVP',
      createdById: 'user-id',
    });
  });

  it('generates default "Unnamed N" name when name is omitted', async () => {
    const project = { id: 'project-id', name: 'Unnamed 3' };
    repository.countForWorkspace.mockResolvedValue(2);
    repository.create.mockResolvedValue(project as never);

    await expect(
      service.create('workspace-id', {}, 'user-id'),
    ).resolves.toEqual(project);

    expect(repository.countForWorkspace).toHaveBeenCalledWith('workspace-id');
    expect(repository.create).toHaveBeenCalledWith({
      workspaceId: 'workspace-id',
      type: ProjectType.DIAGRAM,
      name: 'Unnamed 3',
      description: undefined,
      createdById: 'user-id',
    });
  });

  it('updates project after updateProject permission check (single query)', async () => {
    repository.findByIdWithRole.mockResolvedValue({
      id: 'project-id',
      workspaceId: 'workspace-id',
      role: WorkspaceRole.ADMIN,
    } as never);
    const updated = { id: 'project-id', name: 'Renamed' };
    repository.update.mockResolvedValue(updated as never);

    await expect(
      service.update('project-id', { name: ' Renamed ', description: ' D ' }, 'user-id'),
    ).resolves.toEqual(updated);

    expect(repository.findByIdWithRole).toHaveBeenCalledWith(
      'project-id',
      'user-id',
    );
    expect(repository.update).toHaveBeenCalledWith('project-id', {
      name: 'Renamed',
      description: 'D',
    });
  });

  it('forbids update for MEMBER role', async () => {
    repository.findByIdWithRole.mockResolvedValue({
      id: 'project-id',
      workspaceId: 'workspace-id',
      role: WorkspaceRole.MEMBER,
    } as never);

    await expect(
      service.update('project-id', { name: 'X' }, 'user-id'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('deletes project after deleteProject permission check', async () => {
    repository.findByIdWithRole.mockResolvedValue({
      id: 'project-id',
      workspaceId: 'workspace-id',
      role: WorkspaceRole.OWNER,
    } as never);

    await service.remove('project-id', 'user-id');

    expect(repository.delete).toHaveBeenCalledWith('project-id');
  });

  it('lists projects after workspace membership check', async () => {
    const projects = [{ id: 'project-id' }];
    repository.findManyForWorkspace.mockResolvedValue(projects as never);

    await expect(
      service.findManyForWorkspace('workspace-id', 'user-id'),
    ).resolves.toEqual(projects);

    expect(workspacesService.assertMembership).toHaveBeenCalledWith(
      'workspace-id',
      'user-id',
    );
  });

  it('returns project for workspace member', async () => {
    const project = { id: 'project-id' };
    repository.findByIdForUser.mockResolvedValue(project as never);

    await expect(
      service.findByIdForUser('project-id', 'user-id'),
    ).resolves.toEqual(project);
  });

  it('hides missing or inaccessible project', async () => {
    repository.findByIdForUser.mockResolvedValue(null);

    await expect(
      service.findByIdForUser('project-id', 'user-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('allows MEMBER to pass editDiagrams action check', async () => {
    repository.findByIdWithRole.mockResolvedValue({
      id: 'project-id',
      workspaceId: 'workspace-id',
      role: WorkspaceRole.MEMBER,
    } as never);

    await expect(
      service.assertAction('project-id', 'user-id', 'editDiagrams'),
    ).resolves.toMatchObject({ id: 'project-id' });
  });

  it('hides project from non-members in action check', async () => {
    repository.findByIdWithRole.mockResolvedValue(null);

    await expect(
      service.assertAction('project-id', 'user-id', 'editDiagrams'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
