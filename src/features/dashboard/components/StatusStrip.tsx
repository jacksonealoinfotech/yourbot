import { Bot, Code, Globe } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { WEBSITE_TABS, websitePath, type WebsiteTab } from '@/constants/route.constants';
import { useApiKeysQuery } from '@/features/api-keys/hooks/useApiKeys';
import { apiKeyState, lastWidgetUse } from '@/features/api-keys/utils/api-key.utils';
import { useChatbotHealthQuery } from '@/features/chatbot-health/hooks/useChatbotHealth';
import { checkTone, healthStatusMeta } from '@/features/chatbot-health/utils/chatbot-health.utils';
import type { IndexingJob, Website } from '@/features/websites/types/website.types';
import {
  estimateJobProgress,
  isJobActive,
  WEBSITE_STATUS_META,
} from '@/features/websites/utils/website.utils';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/utils/date.utils';
import { formatNumber } from '@/utils/format.utils';

type Tone = 'good' | 'busy' | 'warning' | 'bad' | 'neutral';

const TONE_CLASS: Record<Tone, string> = {
  good: 'bg-[var(--color-success)]',
  busy: 'live-dot bg-[var(--color-primary)]',
  warning: 'bg-[var(--color-warning)]',
  bad: 'bg-[var(--color-error)]',
  neutral: 'bg-[var(--color-border-strong)]',
};

interface Status {
  tone: Tone;
  value: string;
  detail: string;
}

function StatusItem({
  to,
  icon,
  label,
  status,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  /** `null` while loading. */
  status: Status | null;
}) {
  return (
    <Link
      to={to}
      className="group flex min-w-0 items-start gap-3.5 p-5 no-underline transition-colors hover:bg-[var(--color-bg-muted)]"
    >
      <span className="mt-0.5 text-[var(--color-text-muted)] transition-colors group-hover:text-[var(--color-primary)]">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-[var(--color-text-muted)]">{label}</span>
        {status ? (
          <>
            <span className="mt-1 flex items-center gap-2 text-[15px] font-semibold text-[var(--color-text-primary)]">
              <span
                aria-hidden="true"
                className={cn('h-2 w-2 shrink-0 rounded-full', TONE_CLASS[status.tone])}
              />
              {status.value}
            </span>
            <span className="mt-0.5 line-clamp-2 block text-[13px] text-[var(--color-text-secondary)]">
              {status.detail}
            </span>
          </>
        ) : (
          <Skeleton title={false} paragraph={{ rows: 2 }} className="mt-2 block" />
        )}
      </span>
    </Link>
  );
}

function websiteStatus(website: Website, job: IndexingJob | null): Status {
  if (website.is_suspended) {
    return {
      tone: 'bad',
      value: 'Suspended',
      detail: website.suspended_reason ?? 'Suspended by the platform.',
    };
  }
  if (job && isJobActive(job)) {
    return {
      tone: 'busy',
      value: 'Reading your pages',
      detail: `About ${String(estimateJobProgress(job))}% done`,
    };
  }
  const tones: Record<Website['status'], Tone> = {
    pending: 'busy',
    indexing: 'busy',
    ready: 'good',
    partially_ready: 'warning',
    failed: 'bad',
  };
  return {
    tone: tones[website.status],
    value: WEBSITE_STATUS_META[website.status].label,
    detail: website.last_indexed_at
      ? `${formatNumber(website.page_count)} pages, updated ${formatRelativeTime(website.last_indexed_at)}`
      : 'Not read yet',
  };
}

/** Three answers at a glance: is it working, does it know the site, is it on the site. */
export function StatusStrip({
  website,
  latestJob,
}: {
  website: Website;
  latestJob: IndexingJob | null;
}) {
  const healthQuery = useChatbotHealthQuery(website.id);
  const keysQuery = useApiKeysQuery(website.id);
  const path = (tab: WebsiteTab) => websitePath(website.id, tab);

  let chatbot: Status | null = null;
  if (healthQuery.data) {
    const tone = checkTone(
      healthQuery.data.status === 'degraded' ? 'warning' : healthQuery.data.status,
    );
    chatbot = {
      tone:
        healthQuery.data.status === 'down'
          ? 'bad'
          : tone === 'ok'
            ? 'good'
            : tone === 'warning'
              ? 'warning'
              : 'neutral',
      value: healthStatusMeta(healthQuery.data.status).label,
      detail: healthQuery.data.summary,
    };
  } else if (healthQuery.isError) {
    chatbot = { tone: 'neutral', value: 'Unknown', detail: 'The health check could not run.' };
  }

  let install: Status | null = null;
  if (keysQuery.data) {
    const lastUsed = lastWidgetUse(keysQuery.data);
    if (lastUsed) {
      install = {
        tone: 'good',
        value: 'Connected',
        detail: `Chat last opened ${formatRelativeTime(lastUsed)}`,
      };
    } else if (keysQuery.data.some((key) => apiKeyState(key) === 'active')) {
      install = {
        tone: 'warning',
        value: 'Not seen yet',
        detail: 'The code exists, but the chat has not been opened on your website.',
      };
    } else {
      install = {
        tone: 'neutral',
        value: 'Not installed',
        detail: 'Get the code to add the chat to your website.',
      };
    }
  } else if (keysQuery.isError) {
    install = { tone: 'neutral', value: 'Unknown', detail: 'The status could not be loaded.' };
  }

  const iconClass = 'h-[18px] w-[18px]';
  return (
    <section
      aria-label="Status"
      className="surface grid grid-cols-1 divide-y divide-[var(--color-border)] overflow-hidden md:grid-cols-3 md:divide-x md:divide-y-0"
    >
      <StatusItem
        to={path(WEBSITE_TABS.OVERVIEW)}
        icon={<Bot className={iconClass} aria-hidden="true" />}
        label="Chatbot"
        status={chatbot}
      />
      <StatusItem
        to={path(WEBSITE_TABS.INDEXING)}
        icon={<Globe className={iconClass} aria-hidden="true" />}
        label="Website content"
        status={websiteStatus(website, latestJob)}
      />
      <StatusItem
        to={path(WEBSITE_TABS.INSTALL)}
        icon={<Code className={iconClass} aria-hidden="true" />}
        label="On your website"
        status={install}
      />
    </section>
  );
}
