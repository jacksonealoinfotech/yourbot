import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS } from '@/constants/api.constants';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import type { Website } from '@/features/websites/types/website.types';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { mockUsage, paged } from '../mocks/insights.fixtures';
import { server } from '../mocks/server';
import { mockStatus, mockWebsite, WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;
let websites: Website[];
let lastUsed: string | null;

beforeEach(() => {
  websites = [mockWebsite()];
  lastUsed = null;
  server.use(
    http.get(api(API_ENDPOINTS.WEBSITES.LIST), () => HttpResponse.json(paged(websites))),
    http.get(api('/websites/:id/status'), () => HttpResponse.json(mockStatus())),
    http.get(api('/websites/:id/chatbot/health'), () =>
      HttpResponse.json({
        website_id: WEBSITE_ID,
        status: 'ok',
        summary: 'Your chatbot is answering.',
        checks: [],
        checked_at: new Date().toISOString(),
      }),
    ),
    http.get(api('/websites/:id/analytics'), () =>
      HttpResponse.json(mockUsage({ conversations: 77, answered: 90, no_answer: 10 })),
    ),
    http.get(api('/websites/:id/api-keys'), () =>
      HttpResponse.json([
        {
          id: 'k1',
          website_id: WEBSITE_ID,
          name: 'Main',
          key_prefix: 'wcb_live_a',
          last_four: '1234',
          allowed_origins: [],
          is_active: true,
          revoked_at: null,
          last_used_at: lastUsed,
          created_at: '2026-12-21T09:00:00Z',
          updated_at: '2026-12-21T09:00:00Z',
        },
      ]),
    ),
    http.get(api('/websites/:id/conversations'), ({ request }) =>
      HttpResponse.json(
        new URL(request.url).searchParams.get('channel') === 'widget'
          ? paged([
              {
                id: 'c1',
                website_id: WEBSITE_ID,
                channel: 'widget',
                visitor_id: 'v1',
                title: 'Do you ship to Canada?',
                message_count: 4,
                last_message_at: '2026-12-21T09:00:00Z',
                created_at: '2026-12-21T09:00:00Z',
                updated_at: '2026-12-21T09:00:00Z',
              },
            ])
          : paged([]),
      ),
    ),
    http.get(api('/websites/:id/unanswered-questions'), () => HttpResponse.json(paged([]))),
  );
});

describe('DashboardPage', () => {
  it('lets a new account add its website right there', async () => {
    websites = [];
    renderWithProviders(<DashboardPage />);
    expect(await screen.findByLabelText(/website address/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('shows real numbers, activity and the next setup step', async () => {
    renderWithProviders(<DashboardPage />);
    expect(await screen.findByText('77')).toBeInTheDocument();
    expect(screen.getByText('90%')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /do you ship to canada/i })).toHaveAttribute(
      'href',
      `/websites/${WEBSITE_ID}/conversations?conversation=c1`,
    );
    expect(await screen.findByRole('link', { name: 'Open playground' })).toBeInTheDocument();
    expect(await screen.findByText('Not seen yet')).toBeInTheDocument();
  });

  it('drops the checklist once the chat runs on the website', async () => {
    lastUsed = new Date().toISOString();
    renderWithProviders(<DashboardPage />);
    expect(await screen.findByText('Connected')).toBeInTheDocument();
    expect(screen.queryByText('Get your chatbot live')).not.toBeInTheDocument();
  });

  it('opens the website named in the URL', async () => {
    websites = [
      mockWebsite(),
      mockWebsite({ id: 'second', name: 'Second', domain: 'second.example' }),
    ];
    renderWithProviders(<DashboardPage />, { initialEntries: ['/dashboard?website=second'] });
    expect(await screen.findByRole('link', { name: /second\.example/ })).toBeInTheDocument();
  });

  it('offers a retry when the websites cannot be loaded', async () => {
    server.use(
      http.get(api(API_ENDPOINTS.WEBSITES.LIST), () =>
        errorEnvelope(500, 'INTERNAL_ERROR', 'Something went wrong.'),
      ),
    );
    renderWithProviders(<DashboardPage />);
    await waitFor(() => {
      expect(screen.getByText("Couldn't load your websites")).toBeInTheDocument();
    });
  });
});
