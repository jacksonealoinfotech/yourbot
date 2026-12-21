import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { ChangePasswordCard } from '@/features/account/components/ChangePasswordCard';
import { tokenService } from '@/services/token.service';

import { baseUrl, errorEnvelope, mockTokens } from '../mocks/handlers';
import { server } from '../mocks/server';
import { renderWithProviders } from '../utils/render';

async function submit(user: ReturnType<typeof userEvent.setup>, current: string) {
  await user.type(screen.getByLabelText(/current password/i), current);
  await user.type(screen.getByLabelText(/^new password/i), 'brand-new-password');
  await user.type(screen.getByLabelText(/confirm new password/i), 'brand-new-password');
  await user.click(screen.getByRole('button', { name: /change password/i }));
}

describe('ChangePasswordCard', () => {
  beforeEach(() => {
    tokenService.setTokens(
      mockTokens({ access_token: 'old-access', refresh_token: 'old-refresh' }),
    );
  });

  it('signs this tab in again with the new password, because the backend revokes every session', async () => {
    const loginBodies: unknown[] = [];
    server.use(
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.CHANGE_PASSWORD}`, () =>
        HttpResponse.json({ message: 'Password successfully updated.' }),
      ),
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.LOGIN}`, async ({ request }) => {
        loginBodies.push(await request.json());
        return HttpResponse.json(
          mockTokens({ access_token: 'new-access', refresh_token: 'new-refresh' }),
        );
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<ChangePasswordCard email="owner@example.com" />);

    await submit(user, 'current-password');

    await waitFor(() => {
      expect(tokenService.getRefreshToken()).toBe('new-refresh');
    });
    expect(loginBodies).toEqual([{ email: 'owner@example.com', password: 'brand-new-password' }]);
  });

  it('puts a wrong current password on its field', async () => {
    server.use(
      http.post(`${baseUrl}${API_ENDPOINTS.AUTH.CHANGE_PASSWORD}`, () =>
        errorEnvelope(
          HTTP_STATUS.UNAUTHORIZED,
          'AUTHENTICATION_FAILED',
          'Current password is incorrect.',
        ),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<ChangePasswordCard email="owner@example.com" />);

    await submit(user, 'wrong-password');

    expect(await screen.findByText('Current password is incorrect.')).toBeInTheDocument();
    expect(screen.getByLabelText(/current password/i)).toHaveAttribute('aria-invalid', 'true');
    expect(tokenService.getRefreshToken()).toBe('old-refresh');
  });
});
