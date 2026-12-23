// Проверяет, что повторяются только временные сбои.

import { describe, expect, it } from 'vitest';
import { ApiError } from './errors';
import { shouldRetryQuery } from './queryRetry';

describe('shouldRetryQuery', () => {
  it.each([400, 401, 403, 404, 409])('does not retry status %s', (status) => {
    expect(shouldRetryQuery(0, new ApiError(status, 'error'))).toBe(false);
  });

  it.each([
    new ApiError(429, 'error'),
    new ApiError(503, 'error'),
    new TypeError('Failed to fetch'),
  ])('retries %s once', (error) => {
    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(1, error)).toBe(false);
  });
});
