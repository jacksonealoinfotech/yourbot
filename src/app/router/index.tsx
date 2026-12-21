import { Suspense } from 'react';
import { createBrowserRouter, Navigate, type RouteObject, RouterProvider } from 'react-router-dom';

import { ProtectedRoute } from '@/app/router/ProtectedRoute';
import { PublicOnlyRoute } from '@/app/router/PublicOnlyRoute';
import {
  LazyAccountPage,
  LazyForbiddenPage,
  LazyLoginPage,
  LazyNotFoundPage,
  LazyRegisterPage,
} from '@/app/router/routes';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { DEFAULT_AUTHENTICATED_ROUTE, ROUTES } from '@/constants/route.constants';
import { useLogout } from '@/features/auth/hooks/useAuth';
import { AuthLayout, DashboardLayout, MinimalLayout } from '@/layouts';

function withRouteBoundary(element: React.ReactNode) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingSpinner fullScreen label="Loading view..." />}>
        {element}
      </Suspense>
    </ErrorBoundary>
  );
}

function DashboardShell() {
  const logout = useLogout();
  return <DashboardLayout onLogout={logout} />;
}

const appRoutes: RouteObject[] = [
  {
    element: <PublicOnlyRoute />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          {
            path: ROUTES.LOGIN,
            element: withRouteBoundary(<LazyLoginPage />),
          },
          {
            path: ROUTES.REGISTER,
            element: withRouteBoundary(<LazyRegisterPage />),
          },
        ],
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: ROUTES.HOME,
        element: <Navigate to={DEFAULT_AUTHENTICATED_ROUTE} replace />,
      },
      {
        element: <DashboardShell />,
        children: [
          {
            path: ROUTES.ACCOUNT,
            element: withRouteBoundary(<LazyAccountPage />),
          },
        ],
      },
    ],
  },
  {
    element: <MinimalLayout />,
    children: [
      {
        path: ROUTES.FORBIDDEN,
        element: withRouteBoundary(<LazyForbiddenPage />),
      },
      {
        path: ROUTES.NOT_FOUND,
        element: withRouteBoundary(<LazyNotFoundPage />),
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to={ROUTES.NOT_FOUND} replace />,
  },
];

const router = createBrowserRouter(appRoutes);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
