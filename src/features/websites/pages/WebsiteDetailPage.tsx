import { useQueryClient } from '@tanstack/react-query';
import { Alert, Tabs } from 'antd';
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';

import { ExternalLink } from '@/components/common/ExternalLink';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { PageContainer, PageHeader } from '@/components/layout';
import { Button } from '@/components/ui/Button';
import { WEBSITE_TAB_ITEMS } from '@/config/navigation.config';
import { HTTP_STATUS } from '@/constants/api.constants';
import { ROUTES, WEBSITE_TABS, websitePath, type WebsiteTab } from '@/constants/route.constants';
import { RefreshWebsiteButton } from '@/features/websites/components/RefreshWebsiteButton';
import { WebsiteStatusTag } from '@/features/websites/components/StatusTags';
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
    return <LoadingSpinner label="Loading website..." />;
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
        className="mb-3"
      />

      <div className="mb-5 flex flex-wrap items-center gap-3 text-sm">
        <ExternalLink
          href={website.root_url}
          className="text-[var(--color-text-secondary)] hover:text-[var(--color-primary)] hover:underline"
        >
          {website.root_url}
        </ExternalLink>
        <WebsiteStatusTag website={website} />
      </div>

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

      <Tabs
        activeKey={activeTabFromPath(location.pathname)}
        onChange={(key) => {
          void navigate(websitePath(website.id, key as WebsiteTab));
        }}
        items={WEBSITE_TAB_ITEMS.map((item) => ({ key: item.key, label: item.label }))}
      />

      <Outlet context={context} />
    </PageContainer>
  );
}
