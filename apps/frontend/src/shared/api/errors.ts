// Отвечает за нормализацию ошибок REST API для UI-слоя.

import i18n from '@/shared/i18n';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export const getFriendlyErrorMessage = (error: unknown) => {
  if (error instanceof ApiError) {
    if (error.status === 403) return i18n.t('common:errors.forbidden');
    if (error.status === 404) return i18n.t('common:errors.notFound');
    if (error.status === 401) return i18n.t('common:errors.unauthorized');
    if (error.status === 409) return i18n.t('common:errors.conflict');
    return error.message;
  }

  if (error instanceof Error) return error.message;
  return i18n.t('common:errors.unknown');
};
