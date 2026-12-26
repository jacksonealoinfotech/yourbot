export const ROUTES = {
  HOME: '/',
  DASHBOARD: '/dashboard',
  LOGIN: '/login',
  REGISTER: '/register',
  WEBSITES: '/websites',
  WEBSITE_NEW: '/websites/new',
  WEBSITE_DETAIL: '/websites/:websiteId',
  DATA_SOURCES: '/data-sources',
  DATA_SOURCE_NEW: '/data-sources/new',
  DATA_SOURCE_DETAIL: '/data-sources/:sourceId',
  DATA_SOURCE_TABLES: '/data-sources/:sourceId/tables',
  ACCOUNT: '/account',
  FORBIDDEN: '/403',
  NOT_FOUND: '/404',
} as const;

export type AppRoutePath = (typeof ROUTES)[keyof typeof ROUTES];

/** Where a signed-in user lands by default (after sign-in, or when opening `/`). */
export const DEFAULT_AUTHENTICATED_ROUTE: string = ROUTES.DASHBOARD;

/** Sections of the website detail screen; each is a nested route `/websites/:id/<tab>`. */
export const WEBSITE_TABS = {
  OVERVIEW: 'overview',
  INDEXING: 'indexing',
  PAGES: 'pages',
  CONTACTS: 'contacts',
  PLAYGROUND: 'playground',
  BEHAVIOR: 'behavior',
  TRAINING: 'training',
  INSTALL: 'install',
  CONVERSATIONS: 'conversations',
  ANALYTICS: 'analytics',
  FAILURES: 'failures',
  BLOCKS: 'blocked',
  API_KEYS: 'api-keys',
  DATABASES: 'databases',
  SETTINGS: 'settings',
} as const;

export type WebsiteTab = (typeof WEBSITE_TABS)[keyof typeof WEBSITE_TABS];

export function websitePath(websiteId: string, tab: WebsiteTab = WEBSITE_TABS.OVERVIEW): string {
  return `${ROUTES.WEBSITES}/${encodeURIComponent(websiteId)}/${tab}`;
}

export function dataSourcePath(sourceId: string): string {
  return `${ROUTES.DATA_SOURCES}/${encodeURIComponent(sourceId)}`;
}

export function dataSourceTablesPath(sourceId: string): string {
  return `${dataSourcePath(sourceId)}/tables`;
}

/** The add wizard, optionally with websites already linked (`?website=<id>`). */
export function newDataSourcePath(websiteId?: string): string {
  return websiteId
    ? `${ROUTES.DATA_SOURCE_NEW}?website=${encodeURIComponent(websiteId)}`
    : ROUTES.DATA_SOURCE_NEW;
}
