import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { ROUTES, WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { ApiKeysTab } from '@/features/api-keys/pages/ApiKeysTab';
import { registerApiKeyRealtimeHandlers } from '@/features/api-keys/realtime/api-keys.realtime';
import type { ApiKey } from '@/features/api-keys/types/api-key.types';
import { WebsiteDetailPage } from '@/features/websites/pages/WebsiteDetailPage';
import type { Website } from '@/features/websites/types/website.types';
import { realtimeEvents } from '@/services/realtime/realtime.events';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { server } from '../mocks/server';
import { mockStatus, mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const SECRET = 'wcb_live_TOP-SECRET-value-1234';
const ROTATED_SECRET = 'wcb_live_ROTATED-secret-5678';
const api = (path: string) => `${baseUrl}${path}`;

function mockKey(overrides: Partial<ApiKey> = {}): ApiKey {
  return {
    id: 'key-1',
    website_id: WEBSITE_ID,
    name: 'Main site',
    key_prefix: 'wcb_live_TOP-SEC',
    last_four: '1234',
    allowed_origins: ['https://example.com'],
    is_active: true,
    revoked_at: null,
    last_used_at: null,
    created_at: '2026-12-21T09:00:00Z',
    updated_at: '2026-12-21T09:00:00Z',
    ...overrides,
  };
}

function snippetFor(secret: string) {
  return `<script src="http://localhost:8000/widget.js" data-api-key="${secret}" defer></script>`;
}

let website: Website;
let keys: ApiKey[];

function renderTab() {
  return renderWithProviders(
    <Routes>
      <Route path={ROUTES.WEBSITE_DETAIL} element={<WebsiteDetailPage />}>
        <Route path={WEBSITE_TABS.API_KEYS} element={<ApiKeysTab />} />
      </Route>
    </Routes>,
    { initialEntries: [websitePath(WEBSITE_ID, WEBSITE_TABS.API_KEYS)] },
  );
}

beforeEach(() => {
  website = mockWebsite();
  keys = [];
  server.use(
    http.get(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), () => HttpResponse.json(website)),
    http.get(api(API_ENDPOINTS.WEBSITES.STATUS(WEBSITE_ID)), () => HttpResponse.json(mockStatus())),
    http.get(api(API_ENDPOINTS.API_KEYS.LIST(WEBSITE_ID)), () => HttpResponse.json(keys)),
  );
});

/** antd gives every modal the same label id in tests, so dialogs are found by their title. */
async function findDialog(title: RegExp): Promise<HTMLElement> {
  const heading = await screen.findByText(title, { selector: '.ant-modal-title' });
  const dialog = heading.closest<HTMLElement>('[role="dialog"]');
  if (!dialog) {
    throw new Error(`No dialog titled ${String(title)}`);
  }
  return dialog;
}

async function createKey(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /create api key/i }));
  const dialog = await findDialog(/create an api key/i);
  const origins = within(dialog).getByRole('combobox');
  await user.type(origins, 'https://Example.com/{Enter}');
  await user.click(within(dialog).getByRole('button', { name: /create key/i }));
  return findDialog(/your api key is ready/i);
}

