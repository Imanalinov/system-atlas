// Подмодуль diagrams: Классифицирует ошибки сохранения для retry/reload/leave действий редактора.

import { ApiError } from '@/shared/api/errors';

export type SaveIssueKind = 'temporary' | 'conflict' | 'access' | 'unknown';

export type SaveIssue = {
  kind: SaveIssueKind;
  message: string;
};

export const classifySaveIssue = (error: unknown): SaveIssueKind => {
  if (error instanceof ApiError) {
    if (error.status === 409) return 'conflict';
    if (error.status === 401 || error.status === 403 || error.status === 404)
      return 'access';
    if (
      error.status === 408 ||
      error.status === 425 ||
      error.status === 429 ||
      error.status >= 500
    ) {
      return 'temporary';
    }
  }

  return error instanceof TypeError ? 'temporary' : 'unknown';
};
