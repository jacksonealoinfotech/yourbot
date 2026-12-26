import { type ComponentType, lazy, type LazyExoticComponent } from 'react';

import { ROUTES } from '@/constants/route.constants';

type PreloadableComponent<T extends ComponentType> = LazyExoticComponent<T> & {
  /** Starts downloading the route's chunk; safe to call any number of times. */
  preload: () => Promise<unknown>;
};

/** `React.lazy` with a `preload()` so a route can be fetched on hover, before the click. */
function lazyWithPreload<T extends ComponentType>(
  factory: () => Promise<{ default: T }>,
): PreloadableComponent<T> {
  let pending: Promise<{ default: T }> | undefined;
  const load = () => (pending ??= factory());
  const component = lazy(load) as PreloadableComponent<T>;
  component.preload = load;
  return component;
}

export const LazyLoginPage = lazyWithPreload(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);

export const LazyRegisterPage = lazyWithPreload(() =>
  import('@/features/auth/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);

export const LazyAccountPage = lazyWithPreload(() =>
  import('@/features/account/pages/AccountPage').then((m) => ({ default: m.AccountPage })),
);

export const LazyForbiddenPage = lazyWithPreload(() =>
  import('@/app/pages/ForbiddenPage').then((m) => ({ default: m.ForbiddenPage })),
);

export const LazyNotFoundPage = lazyWithPreload(() =>
  import('@/app/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);

export const LazyDashboardPage = lazyWithPreload(() =>
  import('@/features/dashboard/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);

export const LazyWebsitesPage = lazyWithPreload(() =>
  import('@/features/websites/pages/WebsitesPage').then((m) => ({ default: m.WebsitesPage })),
);

export const LazyAddWebsitePage = lazyWithPreload(() =>
  import('@/features/websites/pages/AddWebsitePage').then((m) => ({ default: m.AddWebsitePage })),
);

export const LazyWebsiteDetailPage = lazyWithPreload(() =>
  import('@/features/websites/pages/WebsiteDetailPage').then((m) => ({
    default: m.WebsiteDetailPage,
  })),
);

export const LazyWebsiteOverviewTab = lazyWithPreload(() =>
  import('@/features/websites/pages/tabs/WebsiteOverviewTab').then((m) => ({
    default: m.WebsiteOverviewTab,
  })),
);

export const LazyWebsiteIndexingTab = lazyWithPreload(() =>
  import('@/features/websites/pages/tabs/WebsiteIndexingTab').then((m) => ({
    default: m.WebsiteIndexingTab,
  })),
);

export const LazyWebsitePagesTab = lazyWithPreload(() =>
  import('@/features/websites/pages/tabs/WebsitePagesTab').then((m) => ({
    default: m.WebsitePagesTab,
  })),
);

export const LazyWebsiteContactsTab = lazyWithPreload(() =>
  import('@/features/websites/pages/tabs/WebsiteContactsTab').then((m) => ({
    default: m.WebsiteContactsTab,
  })),
);

export const LazyWebsiteSettingsTab = lazyWithPreload(() =>
  import('@/features/websites/pages/tabs/WebsiteSettingsTab').then((m) => ({
    default: m.WebsiteSettingsTab,
  })),
);

export const LazyInstallTab = lazyWithPreload(() =>
  import('@/features/install/pages/InstallTab').then((m) => ({ default: m.InstallTab })),
);

export const LazyTrainingTab = lazyWithPreload(() =>
  import('@/features/training/pages/TrainingTab').then((m) => ({ default: m.TrainingTab })),
);

export const LazyBehaviorTab = lazyWithPreload(() =>
  import('@/features/training/pages/BehaviorTab').then((m) => ({ default: m.BehaviorTab })),
);

export const LazyApiKeysTab = lazyWithPreload(() =>
  import('@/features/api-keys/pages/ApiKeysTab').then((m) => ({ default: m.ApiKeysTab })),
);

export const LazyPlaygroundTab = lazyWithPreload(() =>
  import('@/features/chat/pages/PlaygroundTab').then((m) => ({ default: m.PlaygroundTab })),
);

export const LazyConversationsTab = lazyWithPreload(() =>
  import('@/features/chat/pages/ConversationsTab').then((m) => ({
    default: m.ConversationsTab,
  })),
);

export const LazyAnalyticsTab = lazyWithPreload(() =>
  import('@/features/analytics/pages/AnalyticsTab').then((m) => ({ default: m.AnalyticsTab })),
);

export const LazyFailuresTab = lazyWithPreload(() =>
  import('@/features/failures/pages/FailuresTab').then((m) => ({ default: m.FailuresTab })),
);

export const LazyBlocksTab = lazyWithPreload(() =>
  import('@/features/blocks/pages/BlocksTab').then((m) => ({ default: m.BlocksTab })),
);

export const LazyDataSourcesPage = lazyWithPreload(() =>
  import('@/features/data-sources/pages/DataSourcesPage').then((m) => ({
    default: m.DataSourcesPage,
  })),
);

export const LazyAddDataSourcePage = lazyWithPreload(() =>
  import('@/features/data-sources/pages/AddDataSourcePage').then((m) => ({
    default: m.AddDataSourcePage,
  })),
);

export const LazyDataSourceDetailPage = lazyWithPreload(() =>
  import('@/features/data-sources/pages/DataSourceDetailPage').then((m) => ({
    default: m.DataSourceDetailPage,
  })),
);

export const LazyDataSourceTablesPage = lazyWithPreload(() =>
  import('@/features/data-sources/pages/DataSourceTablesPage').then((m) => ({
    default: m.DataSourceTablesPage,
  })),
);

export const LazyWebsiteDatabasesTab = lazyWithPreload(() =>
  import('@/features/data-sources/pages/WebsiteDatabasesTab').then((m) => ({
    default: m.WebsiteDatabasesTab,
  })),
);

/** Top-level destinations whose chunks are fetched on hover/focus of their nav link. */
const ROUTE_PRELOADERS: Record<string, () => Promise<unknown>> = {
  [ROUTES.DASHBOARD]: LazyDashboardPage.preload,
  [ROUTES.WEBSITES]: LazyWebsitesPage.preload,
  [ROUTES.DATA_SOURCES]: LazyDataSourcesPage.preload,
  [ROUTES.ACCOUNT]: LazyAccountPage.preload,
};

export function preloadRoute(path: string): void {
  void ROUTE_PRELOADERS[path]?.().catch(() => undefined);
}
