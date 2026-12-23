// Проверяет основные действия редактора на настоящем canvas.
import { expect, type Page } from '@playwright/test';
import {
  blocks,
  connections,
  createPaymentDiagram,
  registerUser,
  savesAfter,
  test,
} from './app';

test.beforeEach(async ({ page }) => {
  await registerUser(page);
  await createPaymentDiagram(page);
});

// Линия тонкая, поэтому выбираем связь по её строке в панели слоёв.
async function selectFirstConnection(page: Page) {
  await page.getByRole('button', { name: 'Layers', exact: true }).click();
  await page
    .getByText('Connections', { exact: true })
    .locator('xpath=following::button[normalize-space()][1]')
    .click();
  await expect(page.getByLabel('Arrow label')).toBeVisible();
}

test('edits, copies, deletes and restores blocks', async ({ page }) => {
  const blockCount = await blocks(page).count();
  const connectionCount = await connections(page).count();
  const block = blocks(page).first();

  await test.step('geometry is applied by Enter and cancelled by Escape', async () => {
    await block.click();
    const x = page.getByLabel('X', { exact: true });
    await x.fill('64');
    await x.press('Enter');
    await expect(x).toHaveValue('64');
    await x.fill('999');
    await x.press('Escape');
    await expect(x).toHaveValue('64');
  });

  await test.step('delete removes the block with its connections and undo restores both', async () => {
    await block.click();
    await page.keyboard.press('Delete');
    await expect(blocks(page)).toHaveCount(blockCount - 1);
    expect(await connections(page).count()).toBeLessThan(connectionCount);

    await page.keyboard.press('ControlOrMeta+z');
    await expect(blocks(page)).toHaveCount(blockCount);
    await expect(connections(page)).toHaveCount(connectionCount);
  });

  await test.step('context menu duplicates a block', async () => {
    await savesAfter(page, async () => {
      await block.click({ button: 'right' });
      await page.getByRole('button', { name: 'Duplicate' }).click();
    });
    await expect(blocks(page)).toHaveCount(blockCount + 1);
  });

  await page.reload();
  await expect(blocks(page)).toHaveCount(blockCount + 1);
});

test('edits a connection', async ({ page }) => {
  await selectFirstConnection(page);

  await savesAfter(page, () =>
    page.getByLabel('Arrow label').fill('Edited connection'),
  );

  await page.reload();
  await expect(
    page
      .locator('.react-flow__edgelabel-renderer')
      .getByText('Edited connection'),
  ).toBeVisible();
});

test('bends a connection and removes the bend without deleting it', async ({
  page,
}) => {
  const connectionCount = await connections(page).count();
  const waypoints = page.locator('[data-edge-waypoint-index]');
  await selectFirstConnection(page);
  const waypointCount = await waypoints.count();

  // Ручек середины на одну больше, чем точек. Берём последнюю: начало связи может быть
  // за краем холста, а её конец виден целиком.
  const handle = page
    .getByRole('button', { name: 'Line point' })
    .nth(waypointCount);

  await savesAfter(page, async () => {
    await handle.hover();
    const box = await handle.boundingBox();
    if (!box) throw new Error('Connection handle is not visible');
    await page.mouse.down();
    await page.mouse.move(box.x + 80, box.y + 20, { steps: 5 });
    await page.mouse.up();
    await expect(waypoints).toHaveCount(waypointCount + 1);
  });

  await waypoints.last().click();
  await page.keyboard.press('Delete');
  await expect(waypoints).toHaveCount(waypointCount);
  await expect(connections(page)).toHaveCount(connectionCount);
});

test('aligns a group, places a frame and manages layers', async ({ page }) => {
  const nodes = page.locator('.react-flow__node');
  const nodeCount = await nodes.count();

  await test.step('group actions move the selected blocks', async () => {
    await blocks(page).nth(0).click();
    await blocks(page)
      .nth(1)
      .click({ modifiers: ['ControlOrMeta'] });
    await page.getByRole('button', { name: 'Left', exact: true }).click();
    const [first, second] = await Promise.all([
      blocks(page).nth(0).boundingBox(),
      blocks(page).nth(1).boundingBox(),
    ]);
    expect(first?.x).toBeCloseTo(second?.x ?? Number.NaN, 0);
    await page.keyboard.press('ControlOrMeta+z');
  });

  await test.step('frame tool places a frame with lanes', async () => {
    await page.keyboard.press('f');
    await page
      .locator('.react-flow__pane')
      .click({ position: { x: 40, y: 60 } });
    await expect(nodes).toHaveCount(nodeCount + 1);
    await page.getByLabel('Frame title').fill('Provider zone');
  });

  await savesAfter(page, async () => {
    await page.getByRole('button', { name: 'Layers', exact: true }).click();
    await page.getByRole('button', { name: 'Hide layer' }).first().click();
  });
  await page.reload();
  await expect(page.getByText('Provider zone').first()).toBeVisible();
});

test('plays the flow step by step', async ({ page }) => {
  await page.getByRole('button', { name: 'Steps', exact: true }).click();
  await page.getByRole('button', { name: 'Play flow' }).click();
  await expect(page.locator('.atlas-flow-edge-active')).toHaveCount(1);
  await expect(page.locator('.atlas-flow-node-dimmed').first()).toBeVisible();
  await page.getByRole('button', { name: 'Stop flow' }).click();
  await expect(page.locator('.atlas-flow-edge-active')).toHaveCount(0);
});

test('warns instead of overwriting changes from another tab', async ({
  page,
  context,
}) => {
  const secondTab = await context.newPage();
  await secondTab.goto(page.url());
  await blocks(secondTab).first().click();
  await savesAfter(secondTab, () =>
    secondTab.getByLabel('Block label').fill('Saved first'),
  );

  await blocks(page).first().click();
  await page.getByLabel('Block label').fill('Saved too late');

  await expect(page.getByRole('alert')).toContainText(
    'changed in another window',
  );
  await page.reload();
  await expect(blocks(page).getByText('Saved first')).toBeVisible();
});
