import { expect, test } from '@playwright/test';

/** Smoke checks that need no backend. The real-backend happy path is in happy-path.spec.ts. */
test.describe('App shell', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/v1/auth/session/refresh', (route) =>
      route.fulfill({ status: 401, json: {} }),
    );
  });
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

test('restores a protected URL, recovers from downtime and stays signed out after logout', async ({
  page,
}) => {
  const context = page.context();
  let rotating = false;
  let rotations = 0;
  let signedOut = false;
  await context.route('**/api/v1/auth/session/*', async (route) => {
    const request = route.request();
    expect(request.headers()['x-csrf']).toBe('1');
    expect(request.headers().authorization).toBeUndefined();
    expect(request.postData()).toBeNull();
    if (request.url().endsWith('/logout')) {
      signedOut = true;
      return route.fulfill({ status: 204 });
    }
    rotations++;
    if (signedOut) return route.fulfill({ status: 401, json: {} });
    if (rotations === 2) return route.fulfill({ status: 503, json: {} });
    expect(rotating).toBe(false);
    rotating = true;
    await new Promise((resolve) => setTimeout(resolve, 100));
    rotating = false;
    return route.fulfill({
      json: { access_token: 'mock-access', token_type: 'bearer', expires_in: 900 },
    });
  });
  await context.route('**/api/v1/users/me', async (route) => {
    expect(route.request().headers().authorization).toBe('Bearer mock-access');
    await route.fulfill({
      json: {
        id: 'owner',
        full_name: 'Test Owner',
        email: 'owner@example.com',
        role: 'user',
        is_active: true,
        is_verified: true,
        version: 1,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      },
    });
  });
  const menu = page.getByLabel('Open user account menu');
  await page.goto('/account?tab=profile#details');
  await expect(menu).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeVisible();
  expect(rotations).toBe(2);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(menu).toBeVisible();
  const other = await context.newPage();
  await Promise.all([other.goto('/account'), page.reload()]);
  await expect(other.getByLabel('Open user account menu')).toBeVisible();
  await expect(menu).toBeVisible();
  await expect(page).toHaveURL(/account\?tab=profile#details$/);
  expect(rotations).toBe(5);
  await menu.click();
  await page.getByText('Sign out', { exact: true }).click();
  await expect.poll(() => signedOut).toBe(true);
  await expect(other).toHaveURL(/\/login$/);
  await expect(page).toHaveURL(/\/login$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
  expect(rotations).toBe(6);
});
