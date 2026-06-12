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
    >
  >;

  beforeEach(() => {
    repository = {
      createForOwner: jest.fn(),
      findManyForUser: jest.fn(),
      findByIdForUser: jest.fn(),
      isMember: jest.fn(),
      findMember: jest.fn(),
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
});
