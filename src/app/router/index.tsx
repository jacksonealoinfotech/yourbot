import { Suspense } from 'react';
import { createBrowserRouter, Navigate, type RouteObject, RouterProvider } from 'react-router-dom';

import { ProtectedRoute } from '@/app/router/ProtectedRoute';
import { PublicOnlyRoute } from '@/app/router/PublicOnlyRoute';
import {
  LazyAccountPage,
  LazyAddDataSourcePage,
  LazyAddWebsitePage,
  LazyAnalyticsTab,
  LazyApiKeysTab,
  LazyBlocksTab,
  LazyConversationsTab,
  LazyDataSourceDetailPage,
  LazyDataSourcesPage,
  LazyDataSourceTablesPage,
  LazyFailuresTab,
  LazyForbiddenPage,
  LazyLoginPage,
  LazyNotFoundPage,
  LazyPlaygroundTab,
  LazyRegisterPage,
  LazyWebsiteContactsTab,
  LazyWebsiteDatabasesTab,
  LazyWebsiteDetailPage,
  LazyWebsiteIndexingTab,
  LazyWebsiteOverviewTab,
  LazyWebsitePagesTab,
  LazyWebsiteSettingsTab,
  LazyWebsitesPage,
} from '@/app/router/routes';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { DEFAULT_AUTHENTICATED_ROUTE, ROUTES, WEBSITE_TABS } from '@/constants/route.constants';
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

/** Tabs load inside the detail page, so their fallback is inline rather than full screen. */
function withTabBoundary(element: React.ReactNode) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingSpinner label="Loading..." />}>{element}</Suspense>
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
            path: ROUTES.WEBSITES,
            element: withRouteBoundary(<LazyWebsitesPage />),
          },
          {
            path: ROUTES.WEBSITE_NEW,
            element: withRouteBoundary(<LazyAddWebsitePage />),
          },
          {
            path: ROUTES.WEBSITE_DETAIL,
            element: withRouteBoundary(<LazyWebsiteDetailPage />),
            children: [
              { index: true, element: <Navigate to={WEBSITE_TABS.OVERVIEW} replace /> },
              {
                path: WEBSITE_TABS.OVERVIEW,
                element: withTabBoundary(<LazyWebsiteOverviewTab />),
              },
              {
                path: WEBSITE_TABS.INDEXING,
                element: withTabBoundary(<LazyWebsiteIndexingTab />),
              },
              { path: WEBSITE_TABS.PAGES, element: withTabBoundary(<LazyWebsitePagesTab />) },
              {
                path: WEBSITE_TABS.CONTACTS,
                element: withTabBoundary(<LazyWebsiteContactsTab />),
              },
              { path: WEBSITE_TABS.PLAYGROUND, element: withTabBoundary(<LazyPlaygroundTab />) },
              {
                path: WEBSITE_TABS.CONVERSATIONS,
                element: withTabBoundary(<LazyConversationsTab />),
              },
              { path: WEBSITE_TABS.ANALYTICS, element: withTabBoundary(<LazyAnalyticsTab />) },
              { path: WEBSITE_TABS.FAILURES, element: withTabBoundary(<LazyFailuresTab />) },
              { path: WEBSITE_TABS.BLOCKS, element: withTabBoundary(<LazyBlocksTab />) },
              {
                path: WEBSITE_TABS.DATABASES,
                element: withTabBoundary(<LazyWebsiteDatabasesTab />),
              },
              { path: WEBSITE_TABS.API_KEYS, element: withTabBoundary(<LazyApiKeysTab />) },
              {
                path: WEBSITE_TABS.SETTINGS,
                element: withTabBoundary(<LazyWebsiteSettingsTab />),
              },
              { path: '*', element: <Navigate to={WEBSITE_TABS.OVERVIEW} replace /> },
            ],
          },
          {
            path: ROUTES.DATA_SOURCES,
            element: withRouteBoundary(<LazyDataSourcesPage />),
          },
          {
            path: ROUTES.DATA_SOURCE_NEW,
            element: withRouteBoundary(<LazyAddDataSourcePage />),
          },
          {
            path: ROUTES.DATA_SOURCE_DETAIL,
            element: withRouteBoundary(<LazyDataSourceDetailPage />),
          },
          {
            path: ROUTES.DATA_SOURCE_TABLES,
            element: withRouteBoundary(<LazyDataSourceTablesPage />),
          },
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
