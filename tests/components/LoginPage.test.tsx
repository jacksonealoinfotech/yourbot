import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { tokenService } from '@/services/token.service';
import { useAuthStore } from '@/stores/auth.store';

import { baseUrl, errorEnvelope, MOCK_CODE } from '../mocks/handlers';
import { server } from '../mocks/server';
import { renderWithProviders } from '../utils/render';

const EMAIL = 'owner@example.com';

async function openCodeStep() {
  const user = userEvent.setup();
  renderWithProviders(<LoginPage />);
  await user.type(screen.getByLabelText(/email address/i), EMAIL);
  await user.click(screen.getByRole('button', { name: /send code/i }));
  await screen.findByRole('heading', { name: /enter your code/i });
  return user;
}

describe('LoginPage', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('requires a valid email before sending a code', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await user.click(screen.getByRole('button', { name: /send code/i }));
    expect(await screen.findByText(/email address is required/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'not-an-email');
    await user.click(screen.getByRole('button', { name: /send code/i }));
    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
  });

  it('signs in with the emailed code and keeps the access token in memory', async () => {
    const user = await openCodeStep();
    const code = screen.getByLabelText(/^code/i);
    expect(code).toHaveFocus();
    expect(screen.getByText(/the code expires in (10:00|9:5\d)/i)).toBeInTheDocument();

    await user.paste(`${MOCK_CODE.slice(0, 3)} ${MOCK_CODE.slice(3)}`);
    expect(code).toHaveValue(MOCK_CODE);
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(useAuthStore.getState().status).toBe('authenticated');
    });
    expect(useAuthStore.getState().user?.full_name).toBe('Taylor Owner');
    expect(tokenService.getAccessToken()).toMatch(/^access-/);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('keeps the email step and backend message for unknown accounts', async () => {
    server.use(
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.OTP_REQUEST}`, () =>
        errorEnvelope(404, 'NOT_FOUND', 'No account for this email.'),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);
    await user.type(screen.getByLabelText(/email address/i), EMAIL);
    await user.click(screen.getByRole('button', { name: /send code/i }));
    expect(await screen.findByText('No account for this email.')).toBeVisible();
    expect(screen.getByLabelText(/email address/i)).toHaveValue(EMAIL);
  });
  it('asks for all six digits', async () => {
    const user = await openCodeStep();
    await user.type(screen.getByLabelText(/^code/i), '123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/enter the 6-digit code/i)).toBeInTheDocument();
  });

  it('shows the backend message and request id when the code is wrong', async () => {
    const user = await openCodeStep();
    await user.type(screen.getByLabelText(/^code/i), '000000');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Invalid or expired code.')).toBeInTheDocument();
    expect(screen.getByText('Request ID: req-test-123')).toBeInTheDocument();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });

  it('stays on the email step and shows the wait when rate limited', async () => {
    server.use(
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.OTP_REQUEST}`, () =>
        errorEnvelope(HTTP_STATUS.TOO_MANY_REQUESTS, 'RATE_LIMIT_EXCEEDED', 'Too many codes.', {
          retry_after_seconds: 45,
        }),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);
    await user.type(screen.getByLabelText(/email address/i), EMAIL);
    await user.click(screen.getByRole('button', { name: /send code/i }));

    expect(await screen.findByText('Too many codes.')).toBeInTheDocument();
    expect(screen.getByText(/you can try again in 0:4\d/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toHaveValue(EMAIL);
  });

  it('sends a new code after the wait and lets the user change the email', async () => {
    const requests: unknown[] = [];
    server.use(
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.OTP_REQUEST}`, async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json({ message: 'ok', expires_in: 600 });
      }),
    );
    const user = await openCodeStep();
    expect(screen.getByRole('button', { name: /send a new code in/i })).toBeDisabled();

    const later = Date.now() + 31_000;
    vi.spyOn(Date, 'now').mockImplementation(() => later);
    await user.click(await screen.findByRole('button', { name: /^send a new code$/i }));
    expect(await screen.findByRole('button', { name: /send a new code in/i })).toBeDisabled();
    expect(requests).toEqual([{ email: EMAIL }, { email: EMAIL }]);

    await user.click(screen.getByRole('button', { name: /use a different email/i }));
    expect(screen.getByLabelText(/email address/i)).toHaveValue(EMAIL);
  });
});
