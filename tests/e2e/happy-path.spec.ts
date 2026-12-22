import { expect, type Page, test } from '@playwright/test';

/**
 * The product's happy path against a real backend:
 * sign up -> add website -> see indexing progress -> create an API key -> playground answer.
 *
 * It needs the backend running with its worker, Redis and vector store, this app's origin
 * (http://localhost:4173 for `npm run test:e2e`) in the backend's ALLOWED_CORS_ORIGINS, and a
 * small public website for the backend to crawl:
 *
 *   E2E_SITE_URL=https://your-small-site.example npm run test:e2e
 *
 * Without E2E_SITE_URL the test is skipped. It signs up a new account each run
 * (e2e-<timestamp>@example.com) and deletes the website it added at the end.
 */
const SITE_URL = process.env.E2E_SITE_URL;
/** Indexing a real site takes about 20 seconds per 15 pages; keep the crawl small. */
const INDEXING_TIMEOUT_MS = Number(process.env.E2E_INDEXING_TIMEOUT_MS ?? 8 * 60_000);
const ANSWER_TIMEOUT_MS = 120_000;

async function findDialog(page: Page, title: RegExp) {
  const heading = page.locator('.ant-modal-title', { hasText: title });
  await expect(heading).toBeVisible();
  return page.getByRole('dialog').filter({ has: heading });
}

/** Opens a website tab, through the overflow ("…") menu when it does not fit the width. */
async function openTab(page: Page, name: RegExp | string) {
  const tab = page.getByRole('tab', { name });
  if (await tab.isVisible()) {
    await tab.click();
    return;
  }
  await page.locator('.ant-tabs-nav-more').click();
  await page.getByRole('option', { name }).click();
}

test.describe('Happy path (real backend)', () => {
  test.skip(!SITE_URL, 'Set E2E_SITE_URL (and run the backend) to run the happy path.');
  test.setTimeout(INDEXING_TIMEOUT_MS + 5 * 60_000);

  test('sign up, add a website, watch it index, create a key and get an answer', async ({
    page,
  }) => {
    const email = `e2e-${Date.now()}@example.com`;
    const password = 'E2e-Happy-Path-9!';

    await test.step('sign up', async () => {
      await page.goto('/register');
      await page.getByLabel('Full name').fill('E2E Owner');
      await page.getByLabel('Email address').fill(email);
      await page.getByRole('textbox', { name: 'Password', exact: true }).fill(password);
      await page.getByLabel('Confirm password').fill(password);
      await page.getByRole('button', { name: 'Create account' }).click();
      await expect(page).toHaveURL(/\/websites$/);
    });

    await test.step('add the website', async () => {
      await page
        .getByRole('button', { name: /add website/i })
        .first()
        .click();
      await page.getByLabel('Website address').fill(SITE_URL ?? '');
      await page.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E site');
      await page.getByRole('button', { name: 'Add website' }).click();
      // A new website opens on its Indexing tab.
      await expect(page).toHaveURL(/\/websites\/[0-9a-f-]+\/indexing$/);
    });

    await test.step('see live indexing progress until the chatbot is ready', async () => {
      await expect(page.getByRole('progressbar', { name: 'Indexing progress' })).toBeVisible({
        timeout: 60_000,
      });
      // Pushed over the realtime socket: no reload in between (a reload would sign out).
      await expect(page.getByText(/^(Ready|Partially ready)$/).first()).toBeVisible({
        timeout: INDEXING_TIMEOUT_MS,
      });
    });

    await test.step('create an API key and see it once', async () => {
      await openTab(page, /api keys/i);
      // The header and the empty list both offer it.
      await page.getByRole('button', { name: 'Create API key' }).first().click();
      const form = await findDialog(page, /create an api key/i);
      await form.getByRole('button', { name: 'Create key' }).click();

      const secret = await findDialog(page, /your api key is ready/i);
      await expect(secret.getByText(/data-api-key=/)).toBeVisible();
      await secret.getByText('I have saved the key somewhere safe').click();
      await secret.getByRole('button', { name: 'Done' }).click();
      await expect(
        page.locator('.ant-modal-title', { hasText: /your api key is ready/i }),
      ).toHaveCount(0);
      await expect(page.getByText('Active', { exact: true }).first()).toBeVisible();
    });

    await test.step('ask the playground and get a streamed answer', async () => {
      await openTab(page, 'Playground');
      await page.getByLabel('Your question').fill('What is this website about?');
      await page.getByRole('button', { name: /send/i }).click();
      const conversation = page.getByRole('list', { name: 'Conversation' });
      await expect(conversation).toContainText('What is this website about?');
      await expect(page.getByText('Answer received.')).toBeAttached({ timeout: ANSWER_TIMEOUT_MS });
      await expect(page.getByText('The answer failed.')).toHaveCount(0);
    });

    await test.step('clean up: delete the website', async () => {
      await openTab(page, 'Settings');
      await page.getByRole('button', { name: 'Delete website' }).click();
      const confirm = page
        .getByRole('dialog')
        .filter({ has: page.getByRole('heading', { name: /delete e2e site\?/i }) });
      await confirm.getByRole('button', { name: 'Delete website' }).click();
      await expect(page).toHaveURL(/\/websites$/);
    });
  });
});
