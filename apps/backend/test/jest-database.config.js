// Настраивает тесты, которые поднимают приложение с настоящей PostgreSQL.
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '\\.db-spec\\.ts$',
  transform: { '^.+\\.ts$': 'ts-jest' },
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/setup-database-env.ts'],
  testTimeout: 30_000,
};
