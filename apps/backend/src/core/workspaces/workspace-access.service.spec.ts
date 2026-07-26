// Проверяет workspace scope, членство и преобразование данных в access settings.

import { NotFoundException } from '@nestjs/common';
import {
  ProjectAccessMode,
  SecurityAuditAction,
  WorkspaceDefaultProjectAccess,
} from '../../../generated/prisma/enums';
import { SecurityAuditService } from '../security-audit/security-audit.service';
import { WorkspacesService } from './workspaces.service';
import { WorkspaceAccessRepository } from './workspace-access.repository';
import { WorkspaceAccessService } from './workspace-access.service';

describe('WorkspaceAccessService', () => {
  let service: WorkspaceAccessService;
  let repository: jest.Mocked<
    Pick<
      WorkspaceAccessRepository,
      | 'findOverview'
      | 'findGroup'
      | 'findProject'
      | 'addGroupMember'
      | 'addProjectMember'
      | 'addProjectGroup'
      | 'createGroup'
    >
  >;
  let workspacesService: jest.Mocked<
    Pick<WorkspacesService, 'assertAction' | 'findMember'>
  >;
  let securityAuditService: jest.Mocked<
    Pick<SecurityAuditService, 'runWithAudit'>
  >;
  const transaction = { marker: 'transaction' };

  beforeEach(() => {
    repository = {
      findOverview: jest.fn(),
      findGroup: jest.fn(),
      findProject: jest.fn(),
      addGroupMember: jest.fn(),
      addProjectMember: jest.fn(),
      addProjectGroup: jest.fn(),
      createGroup: jest.fn(),
    };
    workspacesService = {
      assertAction: jest.fn().mockResolvedValue(undefined as never),
      findMember: jest.fn(),
    };
    securityAuditService = {
      runWithAudit: jest.fn(async (_input, operation) =>
        operation(transaction as never),
      ) as never,
    };
    service = new WorkspaceAccessService(
      repository as unknown as WorkspaceAccessRepository,
      workspacesService as unknown as WorkspacesService,
      securityAuditService as unknown as SecurityAuditService,
    );
  });

  it('returns flattened groups and project grants in access overview', async () => {
    repository.findOverview.mockResolvedValue({
      defaultProjectAccess: WorkspaceDefaultProjectAccess.EXPLICIT,
      groups: [
        {
          id: 'group-id',
          name: 'Backend',
          members: [{ userId: 'member-id' }],
        },
      ],
      projects: [
        {
          id: 'project-id',
          name: 'Atlas',
          accessMode: ProjectAccessMode.RESTRICTED,
          memberAccesses: [{ userId: 'member-id' }],
          groupAccesses: [{ groupId: 'group-id' }],
        },
      ],
    } as never);

    await expect(
      service.findOverview('workspace-id', 'actor-id'),
    ).resolves.toEqual({
      defaultProjectAccess: WorkspaceDefaultProjectAccess.EXPLICIT,
      groups: [{ id: 'group-id', name: 'Backend', memberIds: ['member-id'] }],
      projects: [
        {
          id: 'project-id',
          name: 'Atlas',
          accessMode: ProjectAccessMode.RESTRICTED,
          directMemberIds: ['member-id'],
          groupIds: ['group-id'],
        },
      ],
    });
    expect(workspacesService.assertAction).toHaveBeenCalledWith(
      'workspace-id',
      'actor-id',
      'manageProjectAccess',
    );
  });

  it('rejects adding a non-member to a workspace group', async () => {
    repository.findGroup.mockResolvedValue({
      id: 'group-id',
      workspaceId: 'workspace-id',
    } as never);
    workspacesService.findMember.mockResolvedValue(null);

    await expect(
      service.addGroupMember(
        'workspace-id',
        'group-id',
        'outsider-id',
        'actor-id',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.addGroupMember).not.toHaveBeenCalled();
  });

  it('rejects a group grant from another workspace', async () => {
    repository.findProject.mockResolvedValue({
      id: 'project-id',
      workspaceId: 'workspace-id',
    } as never);
    repository.findGroup.mockResolvedValue({
      id: 'group-id',
      workspaceId: 'another-workspace',
    } as never);

    await expect(
      service.addProjectGroup('project-id', 'group-id', 'actor-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.addProjectGroup).not.toHaveBeenCalled();
  });

  it('creates an empty group with a trimmed name', async () => {
    repository.createGroup.mockResolvedValue({
      id: 'group-id',
      workspaceId: 'workspace-id',
      name: 'Backend',
    } as never);

    await expect(
      service.createGroup('workspace-id', 'actor-id', ' Backend '),
    ).resolves.toEqual(
      expect.objectContaining({
        id: 'group-id',
        name: 'Backend',
        memberIds: [],
      }),
    );
    expect(repository.createGroup).toHaveBeenCalledWith(
      'workspace-id',
      'Backend',
      transaction,
    );
    const auditInputFactory =
      securityAuditService.runWithAudit.mock.calls[0][0];
    expect(typeof auditInputFactory).toBe('function');
    expect(
      typeof auditInputFactory === 'function'
        ? auditInputFactory({
            id: 'group-id',
            workspaceId: 'workspace-id',
            name: 'Backend',
          } as never)
        : null,
    ).toEqual({
      actorId: 'actor-id',
      action: SecurityAuditAction.WORKSPACE_GROUP_CREATED,
      workspaceId: 'workspace-id',
      resourceType: 'workspaceGroup',
      resourceId: 'group-id',
      metadata: null,
    });
  });

  it('records a direct project grant without names or content', async () => {
    repository.findProject.mockResolvedValue({
      id: 'project-id',
      workspaceId: 'workspace-id',
    } as never);
    workspacesService.findMember.mockResolvedValue({
      role: 'MEMBER',
    } as never);

    await service.addProjectMember('project-id', 'member-id', 'actor-id');

    expect(securityAuditService.runWithAudit).toHaveBeenCalledWith(
      {
        actorId: 'actor-id',
        action: SecurityAuditAction.PROJECT_MEMBER_ACCESS_GRANTED,
        workspaceId: 'workspace-id',
        resourceType: 'project',
        resourceId: 'project-id',
        metadata: { memberId: 'member-id' },
      },
      expect.any(Function),
    );
  });
});
