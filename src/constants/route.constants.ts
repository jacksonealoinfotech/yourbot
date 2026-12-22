export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  WEBSITES: '/websites',
  WEBSITE_NEW: '/websites/new',
  WEBSITE_DETAIL: '/websites/:websiteId',
  ACCOUNT: '/account',
  FORBIDDEN: '/403',
  NOT_FOUND: '/404',
} as const;

export type AppRoutePath = (typeof ROUTES)[keyof typeof ROUTES];

/** Where a signed-in user lands by default (after sign-in, or when opening `/`). */
export const DEFAULT_AUTHENTICATED_ROUTE: string = ROUTES.WEBSITES;

/** Sections of the website detail screen; each is a nested route `/websites/:id/<tab>`. */
export const WEBSITE_TABS = {
  OVERVIEW: 'overview',
  INDEXING: 'indexing',
  PAGES: 'pages',
  CONTACTS: 'contacts',
  PLAYGROUND: 'playground',
  CONVERSATIONS: 'conversations',
  ANALYTICS: 'analytics',
  FAILURES: 'failures',
  BLOCKS: 'blocked',
  API_KEYS: 'api-keys',
  SETTINGS: 'settings',
} as const;

export type WebsiteTab = (typeof WEBSITE_TABS)[keyof typeof WEBSITE_TABS];

export function websitePath(websiteId: string, tab: WebsiteTab = WEBSITE_TABS.OVERVIEW): string {
  return `${ROUTES.WEBSITES}/${encodeURIComponent(websiteId)}/${tab}`;
}
