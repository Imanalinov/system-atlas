// Общие действия пользователя для E2E-сценариев.
import { randomUUID } from 'node:crypto';
import { expect, test as base, type Page } from '@playwright/test';

const PASSWORD = 'Atlas123!';

// Каждый тест приходит со своего адреса, поэтому rate limit регистрации остаётся включён,
// но сценарии не мешают друг другу. Backend доверяет заголовку через TRUST_PROXY_HOPS.
export const test = base.extend({
  extraHTTPHeaders: async ({ extraHTTPHeaders }, provide) => {
    const octet = () => Math.floor(Math.random() * 256);
    await provide({
      ...extraHTTPHeaders,
      'X-Forwarded-For': `10.${octet()}.${octet()}.${octet()}`,
    });
  },
});

// Проходит регистрацию через интерфейс и останавливается в личном workspace.
export async function registerUser(page: Page) {
  const email = `e2e-${randomUUID()}@atlas.test`;

  await page.goto('/auth/register');
  await page.getByLabel('Name').fill('E2E User');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);

  const registered = page.waitForResponse('**/api/v1/auth/register');
  await page.locator('form').getByRole('button').click();
  const { verificationCode } = await (await registered).json();

  await expect(page).toHaveURL(/confirm-email/);
  await page.getByLabel('Code').fill(verificationCode.code);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/main\/workspaces\/.+\/projects/);
}

// Создаёт диаграмму и вставляет готовый payment flow через стартовую подсказку.
export async function createPaymentDiagram(page: Page) {
  await page.getByRole('button', { name: 'New diagram' }).first().click();
  await expect(page).toHaveURL(/\/diagrams\/editor\//);
  await page.getByRole('button', { name: 'Use a template' }).click();
  await page.getByRole('button', { name: /Card payment/ }).click();
  await expect(blocks(page).first()).toBeVisible();
  await expectSaved(page);
  // Вставленный шаблон выделен целиком: клик по фону снимает групповой выбор.
  await page.locator('.react-flow__pane').click({ position: { x: 24, y: 24 } });
}

export const blocks = (page: Page) =>
  page.locator('.react-flow__node-diagramNode');

export const connections = (page: Page) => page.locator('.react-flow__edge');

export const expectSaved = (page: Page) =>
  // Второй такой же текст — невидимое объявление для скринридера.
  expect(page.getByText('Saved', { exact: true }).first()).toBeVisible();

// Ждёт именно новое сохранение: прежний статус Saved виден ещё до правки.
export async function savesAfter(page: Page, action: () => Promise<void>) {
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'PUT' &&
      /\/api\/v1\/diagrams\/[^/]+$/.test(response.url()),
  );
  await action();
  expect((await saved).status()).toBe(200);
  await expectSaved(page);
}
