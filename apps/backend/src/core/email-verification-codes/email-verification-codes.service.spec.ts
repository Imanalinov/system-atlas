// Проверяет атомарное погашение и ограничение попыток одноразовых email-кодов.

import * as bcrypt from 'bcrypt';
import { EmailVerificationPurpose } from '../../../generated/prisma/enums';
import { EmailVerificationCodesRepository } from './email-verification-codes.repository';
import { EmailVerificationCodesService } from './email-verification-codes.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

describe('EmailVerificationCodesService', () => {
  let service: EmailVerificationCodesService;
  let repository: jest.Mocked<
    Pick<
      EmailVerificationCodesRepository,
      | 'findLatestActiveForUserPurpose'
      | 'incrementAttemptsIfActive'
      | 'consumeIfActive'
      | 'invalidateActiveForUserPurpose'
      | 'create'
    >
  >;

  beforeEach(() => {
    repository = {
      findLatestActiveForUserPurpose: jest.fn(),
      incrementAttemptsIfActive: jest.fn(),
      consumeIfActive: jest.fn(),
      invalidateActiveForUserPurpose: jest.fn(),
      create: jest.fn(),
    };
    service = new EmailVerificationCodesService(
      repository as unknown as EmailVerificationCodesRepository,
    );
    bcryptMock.compare.mockResolvedValue(true as never);
    bcryptMock.hash.mockResolvedValue('code-hash' as never);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('allows only one concurrent consumption of the same code', async () => {
    repository.findLatestActiveForUserPurpose.mockResolvedValue({
      id: 'code-id',
      codeHash: 'code-hash',
      attempts: 0,
    } as never);
    repository.consumeIfActive
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    const results = await Promise.all([
      service.verifyForUser({
        userId: 'user-id',
        purpose: EmailVerificationPurpose.PASSWORD_RESET,
        code: '123456',
      }),
      service.verifyForUser({
        userId: 'user-id',
        purpose: EmailVerificationPurpose.PASSWORD_RESET,
        code: '123456',
      }),
    ]);

    expect(results.sort()).toEqual([false, true]);
    expect(repository.consumeIfActive).toHaveBeenCalledTimes(2);
  });

  it('increments an invalid attempt only while the code is active', async () => {
    repository.findLatestActiveForUserPurpose.mockResolvedValue({
      id: 'code-id',
      codeHash: 'code-hash',
      attempts: 1,
    } as never);
    bcryptMock.compare.mockResolvedValue(false as never);

    await expect(
      service.verifyForUser({
        userId: 'user-id',
        purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
        code: '000000',
      }),
    ).resolves.toBe(false);

    expect(repository.incrementAttemptsIfActive).toHaveBeenCalledWith({
      id: 'code-id',
      now: expect.any(Date),
      maxAttempts: 5,
    });
    expect(repository.consumeIfActive).not.toHaveBeenCalled();
  });
});
