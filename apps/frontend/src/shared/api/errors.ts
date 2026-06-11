// Отвечает за нормализацию ошибок REST API для UI-слоя.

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
    if (error.status === 403) return 'Недостаточно прав для этого действия';
    if (error.status === 404) return 'Не найдено или нет доступа';
    if (error.status === 401) return 'Нужно войти в аккаунт';
    return error.message;
  }

  if (error instanceof Error) return error.message;
  return 'Что-то пошло не так';
};
