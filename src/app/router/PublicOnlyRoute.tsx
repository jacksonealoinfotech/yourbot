import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { useAuthStatus, useIsAuthenticated } from '@/stores/auth.store';
import { resolveReturnPath } from '@/utils/navigation.utils';

export interface PublicOnlyRouteProps {
  children?: ReactNode;
}

export function PublicOnlyRoute({ children }: PublicOnlyRouteProps) {
  const location = useLocation();
  const status = useAuthStatus();
  const isAuthenticated = useIsAuthenticated();

  if (status === 'idle' || status === 'initializing') {
    return <LoadingSpinner fullScreen label="Loading..." />;
  }

  if (isAuthenticated) {
    // Signing in on /login lands here first: continue to the page the user originally asked for.
    return <Navigate to={resolveReturnPath(location.state)} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
