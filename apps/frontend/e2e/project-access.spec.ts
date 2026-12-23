// Проверяет, что правила доступа к проектам меняются через интерфейс и сохраняются.
import { expect } from '@playwright/test';
import { createPaymentDiagram, registerUser, test } from './app';

test('owner restricts projects and grants access to a group', async ({
  page,
}) => {
  await registerUser(page);
  const projectsUrl = page.url();
  await createPaymentDiagram(page);
  const settingsUrl = projectsUrl.replace(/projects$/, 'settings');

  await page.goto(`${settingsUrl}/groups`);
  await page.getByPlaceholder('Group name').fill('Payments team');
  await page.getByRole('button', { name: 'Create group' }).click();
  await expect(page.getByText('Payments team')).toBeVisible();

  await page.goto(`${settingsUrl}/project-access`);
  const workspaceRule = page.getByRole('button', {
    name: /Only selected people and groups can open projects by default/,
  });
  const projectRule = page.getByRole('button', {
    name: /Override the workspace rule for this project/,
  });
  const inheritedRule = page.getByRole('button', {
    name: /Same as workspace Currently/,
  });
  const groupAccess = page.getByRole('checkbox', { name: 'Payments team' });
  const confirmRestriction = page.getByRole('button', {
    name: 'Restrict access',
  });

  await test.step('restricting the workspace rule needs a confirmation', async () => {
    await expect(workspaceRule).toHaveAttribute('aria-pressed', 'false');
    await workspaceRule.click();
    await confirmRestriction.click();
    await expect(workspaceRule).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(/1 of 1 workspace members/)).toBeVisible();
  });

  await test.step('a group gets access to the restricted project', async () => {
    await expect(groupAccess).not.toBeChecked();
    await groupAccess.click();
    await expect(groupAccess).toBeChecked();
    await page.reload();
    await expect(groupAccess).toBeChecked();
  });

  await test.step('a project can override the workspace rule', async () => {
    await projectRule.click();
    await expect(projectRule).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(/Source: project rule/)).toBeVisible();
    await expect(groupAccess).toBeHidden();

    await inheritedRule.click();
    await confirmRestriction.click();
    await expect(inheritedRule).toHaveAttribute('aria-pressed', 'true');
    await expect(groupAccess).toBeChecked();
  });
});
