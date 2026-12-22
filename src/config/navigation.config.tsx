import { Database, Globe, UserCog } from 'lucide-react';
import type { ReactNode } from 'react';

import type { UserRole } from '@/constants/app.constants';
import { ROUTES, WEBSITE_TABS, type WebsiteTab } from '@/constants/route.constants';

export interface NavItem {
  key: string;
  label: string;
  path: string;
  icon: ReactNode;
  roles?: UserRole[];
  /** Highlight only on an exact path match (default: also on nested paths). */
  end?: boolean;
}

export const DASHBOARD_NAV_ITEMS: NavItem[] = [
  {
    key: 'websites',
    label: 'Websites',
    path: ROUTES.WEBSITES,
    icon: <Globe className="h-4 w-4" aria-hidden="true" />,
  },
  {
    key: 'data-sources',
    label: 'Data sources',
    path: ROUTES.DATA_SOURCES,
    icon: <Database className="h-4 w-4" aria-hidden="true" />,
  },
  {
    key: 'account',
    label: 'Account',
    path: ROUTES.ACCOUNT,
    icon: <UserCog className="h-4 w-4" aria-hidden="true" />,
  },
];

export interface WebsiteTabItem {
  key: WebsiteTab;
  label: string;
}

/** Sections of the website detail screen, in display order. */
export const WEBSITE_TAB_ITEMS: WebsiteTabItem[] = [
  { key: WEBSITE_TABS.OVERVIEW, label: 'Overview' },
  { key: WEBSITE_TABS.INDEXING, label: 'Indexing' },
  { key: WEBSITE_TABS.PAGES, label: 'Pages' },
  { key: WEBSITE_TABS.CONTACTS, label: 'Contacts' },
  { key: WEBSITE_TABS.PLAYGROUND, label: 'Playground' },
  { key: WEBSITE_TABS.CONVERSATIONS, label: 'Conversations' },
  { key: WEBSITE_TABS.ANALYTICS, label: 'Analytics' },
  { key: WEBSITE_TABS.FAILURES, label: 'Failures' },
  { key: WEBSITE_TABS.BLOCKS, label: 'Blocked' },
  { key: WEBSITE_TABS.DATABASES, label: 'Databases' },
  { key: WEBSITE_TABS.API_KEYS, label: 'API keys & embed' },
  { key: WEBSITE_TABS.SETTINGS, label: 'Settings' },
];
