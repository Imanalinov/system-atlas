// Подмодуль diagrams: Различает недоступную диаграмму и временный сбой загрузки.

import { ApiError } from '@/shared/api/errors';

export type LoadIssue = 'unavailable' | 'failed';

// 400 приходит на некорректный id в адресе: для пользователя такой диаграммы тоже нет.
const UNAVAILABLE_STATUSES = new Set([400, 403, 404]);

export const classifyLoadIssue = (error: unknown): LoadIssue =>
  error instanceof ApiError && UNAVAILABLE_STATUSES.has(error.status)
    ? 'unavailable'
    : 'failed';
