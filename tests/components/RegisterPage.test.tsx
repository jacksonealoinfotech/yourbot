import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { useAuthStore } from '@/stores/auth.store';

import { baseUrl, errorEnvelope } from '../mocks/handlers';
import { server } from '../mocks/server';
import { renderWithProviders } from '../utils/render';

async function fillForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/full name/i), 'Taylor Owner');
  await user.type(screen.getByLabelText(/email address/i), 'owner@example.com');
  await user.type(screen.getByLabelText(/^password/i), 'long-enough-pw');
  await user.type(screen.getByLabelText(/confirm password/i), 'long-enough-pw');
  await user.click(screen.getByRole('button', { name: /create account/i }));
}

describe('RegisterPage', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  it('creates the account and starts a session', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />);

    await fillForm(user);

    await waitFor(() => {
      expect(useAuthStore.getState().status).toBe('authenticated');
    });
    expect(useAuthStore.getState().user?.email).toBe('owner@example.com');
  });

  it('enforces the backend password length (8-128)', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />);

    await user.type(screen.getByLabelText(/^password/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('Password must be at least 8 characters')).toBeInTheDocument();
  });

  it('shows an already-registered email on the email field', async () => {
    server.use(
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.REGISTER}`, () =>
        errorEnvelope(HTTP_STATUS.CONFLICT, 'RESOURCE_CONFLICT', 'Email is already registered.'),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />);

    await fillForm(user);

    const message = await screen.findByText('Email is already registered.');
    expect(message).toHaveAttribute('role', 'alert');
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute('aria-invalid', 'true');
  });

  it('maps VALIDATION_ERROR details onto the matching fields', async () => {
    server.use(
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.REGISTER}`, () =>
        errorEnvelope(HTTP_STATUS.UNPROCESSABLE_ENTITY, 'VALIDATION_ERROR', 'Invalid request', [
          { field: 'body.email', message: 'value is not a valid email address' },
        ]),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />);

    await fillForm(user);

    expect(await screen.findByText('value is not a valid email address')).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute('aria-invalid', 'true');
  });
});
