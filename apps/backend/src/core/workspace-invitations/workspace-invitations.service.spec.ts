// Проверяет бизнес-операции приглашений в workspace: создание, принятие и отзыв.
import { BadRequestException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { WorkspaceRole } from '../../../generated/prisma/enums';
import { UsersService } from '../users/users.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { WorkspaceInvitationsRepository } from './workspace-invitations.repository';
import { WorkspaceInvitationsService } from './workspace-invitations.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

const INVITATION_ID = '018f0000-0000-7000-8000-0000000000aa';

describe('WorkspaceInvitationsService', () => {
  const now = new Date('2026-06-07T00:00:00.000Z');

  let service: WorkspaceInvitationsService;
  let repository: jest.Mocked<
    Pick<
      WorkspaceInvitationsRepository,
      | 'createReplacingPending'
      | 'findPendingForWorkspace'
      | 'findPendingById'
      | 'deletePending'
      | 'accept'
    >
  >;
  let workspacesService: jest.Mocked<Pick<WorkspacesService, 'assertAction'>>;
  let usersService: jest.Mocked<Pick<UsersService, 'findById'>>;

  beforeEach(() => {
    repository = {
      createReplacingPending: jest.fn(),
      findPendingForWorkspace: jest.fn(),
      findPendingById: jest.fn(),
      deletePending: jest.fn(),
      accept: jest.fn(),
    };
    workspacesService = {
      assertAction: jest.fn(),
    };
    usersService = {
      findById: jest.fn(),
    };

    service = new WorkspaceInvitationsService(
      repository as unknown as WorkspaceInvitationsRepository,
      workspacesService as unknown as WorkspacesService,
      usersService as unknown as UsersService,
    );

    bcryptMock.hash.mockResolvedValue('token-hash' as never);
    bcryptMock.compare.mockResolvedValue(true as never);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('creates invitation after manageInvitations permission check', async () => {
    const invitation = {
      id: INVITATION_ID,
      workspaceId: 'workspace-id',
      email: 'user@example.com',
      role: WorkspaceRole.MEMBER,
      expiresAt: now,
      acceptedAt: null,
      invitedById: 'owner-id',
      createdAt: now,
    };
    repository.createReplacingPending.mockResolvedValue(invitation);

    const created = await service.create(
      'workspace-id',
      { email: ' User@Example.com ', role: WorkspaceRole.MEMBER },
      'owner-id',
    );

    expect(created).toMatchObject({
      ...invitation,
      inviteToken: expect.any(String),
    });
    // Токен несёт id приглашения: accept находит запись без перебора.
    expect(created.inviteToken.startsWith(`${INVITATION_ID}.`)).toBe(true);

    expect(workspacesService.assertAction).toHaveBeenCalledWith(
      'workspace-id',
      'owner-id',
      'manageInvitations',
    );
    expect(repository.createReplacingPending).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: 'workspace-id',
        email: 'user@example.com',
        role: WorkspaceRole.MEMBER,
        tokenHash: 'token-hash',
        invitedById: 'owner-id',
      }),
    );
  });

  it('rejects owner invitations', async () => {
    await expect(
      service.create(
        'workspace-id',
        { email: 'user@example.com', role: WorkspaceRole.OWNER },
        'owner-id',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(repository.createReplacingPending).not.toHaveBeenCalled();
  });

  it('lists pending invitations after manageInvitations permission check', async () => {
    const invitations = [{ id: INVITATION_ID }];
    repository.findPendingForWorkspace.mockResolvedValue(invitations as never);

    await expect(
      service.findPendingForWorkspace('workspace-id', 'owner-id'),
    ).resolves.toEqual(invitations);

    expect(workspacesService.assertAction).toHaveBeenCalledWith(
      'workspace-id',
      'owner-id',
      'manageInvitations',
    );
  });

  it('accepts invitation by id-scoped token for matching user email', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-id',
      email: 'user@example.com',
    } as never);
    repository.findPendingById.mockResolvedValue({
      id: INVITATION_ID,
      workspaceId: 'workspace-id',
      email: 'user@example.com',
      role: WorkspaceRole.VIEWER,
      tokenHash: 'token-hash',
    } as never);
    repository.accept.mockResolvedValue({
      workspaceId: 'workspace-id',
      role: WorkspaceRole.VIEWER,
    } as never);

    await expect(
      service.accept({ token: `${INVITATION_ID}.secret` }, 'user-id'),
    ).resolves.toEqual({
      status: 'workspace_invitation_accepted',
      workspaceId: 'workspace-id',
      role: WorkspaceRole.VIEWER,
    });

    expect(repository.findPendingById).toHaveBeenCalledWith(INVITATION_ID);
    expect(repository.accept).toHaveBeenCalledWith(INVITATION_ID, 'user-id');
  });

  it('rejects invitation addressed to another email', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-id',
      email: 'someone-else@example.com',
    } as never);
    repository.findPendingById.mockResolvedValue({
      id: INVITATION_ID,
      email: 'user@example.com',
      tokenHash: 'token-hash',
    } as never);

    await expect(
      service.accept({ token: `${INVITATION_ID}.secret` }, 'user-id'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(repository.accept).not.toHaveBeenCalled();
  });

  it('rejects malformed invitation token', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-id',
      email: 'user@example.com',
    } as never);

    await expect(
      service.accept({ token: 'not-an-id.secret' }, 'user-id'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(repository.findPendingById).not.toHaveBeenCalled();
  });

  it('rejects invalid invitation secret', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-id',
      email: 'user@example.com',
    } as never);
    repository.findPendingById.mockResolvedValue({
      id: INVITATION_ID,
      email: 'user@example.com',
      tokenHash: 'token-hash',
    } as never);
    bcryptMock.compare.mockResolvedValue(false as never);

    await expect(
      service.accept({ token: `${INVITATION_ID}.wrong` }, 'user-id'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(repository.accept).not.toHaveBeenCalled();
  });

  it('revokes pending invitation after manageInvitations permission check', async () => {
    repository.deletePending.mockResolvedValue({ count: 1 } as never);

    await service.revoke('workspace-id', INVITATION_ID, 'owner-id');

    expect(workspacesService.assertAction).toHaveBeenCalledWith(
      'workspace-id',
      'owner-id',
      'manageInvitations',
    );
    expect(repository.deletePending).toHaveBeenCalledWith(
      INVITATION_ID,
      'workspace-id',
    );
  });

  it('responds 404 when revoking a missing invitation', async () => {
    repository.deletePending.mockResolvedValue({ count: 0 } as never);

    await expect(
      service.revoke('workspace-id', INVITATION_ID, 'owner-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
