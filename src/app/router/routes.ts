import { lazy } from 'react';

export const LazyLoginPage = lazy(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);

export const LazyRegisterPage = lazy(() =>
  import('@/features/auth/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);

export const LazyAccountPage = lazy(() =>
  import('@/features/account/pages/AccountPage').then((m) => ({ default: m.AccountPage })),
);

export const LazyForbiddenPage = lazy(() =>
  import('@/app/pages/ForbiddenPage').then((m) => ({ default: m.ForbiddenPage })),
);

export const LazyNotFoundPage = lazy(() =>
  import('@/app/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);

export const LazyWebsitesPage = lazy(() =>
  import('@/features/websites/pages/WebsitesPage').then((m) => ({ default: m.WebsitesPage })),
);

export const LazyAddWebsitePage = lazy(() =>
  import('@/features/websites/pages/AddWebsitePage').then((m) => ({ default: m.AddWebsitePage })),
);

export const LazyWebsiteDetailPage = lazy(() =>
  import('@/features/websites/pages/WebsiteDetailPage').then((m) => ({
    default: m.WebsiteDetailPage,
  })),
);

export const LazyWebsiteOverviewTab = lazy(() =>
  import('@/features/websites/pages/tabs/WebsiteOverviewTab').then((m) => ({
    default: m.WebsiteOverviewTab,
  })),
);

export const LazyWebsiteIndexingTab = lazy(() =>
  import('@/features/websites/pages/tabs/WebsiteIndexingTab').then((m) => ({
    default: m.WebsiteIndexingTab,
  })),
);

export const LazyWebsitePagesTab = lazy(() =>
  import('@/features/websites/pages/tabs/WebsitePagesTab').then((m) => ({
    default: m.WebsitePagesTab,
  })),
);

export const LazyWebsiteContactsTab = lazy(() =>
  import('@/features/websites/pages/tabs/WebsiteContactsTab').then((m) => ({
    default: m.WebsiteContactsTab,
  })),
);

export const LazyWebsiteSettingsTab = lazy(() =>
  import('@/features/websites/pages/tabs/WebsiteSettingsTab').then((m) => ({
    default: m.WebsiteSettingsTab,
  })),
);

export const LazyApiKeysTab = lazy(() =>
  import('@/features/api-keys/pages/ApiKeysTab').then((m) => ({ default: m.ApiKeysTab })),
);

export const LazyPlaygroundTab = lazy(() =>
  import('@/features/chat/pages/PlaygroundTab').then((m) => ({ default: m.PlaygroundTab })),
);

export const LazyConversationsTab = lazy(() =>
  import('@/features/chat/pages/ConversationsTab').then((m) => ({
    default: m.ConversationsTab,
  })),
);

export const LazyAnalyticsTab = lazy(() =>
  import('@/features/analytics/pages/AnalyticsTab').then((m) => ({ default: m.AnalyticsTab })),
);

export const LazyFailuresTab = lazy(() =>
  import('@/features/failures/pages/FailuresTab').then((m) => ({ default: m.FailuresTab })),
);

export const LazyBlocksTab = lazy(() =>
  import('@/features/blocks/pages/BlocksTab').then((m) => ({ default: m.BlocksTab })),
);

export const LazyDataSourcesPage = lazy(() =>
  import('@/features/data-sources/pages/DataSourcesPage').then((m) => ({
    default: m.DataSourcesPage,
  })),
);

export const LazyAddDataSourcePage = lazy(() =>
  import('@/features/data-sources/pages/AddDataSourcePage').then((m) => ({
    default: m.AddDataSourcePage,
  })),
);

export const LazyDataSourceDetailPage = lazy(() =>
  import('@/features/data-sources/pages/DataSourceDetailPage').then((m) => ({
    default: m.DataSourceDetailPage,
  })),
);

export const LazyDataSourceTablesPage = lazy(() =>
  import('@/features/data-sources/pages/DataSourceTablesPage').then((m) => ({
    default: m.DataSourceTablesPage,
  })),
);

export const LazyWebsiteDatabasesTab = lazy(() =>
  import('@/features/data-sources/pages/WebsiteDatabasesTab').then((m) => ({
    default: m.WebsiteDatabasesTab,
  })),
);
