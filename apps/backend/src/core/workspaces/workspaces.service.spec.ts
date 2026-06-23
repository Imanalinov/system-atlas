// Проверяет бизнес-операции workspace и скрытие чужих workspace.
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { WorkspaceRole } from '../../../generated/prisma/enums';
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
      | 'isMember'
      | 'findMember'
      | 'findMembers'
      | 'updateMemberRole'
      | 'deleteMember'
    >
  >;

  beforeEach(() => {
    repository = {
      createForOwner: jest.fn(),
      findManyForUser: jest.fn(),
      findByIdForUser: jest.fn(),
      isMember: jest.fn(),
      findMember: jest.fn(),
      findMembers: jest.fn(),
      updateMemberRole: jest.fn(),
      deleteMember: jest.fn(),
    };

    service = new WorkspacesService(
      repository as unknown as WorkspacesRepository,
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

  it('asserts membership', async () => {
    repository.isMember.mockResolvedValue(true);

    await expect(
      service.assertMembership('workspace-id', 'user-id'),
    ).resolves.toBeUndefined();
  });

  it('hides workspace when membership is missing', async () => {
    repository.isMember.mockResolvedValue(false);

    await expect(
      service.assertMembership('workspace-id', 'user-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('allows one of the required roles', async () => {
    repository.findMember.mockResolvedValue({
      role: WorkspaceRole.ADMIN,
    } as never);

    await expect(
      service.assertAnyRole('workspace-id', 'user-id', [
        WorkspaceRole.OWNER,
        WorkspaceRole.ADMIN,
      ]),
    ).resolves.toBeUndefined();
  });

  it('hides workspace when role check has no membership', async () => {
    repository.findMember.mockResolvedValue(null);

    await expect(
      service.assertAnyRole('workspace-id', 'user-id', [WorkspaceRole.OWNER]),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects insufficient workspace role', async () => {
    repository.findMember.mockResolvedValue({
      role: WorkspaceRole.VIEWER,
    } as never);

    await expect(
      service.assertAnyRole('workspace-id', 'user-id', [WorkspaceRole.ADMIN]),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  describe('members management', () => {
    it('lists members after membership check (flattened)', async () => {
      repository.isMember.mockResolvedValue(true);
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
