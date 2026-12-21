import { act, screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { ProtectedRoute } from '@/app/router/ProtectedRoute';
import { PublicOnlyRoute } from '@/app/router/PublicOnlyRoute';
import { USER_ROLES } from '@/constants/app.constants';
import { ROUTES } from '@/constants/route.constants';
import { useAuthStore } from '@/stores/auth.store';

import { mockTokens, mockUser } from '../mocks/handlers';
import { renderWithProviders } from '../utils/render';

describe('route guards', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  function renderRoutes(initialRoute: string) {
    return renderWithProviders(
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path={ROUTES.LOGIN} element={<div>Login Screen</div>} />
        </Route>
        <Route path={ROUTES.FORBIDDEN} element={<div>Forbidden Screen</div>} />
        <Route
          path="/websites/:id"
          element={
            <ProtectedRoute>
              <div>Protected Website</div>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin-only"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
              <div>Admin Console</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      { initialEntries: [initialRoute] },
    );
  }

  it('sends signed-out users to login', () => {
    renderRoutes('/websites/42');
    expect(screen.getByText('Login Screen')).toBeInTheDocument();
  });

  it('returns users to the route they asked for once signed in', async () => {
    renderRoutes('/websites/42?tab=pages');
    expect(screen.getByText('Login Screen')).toBeInTheDocument();

    act(() => {
      useAuthStore.getState().setSession({ user: mockUser(), tokens: mockTokens() });
    });

    expect(await screen.findByText('Protected Website')).toBeInTheDocument();
  });

  it('sends users without the required role to 403', () => {
    useAuthStore.getState().setSession({ user: mockUser(), tokens: mockTokens() });

    renderRoutes('/admin-only');
    expect(screen.getByText('Forbidden Screen')).toBeInTheDocument();
  });

  it('renders protected content for signed-in users', () => {
    useAuthStore.getState().setSession({ user: mockUser(), tokens: mockTokens() });

    renderRoutes('/websites/42');
    expect(screen.getByText('Protected Website')).toBeInTheDocument();
  });
});
