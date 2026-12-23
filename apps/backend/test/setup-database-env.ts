// Готовит окружение тестов с базой и не даёт запустить их на рабочей базе.

const databaseUrl = process.env.TEST_DATABASE_URL;

if (!databaseUrl) {
  throw new Error('TEST_DATABASE_URL is required for database tests');
}
if (!new URL(databaseUrl).pathname.endsWith('_test')) {
  throw new Error('Database tests run only on a database named "*_test"');
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = databaseUrl;
process.env.JWT_SECRET = 'database-tests-secret-0123456789';
process.env.EMAIL_DELIVERY_MODE = 'disabled';
process.env.LOG_LEVEL = 'fatal';
// Каждый запрос приходит с отдельного адреса, поэтому rate limit не мешает сценариям.
process.env.TRUST_PROXY_HOPS = '1';
