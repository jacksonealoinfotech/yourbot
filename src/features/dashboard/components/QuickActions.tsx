import { Code, FlaskConical, SlidersHorizontal, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

import { WEBSITE_TABS, websitePath } from '@/constants/route.constants';

const ACTIONS = [
  { tab: WEBSITE_TABS.PLAYGROUND, label: 'Test your chatbot', icon: FlaskConical },
  { tab: WEBSITE_TABS.TRAINING, label: 'Improve answers', icon: Sparkles },
  { tab: WEBSITE_TABS.BEHAVIOR, label: 'Set the rules', icon: SlidersHorizontal },
  { tab: WEBSITE_TABS.INSTALL, label: 'Look and install code', icon: Code },
];

export function QuickActions({ websiteId }: { websiteId: string }) {
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {ACTIONS.map(({ tab, label, icon: Icon }) => (
        <Link
          key={tab}
          to={websitePath(websiteId, tab)}
          className="surface group flex items-center gap-3 px-4 py-3 text-sm font-medium text-[var(--color-text-primary)] no-underline transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
        >
          <Icon
            className="h-4 w-4 shrink-0 text-[var(--color-text-muted)] transition-colors group-hover:text-[var(--color-primary)]"
            aria-hidden="true"
          />
          {label}
        </Link>
      ))}
    </nav>
  );
}
