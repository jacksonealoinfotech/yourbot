import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS } from '@/constants/api.constants';
import { StarterQuestionsCard } from '@/features/websites/components/StarterQuestionsCard';
import type {
  StarterQuestions,
  StarterQuestionsUpdate,
} from '@/features/websites/types/website.types';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { server } from '../mocks/server';
import { WEBSITE_ID } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const url = `${baseUrl}${API_ENDPOINTS.WEBSITES.STARTER_QUESTIONS(WEBSITE_ID)}`;
const DEFAULTS = ['What do you offer?', 'How do I contact you?', 'Where are you based?'];

let saved: StarterQuestions;
let bodies: StarterQuestionsUpdate[];

beforeEach(() => {
  saved = { questions: DEFAULTS, is_default: true };
  bodies = [];
  server.use(
    http.get(url, () => HttpResponse.json(saved)),
    http.put(url, async ({ request }) => {
      const body = (await request.json()) as StarterQuestionsUpdate;
      bodies.push(body);
      saved = body.questions
        ? { questions: [...new Set(body.questions)], is_default: false }
        : { questions: DEFAULTS, is_default: true };
      return HttpResponse.json(saved);
    }),
  );
});

const setup = () => {
  renderWithProviders(<StarterQuestionsCard websiteId={WEBSITE_ID} />);
  return userEvent.setup();
};
const values = () => screen.queryAllByRole<HTMLInputElement>('textbox').map((input) => input.value);
const saveButton = () => screen.getByRole('button', { name: /save questions/i });

describe('StarterQuestionsCard', () => {
  it('edits, reorders and adds questions, then saves the trimmed list in order', async () => {
    const user = setup();
    const first = await screen.findByLabelText('Question 1');
    expect(screen.getByText(/using the default questions/i)).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();

    await user.clear(first);
    await user.type(first, ' What do you charge? ');
    await user.click(screen.getByRole('button', { name: 'Move question 1 down' }));
    await user.click(screen.getByRole('button', { name: /add question/i }));
    await user.type(screen.getByLabelText('Question 4'), 'Do you ship abroad?');
    expect(screen.getByRole('button', { name: /add question/i })).toBeDisabled();
    await user.click(saveButton());

    const expected = [DEFAULTS[1], 'What do you charge?', DEFAULTS[2], 'Do you ship abroad?'];
    await waitFor(() => {
      expect(values()).toEqual(expected);
    });
    expect(bodies).toEqual([{ questions: expected }]);
    expect(screen.queryByText(/using the default questions/i)).not.toBeInTheDocument();
  });

  it('sends an empty list when every question is removed', async () => {
    const user = setup();
    await screen.findByLabelText('Question 1');
    await user.click(screen.getByRole('button', { name: 'Remove question 3' }));
    await user.click(screen.getByRole('button', { name: 'Remove question 2' }));
    await user.click(screen.getByRole('button', { name: 'Remove question 1' }));
    await user.click(saveButton());

    await waitFor(() => {
      expect(bodies).toEqual([{ questions: [] }]);
    });
    expect(screen.getByText(/no starter questions/i)).toBeInTheDocument();
  });

  it('sends null to restore the defaults after confirmation', async () => {
    saved = { questions: ['Do you ship abroad?'], is_default: false };
    const user = setup();
    await user.click(await screen.findByRole('button', { name: /restore defaults/i }));
    const dialog = await screen.findByRole('dialog');
    expect(bodies).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: /restore defaults/i }));

    expect(await screen.findByText(/using the default questions/i)).toBeInTheDocument();
    expect(bodies).toEqual([{ questions: null }]);
  });

  it('does not save a blank question', async () => {
    const user = setup();
    await user.click(await screen.findByRole('button', { name: /add question/i }));
    await user.click(saveButton());

    expect(await screen.findByText(/write a question or remove this row/i)).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });

  it('keeps the edits when saving fails, and discards them on request', async () => {
    server.use(http.put(url, () => errorEnvelope(500, 'INTERNAL_ERROR', 'Could not save.')));
    const user = setup();
    await user.type(await screen.findByLabelText('Question 1'), '!');
    await user.click(saveButton());

    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
    expect(values()[0]).toBe(`${DEFAULTS[0]}!`);

    await user.click(screen.getByRole('button', { name: /discard changes/i }));
    expect(values()).toEqual(DEFAULTS);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
