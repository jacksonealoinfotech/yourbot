import { ArrowUpRight, Plus } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { ExternalLink } from '@/components/common/ExternalLink';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageSkeleton } from '@/components/feedback/PageSkeleton';
import { PageContainer, PageHeader } from '@/components/layout';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { ROUTES, websitePath } from '@/constants/route.constants';
import {
  QuestionsToAnswer,
  RecentConversations,
} from '@/features/dashboard/components/ActivityLists';
import { QuickActions } from '@/features/dashboard/components/QuickActions';
import { SetupChecklist } from '@/features/dashboard/components/SetupChecklist';
import { StatusStrip } from '@/features/dashboard/components/StatusStrip';
import { UsageOverview } from '@/features/dashboard/components/UsageOverview';
import { WelcomeSetup } from '@/features/dashboard/components/WelcomeSetup';
import {
  useRefetchOnJobFinished,
  useWebsitesQuery,
  useWebsiteStatusQuery,
} from '@/features/websites/hooks/useWebsites';
import type { Website } from '@/features/websites/types/website.types';
import { useAuthUser } from '@/stores/auth.store';
import { getSafeErrorMessage } from '@/utils/error.utils';

/** The chosen website lives in the URL, so the page can be linked and reloaded. */
const WEBSITE_PARAM = 'website';
/** The API's largest page; accounts with more switch from the Websites list. */
const WEBSITES_PAGE_SIZE = 100;

function WebsiteDashboard({ website }: { website: Website }) {
  const statusQuery = useWebsiteStatusQuery(website.id);
  const latestJob = statusQuery.data?.latest_job ?? null;
  useRefetchOnJobFinished(website.id, latestJob);

  return (
    <div className="space-y-6">
      <SetupChecklist website={website} />
      <StatusStrip website={website} latestJob={latestJob} />
      <QuickActions websiteId={website.id} />
      <UsageOverview websiteId={website.id} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <RecentConversations websiteId={website.id} />
        <QuestionsToAnswer websiteId={website.id} />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthUser();
  const [searchParams, setSearchParams] = useSearchParams();
  const websitesQuery = useWebsitesQuery({ page: 1, page_size: WEBSITES_PAGE_SIZE });

  if (websitesQuery.isPending) {
    return (
      <PageContainer>
        <PageSkeleton variant="dashboard" />
      </PageContainer>
    );
  }

  if (!websitesQuery.data) {
    return (
      <PageContainer>
        <PageHeader title="Dashboard" />
        <ErrorState
          title="Couldn't load your websites"
          description={getSafeErrorMessage(websitesQuery.error)}
          onRetry={() => void websitesQuery.refetch()}
        />
      </PageContainer>
    );
  }

  const websites = websitesQuery.data.items;
  const selected =
    websites.find((website) => website.id === searchParams.get(WEBSITE_PARAM)) ?? websites[0];

  if (!selected) {
    return (
      <PageContainer>
        <WelcomeSetup firstName={user?.full_name.trim().split(/\s+/)[0] ?? ''} />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Dashboard"
        meta={
          <>
            {websites.length > 1 ? null : (
              <span className="font-medium text-[var(--color-text-primary)]">{selected.name}</span>
            )}
            <ExternalLink
              href={selected.root_url}
              className="inline-flex items-center gap-1 text-[var(--color-text-muted)] hover:text-[var(--color-primary)]"
            >
              {selected.domain}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </ExternalLink>
          </>
        }
        actions={
          <>
            {websites.length > 1 ? (
              <Select
                aria-label="Website"
                className="w-52"
                value={selected.id}
                options={websites.map((website) => ({ value: website.id, label: website.name }))}
                onChange={(websiteId) => {
                  setSearchParams({ [WEBSITE_PARAM]: websiteId }, { replace: true });
                }}
              />
            ) : null}
            <Button
              variant="outline"
              onClick={() => {
                void navigate(websitePath(selected.id));
              }}
            >
              Manage website
            </Button>
            <Button
              variant="primary"
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                void navigate(ROUTES.WEBSITE_NEW);
              }}
            >
              Add website
            </Button>
          </>
        }
      />
      <WebsiteDashboard key={selected.id} website={selected} />
    </PageContainer>
  );
}
