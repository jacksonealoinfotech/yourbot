import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { AddWebsiteForm } from '@/features/websites/components/AddWebsiteForm';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { server } from '../mocks/server';
import { mockJob, mockWebsite } from '../mocks/websites.fixtures';
import { renderWithProviders } from '../utils/render';

const createUrl = `${baseUrl}${API_ENDPOINTS.WEBSITES.LIST}`;

function renderForm() {
  const onCreated = vi.fn();
  const user = userEvent.setup();
  renderWithProviders(<AddWebsiteForm onCreated={onCreated} onCancel={vi.fn()} />);
  return { user, onCreated };
}

async function submitUrl(user: ReturnType<typeof userEvent.setup>, url: string) {
  await user.type(screen.getByLabelText(/website address/i), url);
  await user.click(screen.getByRole('button', { name: /add website/i }));
}

describe('AddWebsiteForm', () => {
  it('creates the website without crawl settings when none were changed', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(createUrl, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(
          { website: mockWebsite({ status: 'pending' }), job: mockJob() },
          { status: HTTP_STATUS.CREATED },
        );
      }),
    );
    const { user, onCreated } = renderForm();

    await submitUrl(user, 'example.com');

    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledTimes(1);
    });
    expect(bodies).toEqual([{ url: 'example.com', name: null, crawl: null }]);
  });

  it('shows UNSAFE_URL on the address field', async () => {
    server.use(
      http.post(createUrl, () =>
        errorEnvelope(
          HTTP_STATUS.BAD_REQUEST,
          'UNSAFE_URL',
          'This address points to a private network.',
        ),
      ),
    );
    const { user } = renderForm();

    await submitUrl(user, 'intranet.local.example');

    expect(await screen.findByText('This address points to a private network.')).toBeVisible();
    expect(screen.getByLabelText(/website address/i)).toHaveAttribute('aria-invalid', 'true');
  });

  it('puts a duplicate-website conflict on the address field', async () => {
    server.use(
      http.post(createUrl, () =>
        errorEnvelope(
          HTTP_STATUS.CONFLICT,
          'RESOURCE_CONFLICT',
          'You have already added this website.',
        ),
      ),
    );
    const { user } = renderForm();

    await submitUrl(user, 'example.com');

    expect(await screen.findByText('You have already added this website.')).toBeVisible();
  });

  it('maps validation details to crawl fields and opens the advanced section', async () => {
    server.use(
      http.post(createUrl, () =>
        errorEnvelope(HTTP_STATUS.UNPROCESSABLE_ENTITY, 'VALIDATION_ERROR', 'Invalid input.', [
          {
            field: 'body.crawl.allowed_domains',
            message: 'Value error, invalid domain',
            type: 'value_error',
          },
        ]),
      ),
    );
    const { user } = renderForm();

    await submitUrl(user, 'example.com');

    expect(await screen.findByText('Value error, invalid domain')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /advanced crawl settings/i })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('shows a quota error with its request ID in the alert', async () => {
    server.use(
      http.post(createUrl, () =>
        errorEnvelope(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'QUOTA_EXCEEDED',
          'You have reached your website limit.',
        ),
      ),
    );
    const { user } = renderForm();

    await submitUrl(user, 'example.com');

    expect(await screen.findByText('You have reached your website limit.')).toBeVisible();
    expect(screen.getByText('Request ID: req-test-123')).toBeVisible();
  });

  it('uses a new Idempotency-Key after a definite 4xx, which the backend would replay', async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.post(createUrl, ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key'));
        return errorEnvelope(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          'QUOTA_EXCEEDED',
          'You have reached your website limit.',
        );
      }),
    );
    const { user } = renderForm();
    const submit = screen.getByRole('button', { name: /add website/i });

    await submitUrl(user, 'example.com');
    await waitFor(() => {
      expect(keys).toHaveLength(1);
    });
    await waitFor(() => {
      expect(submit).toBeEnabled();
    });
    await user.click(submit);
    await waitFor(() => {
      expect(keys).toHaveLength(2);
    });

    expect(keys[1]).not.toBe(keys[0]);
  });

  it('reuses the Idempotency-Key when the outcome is unknown, and uses a new one after an edit', async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.post(createUrl, ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key'));
        return errorEnvelope(503, 'SERVICE_UNAVAILABLE', 'Busy.');
      }),
    );
    const { user } = renderForm();
    const submit = screen.getByRole('button', { name: /add website/i });

    await submitUrl(user, 'example.com');
    await waitFor(() => {
      expect(keys).toHaveLength(1);
    });
    await waitFor(() => {
      expect(submit).toBeEnabled();
    });
    await user.click(submit);
    await waitFor(() => {
      expect(keys).toHaveLength(2);
    });
    await waitFor(() => {
      expect(submit).toBeEnabled();
    });
    await user.type(screen.getByLabelText(/^name/i), 'Shop');
    await user.click(submit);
    await waitFor(() => {
      expect(keys).toHaveLength(3);
    });

    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });
});
