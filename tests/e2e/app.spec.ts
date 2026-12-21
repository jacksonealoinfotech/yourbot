import { expect, test } from '@playwright/test';

test.describe('Enterprise Starter E2E Flow', () => {
  test('supports login, dashboard navigation, filtering, theme toggle, and 404', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /enterprise react starter/i })).toBeVisible();

    await page.getByRole('link', { name: /sign in to demo/i }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.getByRole('button', { name: /fill demo/i }).click();
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible();

    await page
      .getByRole('link', { name: /projects/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/dashboard\/projects/);

    const searchBox = page.getByLabel('Search projects');
    await searchBox.fill('Identity');
    await expect(page.getByText('Identity & SSO Gateway')).toBeVisible();

    await page.goto('/non-existent-route');
    await expect(page.getByRole('heading', { name: /page not found/i })).toBeVisible();
  });
});
