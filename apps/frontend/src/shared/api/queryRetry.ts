// Решает, стоит ли TanStack Query повторять неудачный запрос.

import { ApiError } from './errors';

const MAX_RETRIES = 1;
const TEMPORARY_CLIENT_STATUSES = new Set([408, 425, 429]);

// Отказ 4xx от повтора не изменится: «нет доступа» и «не найдено» показываем сразу.
export const shouldRetryQuery = (failureCount: number, error: unknown) => {
  if (failureCount >= MAX_RETRIES) return false;
  if (!(error instanceof ApiError)) return true;
  return error.status >= 500 || TEMPORARY_CLIENT_STATUSES.has(error.status);
};
