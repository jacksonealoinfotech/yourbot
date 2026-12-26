import {
  Activity,
  Ban,
  BookOpen,
  Code2,
  Contact,
  Database,
  FileText,
  Globe,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  type LucideIcon,
  MessagesSquare,
  Play,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  TriangleAlert,
  UserCog,
} from 'lucide-react';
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
    key: 'dashboard',
    label: 'Dashboard',
    path: ROUTES.DASHBOARD,
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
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
  icon: LucideIcon;
}

export interface WebsiteTabGroup {
  key: string;
  /** Heading above the group; the first group has none. */
  label?: string;
  items: WebsiteTabItem[];
}

/** Sections of the website detail screen, grouped by what the owner is trying to do. */
export const WEBSITE_TAB_GROUPS: WebsiteTabGroup[] = [
  {
    key: 'overview',
    items: [{ key: WEBSITE_TABS.OVERVIEW, label: 'Overview', icon: BookOpen }],
  },
  {
    key: 'chatbot',
    label: 'Chatbot',
    items: [
      { key: WEBSITE_TABS.PLAYGROUND, label: 'Playground', icon: Play },
      { key: WEBSITE_TABS.BEHAVIOR, label: 'Behavior', icon: SlidersHorizontal },
      { key: WEBSITE_TABS.TRAINING, label: 'Improve answers', icon: GraduationCap },
      { key: WEBSITE_TABS.INSTALL, label: 'Install', icon: Code2 },
    ],
  },
  {
    key: 'insights',
    label: 'Insights',
    items: [
      { key: WEBSITE_TABS.CONVERSATIONS, label: 'Conversations', icon: MessagesSquare },
      { key: WEBSITE_TABS.ANALYTICS, label: 'Analytics', icon: Activity },
      { key: WEBSITE_TABS.FAILURES, label: 'Failures', icon: TriangleAlert },
      { key: WEBSITE_TABS.BLOCKS, label: 'Blocked', icon: Ban },
    ],
  },
  {
    key: 'knowledge',
    label: 'Knowledge',
    items: [
      { key: WEBSITE_TABS.INDEXING, label: 'Indexing', icon: RefreshCw },
      { key: WEBSITE_TABS.PAGES, label: 'Pages', icon: FileText },
      { key: WEBSITE_TABS.CONTACTS, label: 'Contacts', icon: Contact },
      { key: WEBSITE_TABS.DATABASES, label: 'Databases', icon: Database },
    ],
  },
  {
    key: 'manage',
    label: 'Manage',
    items: [
      { key: WEBSITE_TABS.API_KEYS, label: 'API keys', icon: KeyRound },
      { key: WEBSITE_TABS.SETTINGS, label: 'Settings', icon: Settings },
    ],
  },
];

/** The same sections as one list, in display order. */
export const WEBSITE_TAB_ITEMS: WebsiteTabItem[] = WEBSITE_TAB_GROUPS.flatMap(
  (group) => group.items,
);
