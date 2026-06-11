// Проверяет бизнес-операции приглашений в workspace.
import { BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { WorkspaceRole } from '../../generated/prisma/enums';
import { UsersService } from '../core/users/users.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { WorkspaceInvitationsRepository } from './workspace-invitations.repository';
import { WorkspaceInvitationsService } from './workspace-invitations.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

describe('WorkspaceInvitationsService', () => {
  const now = new Date('2026-06-07T00:00:00.000Z');

  let service: WorkspaceInvitationsService;
  let repository: jest.Mocked<
    Pick<
      WorkspaceInvitationsRepository,
      'create' | 'findPendingForWorkspace' | 'findPendingForEmail' | 'accept'
    >
  >;
  let workspacesService: jest.Mocked<Pick<WorkspacesService, 'assertAnyRole'>>;
  let usersService: jest.Mocked<Pick<UsersService, 'findById'>>;

  beforeEach(() => {
    repository = {
      create: jest.fn(),
      findPendingForWorkspace: jest.fn(),
      findPendingForEmail: jest.fn(),
      accept: jest.fn(),
    };
    workspacesService = {
      assertAnyRole: jest.fn(),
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

  it('creates invitation after owner/admin role check', async () => {
    const invitation = {
      id: 'invitation-id',
      workspaceId: 'workspace-id',
      email: 'user@example.com',
      role: WorkspaceRole.MEMBER,
      expiresAt: now,
      acceptedAt: null,
      invitedById: 'owner-id',
      createdAt: now,
    };
    repository.create.mockResolvedValue(invitation);

    await expect(
      service.create(
        'workspace-id',
        { email: ' User@Example.com ', role: WorkspaceRole.MEMBER },
        'owner-id',
      ),
    ).resolves.toMatchObject({
      ...invitation,
      inviteToken: expect.any(String),
    });

    expect(workspacesService.assertAnyRole).toHaveBeenCalledWith(
      'workspace-id',
      'owner-id',
      [WorkspaceRole.OWNER, WorkspaceRole.ADMIN],
    );
    expect(repository.create).toHaveBeenCalledWith(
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

    expect(repository.create).not.toHaveBeenCalled();
  });

  it('lists pending invitations after owner/admin role check', async () => {
    const invitations = [{ id: 'invitation-id' }];
    repository.findPendingForWorkspace.mockResolvedValue(invitations as never);

    await expect(
      service.findPendingForWorkspace('workspace-id', 'owner-id'),
    ).resolves.toEqual(invitations);

    expect(workspacesService.assertAnyRole).toHaveBeenCalledWith(
      'workspace-id',
      'owner-id',
      [WorkspaceRole.OWNER, WorkspaceRole.ADMIN],
    );
  });

  it('accepts matching invitation for authenticated user email', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-id',
      email: 'user@example.com',
    } as never);
    repository.findPendingForEmail.mockResolvedValue([
      {
        id: 'invitation-id',
        workspaceId: 'workspace-id',
        role: WorkspaceRole.VIEWER,
        tokenHash: 'token-hash',
      },
    ] as never);
    repository.accept.mockResolvedValue({
      workspaceId: 'workspace-id',
      role: WorkspaceRole.VIEWER,
    } as never);

    await expect(
      service.accept({ token: 'valid-invite-token' }, 'user-id'),
    ).resolves.toEqual({
      status: 'workspace_invitation_accepted',
      workspaceId: 'workspace-id',
      role: WorkspaceRole.VIEWER,
    });

    expect(repository.findPendingForEmail).toHaveBeenCalledWith(
      'user@example.com',
    );
    expect(repository.accept).toHaveBeenCalledWith('invitation-id', 'user-id');
  });

  it('rejects invalid invitation token', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-id',
      email: 'user@example.com',
    } as never);
    repository.findPendingForEmail.mockResolvedValue([
      {
        id: 'invitation-id',
        tokenHash: 'token-hash',
      },
    ] as never);
    bcryptMock.compare.mockResolvedValue(false as never);

    await expect(
      service.accept({ token: 'invalid-invite-token' }, 'user-id'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(repository.accept).not.toHaveBeenCalled();
  });
});
