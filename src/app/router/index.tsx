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
  LazyBehaviorTab,
  LazyBlocksTab,
  LazyConversationsTab,
  LazyDashboardPage,
  LazyDataSourceDetailPage,
  LazyDataSourcesPage,
  LazyDataSourceTablesPage,
  LazyFailuresTab,
  LazyForbiddenPage,
  LazyInstallTab,
  LazyLoginPage,
  LazyNotFoundPage,
  LazyPlaygroundTab,
  LazyRegisterPage,
  LazyTrainingTab,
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
import { PageSkeleton, type PageSkeletonProps } from '@/components/feedback/PageSkeleton';
import { DEFAULT_AUTHENTICATED_ROUTE, ROUTES, WEBSITE_TABS } from '@/constants/route.constants';
import { useLogout } from '@/features/auth/hooks/useAuth';
import { AuthLayout, DashboardLayout, MinimalLayout } from '@/layouts';

/** Route chunks load inside their layout, so a layout-shaped skeleton keeps the shell on screen. */
function withRouteBoundary(
  element: React.ReactNode,
  variant: PageSkeletonProps['variant'] = 'page',
) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageSkeleton variant={variant} label="Loading view..." />}>
        {element}
      </Suspense>
    </ErrorBoundary>
  );
}

/** Tabs load inside the detail page, so their fallback fills only the tab panel. */
function withTabBoundary(element: React.ReactNode) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageSkeleton variant="tab" />}>{element}</Suspense>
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
            element: withRouteBoundary(<LazyLoginPage />, 'form'),
          },
          {
            path: ROUTES.REGISTER,
            element: withRouteBoundary(<LazyRegisterPage />, 'form'),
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
            path: ROUTES.DASHBOARD,
            element: withRouteBoundary(<LazyDashboardPage />, 'dashboard'),
          },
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
              { path: WEBSITE_TABS.BEHAVIOR, element: withTabBoundary(<LazyBehaviorTab />) },
              { path: WEBSITE_TABS.TRAINING, element: withTabBoundary(<LazyTrainingTab />) },
              { path: WEBSITE_TABS.INSTALL, element: withTabBoundary(<LazyInstallTab />) },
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
        element: withRouteBoundary(<LazyForbiddenPage />, 'form'),
      },
      {
        path: ROUTES.NOT_FOUND,
        element: withRouteBoundary(<LazyNotFoundPage />, 'form'),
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
