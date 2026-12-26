import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ENDPOINTS } from '@/constants/api.constants';
import { ChatRulesCard } from '@/features/training/components/ChatRulesCard';
import { UnansweredQuestions } from '@/features/training/components/UnansweredQuestions';
import type { ChatRules, UnansweredQuestion } from '@/features/training/types/training.types';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { paged } from '../mocks/insights.fixtures';
import { server } from '../mocks/server';
import { WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const api = (path: string) => `${baseUrl}${path}`;
const rulesUrl = api(API_ENDPOINTS.TRAINING.CHAT_RULES(WEBSITE_ID));

describe('ChatRulesCard', () => {
  let saved: ChatRules;
  let bodies: unknown[];

  beforeEach(() => {
    saved = { rules: ['Be brief.'], hidden_contacts: [] };
    bodies = [];
    server.use(
      http.get(rulesUrl, () => HttpResponse.json(saved)),
      http.put(rulesUrl, async ({ request }) => {
        saved = (await request.json()) as ChatRules;
        bodies.push(saved);
        return HttpResponse.json(saved);
      }),
    );
  });

  it('saves trimmed rules and hidden contacts, without empty rows', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ChatRulesCard websiteId={WEBSITE_ID} />);
    await screen.findByLabelText('Rule 1');
    expect(screen.getByRole('button', { name: 'Save rules' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /add rule/i }));
    await user.type(screen.getByLabelText('Rule 2'), '  No prices.  ');
    await user.click(screen.getByRole('button', { name: /add rule/i }));
    await user.click(screen.getByLabelText('Phone numbers'));
    await user.click(screen.getByRole('button', { name: 'Save rules' }));

    await waitFor(() => {
      expect(bodies).toEqual([{ rules: ['Be brief.', 'No prices.'], hidden_contacts: ['phone'] }]);
    });
  });

  it('keeps the edits when saving fails', async () => {
    server.use(http.put(rulesUrl, () => errorEnvelope(500, 'INTERNAL_ERROR', 'Try later.')));
    const user = userEvent.setup();
    renderWithProviders(<ChatRulesCard websiteId={WEBSITE_ID} />);
    await user.type(await screen.findByLabelText('Rule 1'), ' Always.');
    await user.click(screen.getByRole('button', { name: 'Save rules' }));
    expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
    expect(screen.getByLabelText('Rule 1')).toHaveValue('Be brief. Always.');
  });
});

describe('UnansweredQuestions', () => {
  it('lists open questions and ignores one', async () => {
    let open: UnansweredQuestion[] = [
      {
        id: 'q1',
        website_id: WEBSITE_ID,
        question: 'Do you sell gift cards?',
        previous_question: null,
        bot_reply: 'I could not find that.',
        status: 'open',
        times_asked: 3,
        last_asked_at: '2026-12-21T09:00:00Z',
        channel: 'widget',
        conversation_id: null,
        trained_answer_id: null,
        created_at: '2026-12-21T09:00:00Z',
        updated_at: '2026-12-21T09:00:00Z',
      },
    ];
    let body: unknown;
    server.use(
      http.get(api(API_ENDPOINTS.TRAINING.UNANSWERED(WEBSITE_ID)), () =>
        HttpResponse.json(paged(open)),
      ),
      http.patch(
        api(API_ENDPOINTS.TRAINING.UNANSWERED_BY_ID(WEBSITE_ID, 'q1')),
        async ({ request }) => {
          body = await request.json();
          const [question] = open;
          open = [];
          return HttpResponse.json({ ...question, status: 'ignored' });
        },
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<UnansweredQuestions websiteId={WEBSITE_ID} onAnswer={vi.fn()} />);
    expect(await screen.findByText('Do you sell gift cards?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /ignore/i }));
    expect(await screen.findByText('Nothing waiting for you')).toBeInTheDocument();
    expect(body).toEqual({ ignored: true });
  });
});
