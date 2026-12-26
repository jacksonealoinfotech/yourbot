import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS } from '@/constants/api.constants';
import { APP_STORAGE_KEYS } from '@/constants/app.constants';
import { ROUTES, WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import type { ApiKey } from '@/features/api-keys/types/api-key.types';
import { InstallTab } from '@/features/install/pages/InstallTab';
import { WebsiteDetailPage } from '@/features/websites/pages/WebsiteDetailPage';
import type { Website } from '@/features/websites/types/website.types';

import { baseUrl } from '../mocks/handlers';
import { server } from '../mocks/server';
import { mockStatus, mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const SECRET = 'wcb_live_TOP-SECRET-value-1234';
const api = (path: string) => `${baseUrl}${path}`;

function mockKey(overrides: Partial<ApiKey> = {}): ApiKey {
  return {
    id: 'key-1',
    website_id: WEBSITE_ID,
    name: 'Main site',
    key_prefix: 'wcb_live_TOP-SEC',
    last_four: '1234',
    allowed_origins: [],
    is_active: true,
    revoked_at: null,
    last_used_at: null,
    created_at: '2026-12-21T09:00:00Z',
    updated_at: '2026-12-21T09:00:00Z',
    ...overrides,
  };
}

let website: Website;
let keys: ApiKey[];

beforeEach(() => {
  localStorage.clear();
  website = mockWebsite();
  keys = [];
  server.use(
    http.get(api(API_ENDPOINTS.WEBSITES.BY_ID(WEBSITE_ID)), () => HttpResponse.json(website)),
    http.get(api(API_ENDPOINTS.WEBSITES.STATUS(WEBSITE_ID)), () => HttpResponse.json(mockStatus())),
    http.get(api(API_ENDPOINTS.WEBSITES.STARTER_QUESTIONS(WEBSITE_ID)), () =>
      HttpResponse.json({ questions: ['Do you ship abroad?'], is_default: false }),
    ),
    http.get(api(API_ENDPOINTS.API_KEYS.LIST(WEBSITE_ID)), () => HttpResponse.json(keys)),
    http.post(api(API_ENDPOINTS.API_KEYS.LIST(WEBSITE_ID)), () => {
      const key = mockKey({ id: 'key-new' });
      keys = [key, ...keys];
      return HttpResponse.json(
        {
          key,
          api_key: SECRET,
          embed_snippet: `<script src="http://localhost:8000/widget.js" data-api-key="${SECRET}" defer></script>`,
        },
        { status: 201 },
      );
    }),
  );
});

function renderTab() {
  return renderWithProviders(
    <Routes>
      <Route path={ROUTES.WEBSITE_DETAIL} element={<WebsiteDetailPage />}>
        <Route path={WEBSITE_TABS.INSTALL} element={<InstallTab />} />
      </Route>
    </Routes>,
    { initialEntries: [websitePath(WEBSITE_ID, WEBSITE_TABS.INSTALL)] },
  );
}

const storedText = () => localStorage.getItem(APP_STORAGE_KEYS.WIDGET_APPEARANCE) ?? '';
const code = () => screen.findByLabelText<HTMLTextAreaElement>('Install code');

describe('InstallTab', () => {
  it('creates a code with the chosen look and never stores the key', async () => {
    const user = userEvent.setup();
    const { queryClient } = renderTab();

    await user.type(await screen.findByLabelText('Chatbot name'), 'Ask us');
    await user.click(screen.getByRole('button', { name: 'Teal' }));
    await user.click(await screen.findByRole('button', { name: 'Create install code' }));
    await user.click(await screen.findByRole('button', { name: 'Create key' }));

    expect((await code()).value).toBe(
      `<script src="http://localhost:8000/widget.js" data-api-key="${SECRET}" data-title="Ask us" data-color="#0f766e" defer></script>`,
    );
    // Later changes go into the same code.
    await user.click(screen.getByText('Bottom left'));
    await waitFor(async () => {
      expect((await code()).value).toContain('data-position="left"');
    });

    expect(storedText()).toContain('Ask us');
    expect(storedText()).not.toContain(SECRET);
    expect(
      JSON.stringify(
        queryClient
          .getQueryCache()
          .getAll()
          .map((query) => query.state.data),
      ),
    ).not.toContain(SECRET);
  });

  it('asks for the saved key when one exists', async () => {
    keys = [mockKey()];
    const user = userEvent.setup();
    renderTab();

    expect((await code()).value).toContain('data-api-key="YOUR_API_KEY"');
    await user.type(screen.getByLabelText('Your API key'), 'wcb_live_saved');
    expect((await code()).value).toContain('data-api-key="wcb_live_saved"');
    expect(storedText()).not.toContain('wcb_live_saved');
  });

  it('reports the chat as connected once the server has seen the key', async () => {
    keys = [mockKey()];
    const user = userEvent.setup();
    renderTab();

    expect(await screen.findByText('Waiting for the first chat')).toBeInTheDocument();
    keys = [mockKey({ last_used_at: new Date().toISOString() })];
    await user.click(screen.getByRole('button', { name: /check again/i }));
    expect(await screen.findByText('Your chatbot is connected')).toBeInTheDocument();
  });

  it('explains why a website that is still being read cannot be installed', async () => {
    website = mockWebsite({ status: 'indexing' });
    renderTab();
    expect(await screen.findByText('Not ready to install yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create install code' })).toBeDisabled();
    // The look can already be chosen.
    expect(screen.getByLabelText('Welcome message')).toBeEnabled();
  });

  it('shows the welcome message and starter questions in the preview', async () => {
    const user = userEvent.setup();
    renderTab();
    await user.type(await screen.findByLabelText('Welcome message'), 'Hello there');
    const [preview] = screen.getAllByRole('figure', { name: /preview of the chat window/i });
    expect(within(preview as HTMLElement).getByText('Hello there')).toBeInTheDocument();
    expect(
      await within(preview as HTMLElement).findByText('Do you ship abroad?'),
    ).toBeInTheDocument();
  });
});
