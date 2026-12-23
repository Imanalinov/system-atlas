// Проверяет, что временный сбой загрузки не выдаётся за отсутствующую диаграмму.

import { describe, expect, it } from 'vitest';
import { ApiError } from '@/shared/api/errors';
import { classifyLoadIssue } from './loadIssue';

describe('classifyLoadIssue', () => {
  it.each([400, 403, 404])('treats status %s as unavailable', (status) => {
    expect(classifyLoadIssue(new ApiError(status, 'error'))).toBe(
      'unavailable',
    );
  });

  it.each([new ApiError(500, 'error'), new TypeError('Failed to fetch')])(
    'offers a retry for %s',
    (error) => {
      expect(classifyLoadIssue(error)).toBe('failed');
    },
  );
});
