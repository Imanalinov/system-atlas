// Проверяет бизнес-операции workspace, матрицу прав и скрытие чужих workspace.
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  SecurityAuditAction,
  WorkspaceRole,
} from '../../../generated/prisma/enums';
import { SecurityAuditService } from '../security-audit/security-audit.service';
import { WorkspacesRepository } from './workspaces.repository';
import { WorkspacesService } from './workspaces.service';

describe('WorkspacesService', () => {
  let service: WorkspacesService;
  let repository: jest.Mocked<
    Pick<
      WorkspacesRepository,
      | 'createForOwner'
      | 'findManyForUser'
      | 'findByIdForUser'
      | 'findMember'
      | 'findMembers'
      | 'updateMemberRole'
      | 'deleteMember'
      | 'update'
      | 'delete'
      | 'countForUser'
    >
  >;
  let securityAuditService: jest.Mocked<
    Pick<SecurityAuditService, 'runWithAudit'>
  >;
  const transaction = { marker: 'transaction' };

  beforeEach(() => {
    repository = {
      createForOwner: jest.fn(),
      findManyForUser: jest.fn(),
      findByIdForUser: jest.fn(),
      findMember: jest.fn(),
      findMembers: jest.fn(),
      updateMemberRole: jest.fn(),
      deleteMember: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      countForUser: jest.fn(),
    };
    securityAuditService = {
      runWithAudit: jest.fn(async (_input, operation) =>
        operation(transaction as never),
      ) as never,
    };

    service = new WorkspacesService(
      repository as unknown as WorkspacesRepository,
      securityAuditService as unknown as SecurityAuditService,
    );
  });

  it('creates workspace with trimmed name for owner', async () => {
    const workspace = { id: 'workspace-id', name: 'Team' };
    repository.createForOwner.mockResolvedValue(workspace as never);

    await expect(
      service.create({ name: ' Team ' }, 'user-id'),
    ).resolves.toEqual(workspace);

    expect(repository.createForOwner).toHaveBeenCalledWith({
      name: 'Team',
      ownerId: 'user-id',
    });
  });

  it('returns workspace for member', async () => {
    const workspace = { id: 'workspace-id' };
    repository.findByIdForUser.mockResolvedValue(workspace as never);

    await expect(
      service.findByIdForUser('workspace-id', 'user-id'),
    ).resolves.toEqual(workspace);
  });

  it('hides missing or inaccessible workspace', async () => {
    repository.findByIdForUser.mockResolvedValue(null);

    await expect(
      service.findByIdForUser('workspace-id', 'user-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('asserts membership through the permissions matrix', async () => {
    repository.findMember.mockResolvedValue({
      role: WorkspaceRole.VIEWER,
    } as never);

    await expect(
      service.assertMembership('workspace-id', 'user-id'),
    ).resolves.toBe(WorkspaceRole.VIEWER);
  });

  it('hides workspace when membership is missing', async () => {
    repository.findMember.mockResolvedValue(null);

    await expect(
      service.assertMembership('workspace-id', 'user-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('allows action for a permitted role', async () => {
    repository.findMember.mockResolvedValue({
      role: WorkspaceRole.ADMIN,
    } as never);

    await expect(
      service.assertAction('workspace-id', 'user-id', 'createProject'),
    ).resolves.toBe(WorkspaceRole.ADMIN);
  });

  it('hides workspace when role check has no membership', async () => {
    repository.findMember.mockResolvedValue(null);

    await expect(
      service.assertAction('workspace-id', 'user-id', 'createProject'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects insufficient workspace role', async () => {
    repository.findMember.mockResolvedValue({
      role: WorkspaceRole.VIEWER,
    } as never);

    await expect(
      service.assertAction('workspace-id', 'user-id', 'createProject'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  describe('rename and delete', () => {
    it('renames workspace for OWNER or ADMIN with trimmed name', async () => {
      repository.findMember.mockResolvedValue({
        role: WorkspaceRole.ADMIN,
      } as never);
      repository.update.mockResolvedValue({
        id: 'workspace-id',
        name: 'Renamed',
      } as never);

      await expect(
        service.rename('workspace-id', { name: ' Renamed ' }, 'actor-id'),
      ).resolves.toEqual({
        id: 'workspace-id',
        name: 'Renamed',
        role: WorkspaceRole.ADMIN,
      });

      expect(repository.update).toHaveBeenCalledWith('workspace-id', {
        name: 'Renamed',
      });
    });

    it('forbids rename for MEMBER', async () => {
      repository.findMember.mockResolvedValue({
        role: WorkspaceRole.MEMBER,
      } as never);

      await expect(
        service.rename('workspace-id', { name: 'X' }, 'actor-id'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.update).not.toHaveBeenCalled();
    });

    it('deletes workspace for OWNER when it is not the last one', async () => {
      repository.findMember.mockResolvedValue({
        role: WorkspaceRole.OWNER,
      } as never);
      repository.countForUser.mockResolvedValue(2);

      await service.remove('workspace-id', 'actor-id');

      expect(repository.delete).toHaveBeenCalledWith('workspace-id');
    });

    it('forbids delete for ADMIN', async () => {
      repository.findMember.mockResolvedValue({
        role: WorkspaceRole.ADMIN,
      } as never);

      await expect(
        service.remove('workspace-id', 'actor-id'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.delete).not.toHaveBeenCalled();
    });

    it('rejects deleting the last workspace of the user', async () => {
      repository.findMember.mockResolvedValue({
        role: WorkspaceRole.OWNER,
      } as never);
      repository.countForUser.mockResolvedValue(1);

      await expect(
        service.remove('workspace-id', 'actor-id'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.delete).not.toHaveBeenCalled();
    });
  });

  describe('members management', () => {
    it('lists members after membership check (flattened)', async () => {
      repository.findMember.mockResolvedValue({
        role: WorkspaceRole.MEMBER,
      } as never);
      repository.findMembers.mockResolvedValue([
        {
          userId: 'u1',
          role: WorkspaceRole.MEMBER,
          createdAt: new Date('2026-01-01'),
          user: { id: 'u1', email: 'a@b.c', name: 'Jane' },
        },
      ] as never);

      await expect(
        service.findMembers('workspace-id', 'actor-id'),
      ).resolves.toEqual([
        {
          userId: 'u1',
          email: 'a@b.c',
          name: 'Jane',
          role: WorkspaceRole.MEMBER,
          createdAt: new Date('2026-01-01'),
        },
      ]);
    });

    it('records a role change without member identity data', async () => {
      repository.findMember
        .mockResolvedValueOnce({ role: WorkspaceRole.ADMIN } as never)
        .mockResolvedValueOnce({ role: WorkspaceRole.MEMBER } as never);

      await service.updateMemberRole(
        'workspace-id',
        'actor-id',
        'target-id',
        WorkspaceRole.VIEWER,
      );

      expect(securityAuditService.runWithAudit).toHaveBeenCalledWith(
        {
          actorId: 'actor-id',
          action: SecurityAuditAction.WORKSPACE_MEMBER_ROLE_CHANGED,
          workspaceId: 'workspace-id',
          resourceType: 'workspaceMember',
          resourceId: 'target-id',
          metadata: {
            previousRole: WorkspaceRole.MEMBER,
            nextRole: WorkspaceRole.VIEWER,
          },
        },
        expect.any(Function),
      );
    });

    it('records member removal after deletion succeeds', async () => {
      repository.findMember
        .mockResolvedValueOnce({ role: WorkspaceRole.OWNER } as never)
        .mockResolvedValueOnce({ role: WorkspaceRole.ADMIN } as never);

      await service.removeMember('workspace-id', 'actor-id', 'target-id');

      expect(repository.deleteMember).toHaveBeenCalledWith(
        'workspace-id',
        'target-id',
        transaction,
      );
      expect(securityAuditService.runWithAudit).toHaveBeenCalledWith(
        {
          actorId: 'actor-id',
          action: SecurityAuditAction.WORKSPACE_MEMBER_REMOVED,
          workspaceId: 'workspace-id',
          resourceType: 'workspaceMember',
          resourceId: 'target-id',
          metadata: { removedRole: WorkspaceRole.ADMIN },
        },
        expect.any(Function),
      );
    });

    it('updates member role for owner/admin', async () => {
      repository.findMember
        .mockResolvedValueOnce({ role: WorkspaceRole.ADMIN } as never) // actor
        .mockResolvedValueOnce({ role: WorkspaceRole.VIEWER } as never); // target

      await service.updateMemberRole(
        'workspace-id',
        'actor-id',
        'target-id',
        WorkspaceRole.MEMBER,
      );

      expect(repository.updateMemberRole).toHaveBeenCalledWith(
        'workspace-id',
        'target-id',
        WorkspaceRole.MEMBER,
        transaction,
      );
    });

    it('forbids assigning OWNER role', async () => {
      repository.findMember.mockResolvedValue({
        role: WorkspaceRole.OWNER,
      } as never);

      await expect(
        service.updateMemberRole(
          'workspace-id',
          'actor-id',
          'target-id',
          WorkspaceRole.OWNER,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.updateMemberRole).not.toHaveBeenCalled();
    });

    it('forbids removing the workspace owner', async () => {
      repository.findMember
        .mockResolvedValueOnce({ role: WorkspaceRole.OWNER } as never) // actor
        .mockResolvedValueOnce({ role: WorkspaceRole.OWNER } as never); // target

      await expect(
        service.removeMember('workspace-id', 'actor-id', 'owner-id'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.deleteMember).not.toHaveBeenCalled();
    });
  });
});
