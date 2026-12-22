import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { ChatbotHealthCard } from '@/features/chatbot-health/components/ChatbotHealthCard';
import { registerChatbotHealthRealtimeHandlers } from '@/features/chatbot-health/realtime/chatbot-health.realtime';
import type { ChatbotHealth } from '@/features/chatbot-health/types/chatbot-health.types';
import { realtimeEvents } from '@/services/realtime/realtime.events';

import { mockDataSource, mockHealth } from '../mocks/data-sources.fixtures';
import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { server } from '../mocks/server';
import { WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const HEALTH_URL = `${baseUrl}${API_ENDPOINTS.WEBSITES.HEALTH(WEBSITE_ID)}`;

let health: ChatbotHealth;
let calls: number;
let unregister: (() => void) | undefined;

function renderCard() {
  const result = renderWithProviders(<ChatbotHealthCard websiteId={WEBSITE_ID} />);
  unregister = registerChatbotHealthRealtimeHandlers(result.queryClient);
  return result;
}

beforeEach(() => {
  health = mockHealth();
  calls = 0;
  server.use(
    http.get(HEALTH_URL, () => {
      calls += 1;
      return HttpResponse.json(health);
    }),
  );
});

afterEach(() => {
  unregister?.();
  unregister = undefined;
});

describe('ChatbotHealthCard', () => {
  it('shows a working chatbot with its checks and when it was checked', async () => {
    renderCard();

    expect(await screen.findByText('Working')).toBeInTheDocument();
    expect(screen.getByText('Everything is working.')).toBeInTheDocument();
    const checks = screen.getByRole('list', { name: 'Checks' });
    expect(within(checks).getAllByRole('listitem')).toHaveLength(2);
    expect(within(checks).getByText(/indexed: 42 pages/i)).toBeInTheDocument();
    expect(screen.getByText('2 minutes ago')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows a degraded chatbot with hints that link to where to fix them', async () => {
    health = mockHealth({
      status: 'degraded',
      summary: 'The chatbot is answering, but some things need attention.',
      checks: [
        { name: 'Website knowledge', status: 'ok', message: 'Indexed.', hint: null },
        {
          name: 'API keys',
          status: 'warning',
          message: 'No active key.',
          hint: 'Create a key to embed the widget.',
        },
        {
          name: 'Databases',
          status: 'warning',
          message: '1 database failed to sync.',
          hint: 'Open it to see why.',
        },
        {
          name: 'Brand new check',
          status: 'error',
          message: 'Something new.',
          hint: 'Do something.',
        },
      ],
    });
    renderCard();

    expect(await screen.findByText('Needs attention')).toBeInTheDocument();
    expect(screen.getByText('Create a key to embed the widget.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open API keys' })).toHaveAttribute(
      'href',
      websitePath(WEBSITE_ID, WEBSITE_TABS.API_KEYS),
    );
    expect(screen.getByRole('link', { name: 'Open data sources' })).toHaveAttribute(
      'href',
      websitePath(WEBSITE_ID, WEBSITE_TABS.DATABASES),
    );
    // Unknown checks are still listed, with their hint and no link.
    expect(screen.getByText(/brand new check/i)).toBeInTheDocument();
    expect(screen.getByText('Do something.')).toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  it('shows a chatbot that is down and checks again on request', async () => {
    const user = userEvent.setup();
    health = mockHealth({
      status: 'down',
      summary: "Visitors can't get answers: Nothing is indexed yet.",
      checks: [
        {
          name: 'Website knowledge',
          status: 'error',
          message: 'Nothing is indexed yet.',
          hint: 'Run indexing.',
        },
      ],
    });
    renderCard();

    expect(await screen.findByText('Not working')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open indexing' })).toHaveAttribute(
      'href',
      websitePath(WEBSITE_ID, WEBSITE_TABS.INDEXING),
    );

    health = mockHealth();
    await user.click(screen.getByRole('button', { name: /check again/i }));
    expect(await screen.findByText('Working')).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it('checks again after a change to the website, its keys or its data sources', async () => {
    renderCard();
    await screen.findByText('Working');

    act(() => {
      realtimeEvents.emit({
        type: 'api_key.revoked',
        id: 'e1',
        ts: '2026-12-22T10:00:00Z',
        data: {
          website_id: WEBSITE_ID,
          key: {} as never,
        },
      });
    });
    await vi.waitFor(() => {
      expect(calls).toBe(2);
    });

    // Sync progress alone does not re-run the checks; a finished sync does.
    const source = mockDataSource({ status: 'syncing', current_stage: 'Reading' });
    act(() => {
      realtimeEvents.emit({
        type: 'data_source.updated',
        id: 'e2',
        ts: '2026-12-22T10:00:01Z',
        data: { data_source_id: source.id, data_source: source },
      });
      realtimeEvents.emit({
        type: 'data_source.updated',
        id: 'e3',
        ts: '2026-12-22T10:00:02Z',
        data: { data_source_id: source.id, data_source: { ...source, current_stage: 'Indexing' } },
      });
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(calls).toBe(2);

    act(() => {
      realtimeEvents.emit({
        type: 'data_source.updated',
        id: 'e4',
        ts: '2026-12-22T10:00:03Z',
        data: { data_source_id: source.id, data_source: { ...source, status: 'ready' } },
      });
    });
    await vi.waitFor(() => {
      expect(calls).toBe(3);
    });
  });

  it('says when the check itself fails', async () => {
    server.use(
      http.get(HEALTH_URL, () =>
        errorEnvelope(HTTP_STATUS.NOT_FOUND, 'RESOURCE_NOT_FOUND', 'Website not found.'),
      ),
    );
    renderCard();
    expect(await screen.findByText('The health check could not run')).toBeInTheDocument();
    expect(screen.getByText('Website not found.')).toBeInTheDocument();
  });
});
