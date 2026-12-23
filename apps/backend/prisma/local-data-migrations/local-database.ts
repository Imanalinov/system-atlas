// Не даёт локальным данным с известным паролем попасть в production или чужую базу.
const LOCAL_DATABASE_HOSTS = new Set(['127.0.0.1', 'localhost', 'postgres']);

export const LOCAL_ACCOUNT_PASSWORD = 'Atlas123!';

// Возвращает адрес базы, только если окружение локальное, а нужный набор данных назван явно.
export const requireLocalDatabase = (migrationName: string) => {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Local data migrations require NODE_ENV=development.');
  }

  if (process.env.LOCAL_DATA_MIGRATION !== migrationName) {
    throw new Error(`Set LOCAL_DATA_MIGRATION=${migrationName} explicitly.`);
  }

  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required.');
  }

  const databaseHost = new URL(databaseUrl).hostname;

  if (!LOCAL_DATABASE_HOSTS.has(databaseHost)) {
    throw new Error(
      `Refusing to seed non-local database host "${databaseHost}".`,
    );
  }

  return databaseUrl;
};
