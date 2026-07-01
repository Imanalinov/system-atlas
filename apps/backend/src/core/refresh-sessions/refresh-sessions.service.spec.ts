// Проверяет single-use ротацию refresh token и отзыв token family при повторном использовании.

import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { RefreshSessionsRepository } from './refresh-sessions.repository';
import { RefreshSessionsService } from './refresh-sessions.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

describe('RefreshSessionsService', () => {
  let service: RefreshSessionsService;
  let repository: jest.Mocked<
    Pick<
      RefreshSessionsRepository,
      | 'create'
      | 'findById'
      | 'rotateIfActive'
      | 'revokeIfActive'
      | 'revokeActiveFamily'
      | 'revokeAllActiveForUser'
    >
  >;

  const activeSession = {
    id: '11111111-1111-4111-8111-111111111111',
    userId: 'user-id',
    familyId: '22222222-2222-4222-8222-222222222222',
    tokenHash: 'token-hash',
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
    user: {
      id: 'user-id',
      email: 'user@example.com',
    },
  };

  beforeEach(() => {
    repository = {
      create: jest.fn(),
      findById: jest.fn(),
      rotateIfActive: jest.fn(),
      revokeIfActive: jest.fn(),
      revokeActiveFamily: jest.fn(),
      revokeAllActiveForUser: jest.fn(),
    };
    service = new RefreshSessionsService(
      repository as unknown as RefreshSessionsRepository,
    );
    bcryptMock.compare.mockResolvedValue(true as never);
    bcryptMock.hash.mockResolvedValue('next-token-hash' as never);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('allows only one concurrent rotation of the same session', async () => {
    repository.findById.mockResolvedValue(activeSession as never);
    repository.rotateIfActive
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    const results = await Promise.allSettled([
      service.rotate(`${activeSession.id}.secret`),
      service.rotate(`${activeSession.id}.secret`),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);
    expect(repository.revokeActiveFamily).toHaveBeenCalledWith(
      activeSession.familyId,
      expect.any(Date),
    );
  });

  it('revokes the active family when a replaced token is reused', async () => {
    repository.findById.mockResolvedValue({
      ...activeSession,
      revokedAt: new Date(),
    } as never);

    await expect(
      service.rotate(`${activeSession.id}.secret`),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(repository.rotateIfActive).not.toHaveBeenCalled();
    expect(repository.revokeActiveFamily).toHaveBeenCalledWith(
      activeSession.familyId,
      expect.any(Date),
    );
  });

  it('rejects a token with extra segments before querying storage', async () => {
    await expect(
      service.rotate(`${activeSession.id}.secret.extra`),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(repository.findById).not.toHaveBeenCalled();
  });
});
