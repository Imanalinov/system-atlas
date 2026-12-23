// Настраивает E2E: production-сборка frontend, настоящий backend и тестовая PostgreSQL.
import { defineConfig, devices } from '@playwright/test';

const BACKEND_PORT = 8078;
const FRONTEND_PORT = 4178;
const backendUrl = `http://localhost:${BACKEND_PORT}`;
const frontendUrl = `http://localhost:${FRONTEND_PORT}`;

const databaseUrl = process.env.TEST_DATABASE_URL;

if (!databaseUrl || !new URL(databaseUrl).pathname.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL must point to a database named "*_test"');
}

export default defineConfig({
  testDir: './e2e',
  outputDir: './node_modules/.e2e/results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [
        ['list'],
        ['html', { open: 'never', outputFolder: 'node_modules/.e2e/report' }],
      ]
    : 'list',
  use: {
    baseURL: frontendUrl,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Профиль выдаёт себя за Windows, а горячие клавиши зависят от настоящей платформы.
        userAgent: undefined,
        viewport: { width: 1440, height: 900 },
        // Локально можно взять установленный браузер: E2E_BROWSER_CHANNEL=chrome.
        channel: process.env.E2E_BROWSER_CHANNEL,
      },
    },
  ],
  webServer: [
    {
      name: 'backend',
      command: 'node dist/src/main.js',
      cwd: '../backend',
      url: `${backendUrl}/health/ready`,
      env: {
        NODE_ENV: 'test',
        PORT: String(BACKEND_PORT),
        DATABASE_URL: databaseUrl,
        JWT_SECRET: 'e2e-tests-secret-0123456789abcdef',
        CORS_ORIGIN: frontendUrl,
        // Код подтверждения приходит в ответе API: почта в тестах не нужна.
        EMAIL_DELIVERY_MODE: 'disabled',
        LOG_LEVEL: 'error',
        TRUST_PROXY_HOPS: '1',
      },
    },
    {
      name: 'frontend',
      command: [
        'pnpm exec vite build --outDir node_modules/.e2e/dist',
        `pnpm exec vite preview --outDir node_modules/.e2e/dist --port ${FRONTEND_PORT} --strictPort`,
      ].join(' && '),
      url: frontendUrl,
      env: { VITE_API_BASE_URL: backendUrl },
    },
  ],
});