describe('ApiKeysTab', () => {
  it('explains why keys cannot be created before indexing finishes', async () => {
    website = mockWebsite({ status: 'indexing' });
    renderTab();

    expect(await screen.findByText(/once indexing finishes/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create api key/i })).toBeDisabled();
  });

  it('shows the new key and snippet once, and forgets them after Done', async () => {
    const requests: { body: unknown; idempotencyKey: string | null }[] = [];
    server.use(
      http.post(api(API_ENDPOINTS.API_KEYS.LIST(WEBSITE_ID)), async ({ request }) => {
        requests.push({
          body: await request.json(),
          idempotencyKey: request.headers.get('Idempotency-Key'),
        });
        keys = [mockKey()];
        return HttpResponse.json(
          { key: mockKey(), api_key: SECRET, embed_snippet: snippetFor(SECRET) },
          { status: HTTP_STATUS.CREATED },
        );
      }),
    );
    const user = userEvent.setup();
    // After setup: user-event installs its own clipboard stub.
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    renderTab();

    const modal = await createKey(user);

    expect(requests.map((request) => request.body)).toEqual([
      { name: 'Website widget', allowed_origins: ['https://example.com'] },
    ]);
    expect(requests[0]?.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(within(modal).getByText(/only time the key is shown/i)).toBeInTheDocument();
    expect(within(modal).getByLabelText('API key')).toHaveValue(SECRET);
    expect(within(modal).getByLabelText('Embed snippet')).toHaveValue(snippetFor(SECRET));

    await user.click(within(modal).getByRole('button', { name: /copy api key/i }));
    expect(writeText).toHaveBeenCalledWith(SECRET);
    expect(await within(modal).findByText('Copied to the clipboard.')).toBeInTheDocument();

    await user.type(within(modal).getByLabelText('Title'), 'Help');
    expect(within(modal).getByLabelText('Embed snippet')).toHaveValue(
      snippetFor(SECRET).replace(' defer', ' data-title="Help" defer'),
    );

    const done = within(modal).getByRole('button', { name: 'Done' });
    expect(done).toBeDisabled();
    await user.click(within(modal).getByRole('checkbox', { name: /saved the key/i }));
    await user.click(done);

    await waitFor(() => {
      expect(document.body.innerHTML).not.toContain(SECRET);
    });
    for (const storage of [localStorage, sessionStorage]) {
      const stored = Array.from({ length: storage.length }, (_, index) => {
        const name = storage.key(index) ?? '';
        return `${name}=${storage.getItem(name) ?? ''}`;
      });
      expect(stored.join('\n')).not.toContain(SECRET);
    }
    expect(await screen.findByText('wcb_live_TOP-SEC…1234')).toBeInTheDocument();
  });

  it('rejects an origin with a path before sending anything', async () => {
    const post = vi.fn();
    server.use(
      http.post(api(API_ENDPOINTS.API_KEYS.LIST(WEBSITE_ID)), () => {
        post();
        return HttpResponse.json({});
      }),
    );
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: /create api key/i }));
    const dialog = await findDialog(/create an api key/i);
    await user.type(within(dialog).getByRole('combobox'), 'https://example.com/shop{Enter}');
    await user.click(within(dialog).getByRole('button', { name: /create key/i }));

    expect(await within(dialog).findByText(/enter origins only/i)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the key limit from the server in the form', async () => {
    server.use(
      http.post(api(API_ENDPOINTS.API_KEYS.LIST(WEBSITE_ID)), () =>
        errorEnvelope(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'QUOTA_EXCEEDED',
          'A website can have at most 5 active keys.',
        ),
      ),
    );
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: /create api key/i }));
    const dialog = await findDialog(/create an api key/i);
    await user.click(within(dialog).getByRole('button', { name: /create key/i }));

    expect(
      await within(dialog).findByText('A website can have at most 5 active keys.'),
    ).toBeInTheDocument();
  });

  it('rotates after a warning and shows the replacement once', async () => {
    keys = [mockKey()];
    server.use(
      http.post(api(API_ENDPOINTS.API_KEYS.ROTATE(WEBSITE_ID, 'key-1')), () => {
        const replacement = mockKey({ id: 'key-2', last_four: '5678' });
        keys = [replacement, mockKey({ is_active: false, revoked_at: '2026-12-21T10:00:00Z' })];
        return HttpResponse.json(
          { key: replacement, api_key: ROTATED_SECRET, embed_snippet: snippetFor(ROTATED_SECRET) },
          { status: HTTP_STATUS.CREATED },
        );
      }),
    );
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: 'Rotate Main site' }));
    const confirm = await screen.findByRole('dialog');
    expect(within(confirm).getByText(/stops working immediately/i)).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Rotate key' }));

    const modal = await findDialog(/your new api key/i);
    expect(within(modal).getByLabelText('API key')).toHaveValue(ROTATED_SECRET);
    expect(within(modal).getByText(/previous key stopped working/i)).toBeInTheDocument();
    expect(await screen.findByText('Revoked')).toBeInTheDocument();
  });

  it('revokes after confirmation', async () => {
    keys = [mockKey()];
    let revoked = false;
    server.use(
      http.delete(api(API_ENDPOINTS.API_KEYS.BY_ID(WEBSITE_ID, 'key-1')), () => {
        revoked = true;
        keys = [mockKey({ is_active: false, revoked_at: '2026-12-21T10:00:00Z' })];
        return HttpResponse.json({ message: 'API key revoked.' });
      }),
    );
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole('button', { name: 'Revoke Main site' }));
    const confirm = await screen.findByRole('dialog');
    await user.click(within(confirm).getByRole('button', { name: 'Revoke key' }));

    expect(await screen.findByText('Revoked')).toBeInTheDocument();
    expect(revoked).toBe(true);
    expect(screen.queryByRole('button', { name: 'Rotate Main site' })).not.toBeInTheDocument();
  });

  it('pauses optimistically and rolls back when the server refuses', async () => {
    keys = [mockKey()];
    let release: (() => void) | undefined;
    server.use(
      http.patch(api(API_ENDPOINTS.API_KEYS.BY_ID(WEBSITE_ID, 'key-1')), async () => {
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        return errorEnvelope(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'INTERNAL_ERROR', 'Boom.');
      }),
    );
    const user = userEvent.setup();
    renderTab();

    const toggle = await screen.findByRole('switch', { name: 'Pause Main site' });
    await user.click(toggle);
    expect(await screen.findByText('Paused')).toBeInTheDocument();

    act(() => {
      release?.();
    });

    expect(await screen.findByText('Active')).toBeInTheDocument();
  });

  it('applies key events from the socket to the list', async () => {
    keys = [mockKey()];
    const { queryClient } = renderTab();
    const unregister = registerApiKeyRealtimeHandlers(queryClient);
    await screen.findByText('Active');

    act(() => {
      realtimeEvents.emit({
        type: 'api_key.updated',
        data: { website_id: WEBSITE_ID, key: mockKey({ is_active: false }) },
        id: 'evt',
        ts: '2026-12-21T10:00:00Z',
      });
    });

    expect(await screen.findByText('Paused')).toBeInTheDocument();
    unregister();
  });
});
