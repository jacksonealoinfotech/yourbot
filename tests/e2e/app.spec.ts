import { expect, test } from '@playwright/test';

/**
 * Smoke checks that need no backend. The full happy path (sign up -> add website -> progress ->
 * API key -> playground) runs against a real backend and is added with those features.
 */
test.describe('App shell', () => {
  test('sends signed-out visitors to sign in and keeps the requested route', async ({ page }) => {
    await page.goto('/account');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();

    await page.getByRole('link', { name: /create account/i }).click();
    await expect(page).toHaveURL(/\/register$/);
    await expect(page.getByRole('heading', { name: /create an account/i })).toBeVisible();
  });

  test('shows the not-found page for unknown routes', async ({ page }) => {
    await page.goto('/non-existent-route');
    await expect(page.getByRole('heading', { name: /page not found/i })).toBeVisible();
  });
});
