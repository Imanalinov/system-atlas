// Главный сценарий: регистрация, диаграмма, публикация, встраивание и отзыв доступа.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect } from '@playwright/test';
import {
  blocks,
  createPaymentDiagram,
  registerUser,
  savesAfter,
  test,
} from './app';

// Чужой сайт на другом origin. Нужен настоящий сервер: подменённую через route страницу
// Chrome считает публичной и не разрешает ей открывать localhost.
async function startSite(html: string) {
  const server = createServer((_request, response) => {
    response.setHeader('Content-Type', 'text/html');
    response.end(html);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/`,
    close: () => server.close(),
  };
}

test('author publishes, updates and unpublishes a diagram', async ({
  page,
  browser,
  baseURL,
}) => {
  await registerUser(page);
  await createPaymentDiagram(page);

  await test.step('content survives a reload', async () => {
    const count = await blocks(page).count();
    await page.reload();
    await expect(blocks(page)).toHaveCount(count);
  });

  const share = page.getByRole('button', { name: 'Share' });
  const dialog = page.getByRole('dialog', { name: 'Publish diagram' });

  await share.click();
  await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
  const publicLink = await dialog
    .locator(`input[value^="${baseURL}/p/"]`)
    .inputValue();
  const embedCode = await dialog
    .locator('input[value^="<iframe"]')
    .inputValue();
  await page.keyboard.press('Escape');

  // Посетитель без сессии автора.
  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();

  await test.step('visitor opens the public link', async () => {
    await visitor.goto(publicLink);
    await expect(blocks(visitor).first()).toBeVisible();
    await expect(visitor.getByRole('button', { name: 'Share' })).toHaveCount(0);
  });

  await test.step('visitor sees the diagram embedded in another site', async () => {
    const site = await startSite(embedCode);
    const host = await visitorContext.newPage();
    await host.goto(site.url);
    await expect(
      host.frameLocator('iframe').locator('.react-flow__node').first(),
    ).toBeVisible();
    await host.close();
    site.close();
  });

  await test.step('visitor sees the update after the author saves', async () => {
    await blocks(page).first().click();
    await savesAfter(page, () =>
      page.getByLabel('Block label').fill('Updated by author'),
    );
    await visitor.reload();
    await expect(visitor.getByText('Updated by author')).toBeVisible();
  });

  await test.step('unpublish closes the public link', async () => {
    await share.click();
    await dialog.getByRole('button', { name: 'Unpublish' }).click();
    await expect(
      dialog.getByRole('button', { name: 'Publish', exact: true }),
    ).toBeVisible();
    await visitor.reload();
    await expect(visitor.getByText('Diagram unavailable')).toBeVisible();
  });
});
