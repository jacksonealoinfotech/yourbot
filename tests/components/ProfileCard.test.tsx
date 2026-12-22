import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { API_ENDPOINTS, HTTP_STATUS } from '@/constants/api.constants';
import { ProfileCard } from '@/features/account/components/ProfileCard';
import { useAuthStore } from '@/stores/auth.store';

import { baseUrl, errorEnvelope, mockUser } from '../mocks/handlers';
import { server } from '../mocks/server';
import { renderWithProviders } from '../utils/render';

const ME_URL = `${baseUrl}${API_ENDPOINTS.USERS.ME}`;

describe('ProfileCard', () => {
  it('saves a new name and updates the signed-in user', async () => {
    let body: unknown;
    server.use(
      http.patch(ME_URL, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(mockUser({ full_name: 'Robin Owner' }));
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<ProfileCard user={mockUser()} />);

    const save = screen.getByRole('button', { name: 'Save profile' });
    expect(save).toBeDisabled();
    const name = screen.getByLabelText(/full name/i);
    await user.clear(name);
    await user.type(name, 'Robin Owner');
    await user.click(save);

    await waitFor(() => {
      expect(useAuthStore.getState().user?.full_name).toBe('Robin Owner');
    });
    expect(body).toEqual({ full_name: 'Robin Owner' });
  });

  it('puts validation details from the server on the field', async () => {
    server.use(
      http.patch(ME_URL, () =>
        errorEnvelope(HTTP_STATUS.UNPROCESSABLE_ENTITY, 'VALIDATION_ERROR', 'Validation failed.', [
          { field: 'body.full_name', message: 'Name contains invalid characters.' },
        ]),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<ProfileCard user={mockUser()} />);

    const name = screen.getByLabelText(/full name/i);
    await user.clear(name);
    await user.type(name, 'Robin ☠');
    await user.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(await screen.findByText('Name contains invalid characters.')).toBeInTheDocument();
  });
});
