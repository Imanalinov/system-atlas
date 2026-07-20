// Подмодуль diagrams: Проверяет классификацию ошибок сохранения в actionable состояния редактора.

import { describe, expect, it } from 'vitest';
import { ApiError } from '@/shared/api/errors';
import { classifySaveIssue } from './saveIssue';

describe('classifySaveIssue', () => {
  it('различает конфликт и потерю доступа', () => {
    expect(classifySaveIssue(new ApiError(409, 'Conflict'))).toBe('conflict');
    expect(classifySaveIssue(new ApiError(403, 'Forbidden'))).toBe('access');
    expect(classifySaveIssue(new ApiError(404, 'Not found'))).toBe('access');
  });

  it('считает сетевые, rate limit и server errors временными', () => {
    expect(classifySaveIssue(new TypeError('Failed to fetch'))).toBe(
      'temporary',
    );
    expect(classifySaveIssue(new ApiError(429, 'Too many requests'))).toBe(
      'temporary',
    );
    expect(classifySaveIssue(new ApiError(503, 'Unavailable'))).toBe(
      'temporary',
    );
  });

  it('оставляет остальные ошибки как unknown', () => {
    expect(classifySaveIssue(new ApiError(400, 'Bad request'))).toBe('unknown');
  });
});
