import { UserCog } from 'lucide-react';
import type { ReactNode } from 'react';

import type { UserRole } from '@/constants/app.constants';
import { ROUTES } from '@/constants/route.constants';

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
    key: 'account',
    label: 'Account',
    path: ROUTES.ACCOUNT,
    icon: <UserCog className="h-4 w-4" aria-hidden="true" />,
  },
];
