import { useQueryClient } from '@tanstack/react-query';
import { Alert } from 'antd';
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';

import { ExternalLink } from '@/components/common/ExternalLink';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageSkeleton } from '@/components/feedback/PageSkeleton';
import { PageContainer, PageHeader } from '@/components/layout';
import { Button } from '@/components/ui/Button';
import { WEBSITE_TAB_ITEMS } from '@/config/navigation.config';
import { HTTP_STATUS } from '@/constants/api.constants';
import { ROUTES, WEBSITE_TABS, websitePath, type WebsiteTab } from '@/constants/route.constants';
import { RefreshWebsiteButton } from '@/features/websites/components/RefreshWebsiteButton';
import { WebsiteStatusTag } from '@/features/websites/components/StatusTags';
import { WebsiteSectionNav } from '@/features/websites/components/WebsiteSectionNav';
import {
  useRefetchOnJobFinished,
  useWebsiteQuery,
  useWebsiteStatusQuery,
} from '@/features/websites/hooks/useWebsites';
import { deleteWebsiteMutationKey } from '@/features/websites/hooks/websiteCache';
import type { WebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import { isJobActive } from '@/features/websites/utils/website.utils';
import { useRealtimeEvent } from '@/hooks/useRealtimeEvent';
import { notify } from '@/services/notification.service';
import { getSafeErrorMessage, isApiError } from '@/utils/error.utils';

const PANEL_ID = 'website-section';
const TAB_KEYS: ReadonlySet<string> = new Set(WEBSITE_TAB_ITEMS.map((item) => item.key));

function activeTabFromPath(pathname: string): WebsiteTab {
  const segment = pathname.split('/').filter(Boolean)[2];
  return segment !== undefined && TAB_KEYS.has(segment)
    ? (segment as WebsiteTab)
    : WEBSITE_TABS.OVERVIEW;
}

export function WebsiteDetailPage() {
  const { websiteId = '' } = useParams<{ websiteId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const location = useLocation();
  const websiteQuery = useWebsiteQuery(websiteId);
  const statusQuery = useWebsiteStatusQuery(websiteId);
  const latestJob = statusQuery.data?.latest_job ?? null;
  useRefetchOnJobFinished(websiteId, latestJob);

  // Deleted in another tab or session: leave, since the screen has nothing left to show.
  useRealtimeEvent('website.deleted', ({ data }) => {
    if (
      data.website_id !== websiteId ||
      queryClient.isMutating({ mutationKey: deleteWebsiteMutationKey(websiteId) }) > 0
    ) {
      return;
    }
    notify.info(`${websiteQuery.data?.name ?? 'This website'} was deleted`);
    void navigate(ROUTES.WEBSITES, { replace: true });
  });

  if (websiteQuery.isPending) {
    return <PageSkeleton variant="dashboard" label="Loading website..." />;
  }

  if (websiteQuery.isError) {
    const notFound =
      isApiError(websiteQuery.error) && websiteQuery.error.status === HTTP_STATUS.NOT_FOUND;
    return (
      <PageContainer maxWidth="lg">
        {notFound ? (
          <EmptyState
            title="Website not found"
            description="It may have been deleted, or the link is wrong."
            action={
              <Button
                variant="primary"
                onClick={() => {
                  void navigate(ROUTES.WEBSITES);
                }}
              >
                Back to websites
              </Button>
            }
          />
        ) : (
          <ErrorState
            title="Couldn't load this website"
            description={getSafeErrorMessage(websiteQuery.error)}
            onRetry={() => void websiteQuery.refetch()}
          />
        )}
      </PageContainer>
    );
  }

  const website = websiteQuery.data;
  const activeTab = activeTabFromPath(location.pathname);
  const context: WebsiteDetailContext = {
    website,
    latestJob,
    statusQuery,
  };

  return (
    <PageContainer>
      <PageHeader
        title={website.name}
        breadcrumbs={[{ label: 'Websites', path: ROUTES.WEBSITES }, { label: website.name }]}
        meta={
          <>
            <WebsiteStatusTag website={website} />
            <ExternalLink
              href={website.root_url}
              className="text-[var(--color-text-muted)] hover:text-[var(--color-primary)] hover:underline"
            >
              {website.root_url}
            </ExternalLink>
          </>
        }
        actions={
          <RefreshWebsiteButton
            websiteId={website.id}
            isIndexing={isJobActive(latestJob)}
            disabled={website.is_suspended}
            onRefreshed={() => {
              void navigate(websitePath(website.id, WEBSITE_TABS.INDEXING));
            }}
          />
        }
        className="mb-6"
      />

      {website.is_suspended ? (
        <Alert
          type="error"
          showIcon
          className="mb-5"
          title="This website is suspended"
          description={
            website.suspended_reason ??
            'The platform has suspended this website. Its chatbot does not answer visitors and it cannot be refreshed.'
          }
        />
      ) : null}

      <div className="space-y-6 xl:grid xl:grid-cols-[184px_minmax(0,1fr)] xl:gap-8 xl:space-y-0">
        <WebsiteSectionNav websiteId={website.id} active={activeTab} panelId={PANEL_ID} />
        {/* Keyed by section, so each one fades in as it opens. */}
        <div
          key={activeTab}
          id={PANEL_ID}
          role="tabpanel"
          aria-label={WEBSITE_TAB_ITEMS.find((item) => item.key === activeTab)?.label}
          className="animate-fade-up min-w-0"
        >
          <Outlet context={context} />
        </div>
      </div>
    </PageContainer>
  );
}
