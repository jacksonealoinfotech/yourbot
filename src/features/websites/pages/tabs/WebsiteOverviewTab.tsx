import { Alert } from 'antd';
import { Clock, Contact, FileText, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';

import { StatCard } from '@/components/data-display/StatCard';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { ChatbotHealthCard } from '@/features/chatbot-health/components/ChatbotHealthCard';
import { JobProgress } from '@/features/websites/components/JobProgress';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import type { CrawlSettingsOut } from '@/features/websites/types/website.types';
import { isWebsiteChatReady } from '@/features/websites/utils/website.utils';
import { formatDateTime, formatRelativeTime } from '@/utils/date.utils';

const numberFormatter = new Intl.NumberFormat();

const RENDER_LABELS: Record<CrawlSettingsOut['render_javascript'], string> = {
  never: 'Never',
  auto: 'Auto',
  always: 'Always',
};

function listOrNone(values: string[]): string {
  return values.length > 0 ? values.join(', ') : 'None';
}

export function WebsiteOverviewTab() {
  const { website, latestJob, statusQuery } = useWebsiteDetailContext();
  const config = website.crawl_config;

  const configRows: { label: string; value: string }[] = [
    { label: 'Max pages', value: numberFormatter.format(config.max_pages) },
    { label: 'Max depth', value: String(config.max_depth) },
    { label: 'Request delay', value: `${numberFormatter.format(config.request_delay_ms)} ms` },
    { label: 'Sitemap', value: config.use_sitemap ? 'Used' : 'Not used' },
    { label: 'JavaScript rendering', value: RENDER_LABELS[config.render_javascript] },
    { label: 'Extra domains', value: listOrNone(config.allowed_domains) },
    { label: 'Include patterns', value: listOrNone(config.include_patterns) },
    { label: 'Exclude patterns', value: listOrNone(config.exclude_patterns) },
  ];

  return (
    <div className="space-y-5">
      {!isWebsiteChatReady(website) && !website.is_suspended ? (
        <Alert
          type="info"
          showIcon
          title="The chatbot isn't ready yet"
          description="It starts answering once the first indexing job finishes."
        />
      ) : null}

      <ChatbotHealthCard websiteId={website.id} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Pages indexed"
          value={numberFormatter.format(website.page_count)}
          icon={<FileText className="h-5 w-5" aria-hidden="true" />}
        />
        <StatCard
          title="Chunks"
          value={numberFormatter.format(website.chunk_count)}
          icon={<Layers className="h-5 w-5" aria-hidden="true" />}
        />
        <StatCard
          title="Contacts"
          value={numberFormatter.format(website.contact_count)}
          icon={<Contact className="h-5 w-5" aria-hidden="true" />}
        />
        <StatCard
          title="Last indexed"
          value={website.last_indexed_at ? formatRelativeTime(website.last_indexed_at) : 'Never'}
          subtitle={website.last_indexed_at ? formatDateTime(website.last_indexed_at) : undefined}
          icon={<Clock className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <Card
        title="Latest indexing job"
        extra={
          <Link
            to={websitePath(website.id, WEBSITE_TABS.INDEXING)}
            className="text-sm text-[var(--color-primary)] hover:underline"
          >
            View history
          </Link>
        }
      >
        {statusQuery.isPending ? (
          <Skeleton paragraph={{ rows: 3 }} />
        ) : latestJob ? (
          <JobProgress job={latestJob} />
        ) : (
          <p className="text-sm text-[var(--color-text-secondary)]">No indexing job yet.</p>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card title="Details">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-[var(--color-text-muted)]">Domain</dt>
              <dd className="text-[var(--color-text-primary)]">{website.domain}</dd>
            </div>
            <div>
              <dt className="text-[var(--color-text-muted)]">Added</dt>
              <dd className="text-[var(--color-text-primary)]">
                {formatDateTime(website.created_at)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--color-text-muted)]">Last refresh requested</dt>
              <dd className="text-[var(--color-text-primary)]">
                {website.last_refresh_requested_at
                  ? formatDateTime(website.last_refresh_requested_at)
                  : 'Never'}
              </dd>
            </div>
          </dl>
        </Card>

        <Card
          title="Crawl settings"
          extra={
            <Link
              to={websitePath(website.id, WEBSITE_TABS.SETTINGS)}
              className="text-sm text-[var(--color-primary)] hover:underline"
            >
              Edit
            </Link>
          }
        >
          <dl className="grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
            {configRows.map((row) => (
              <div key={row.label} className="min-w-0">
                <dt className="text-[var(--color-text-muted)]">{row.label}</dt>
                <dd className="break-words text-[var(--color-text-primary)]">{row.value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
