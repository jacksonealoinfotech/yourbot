import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import type { UserRole } from '@/constants/app.constants';
import { ROUTES } from '@/constants/route.constants';
import { hasRequiredRole, useAuthStatus, useAuthUser } from '@/stores/auth.store';

export interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children?: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const location = useLocation();
  const status = useAuthStatus();
  const user = useAuthUser();

  if (status === 'idle' || status === 'initializing') {
    return <LoadingSpinner fullScreen label="Verifying session..." />;
  }

  if (status !== 'authenticated' || !user) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }

  if (!hasRequiredRole(user, allowedRoles)) {
    return <Navigate to={ROUTES.FORBIDDEN} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
