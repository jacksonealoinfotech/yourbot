import { Alert } from 'antd';

import { ExternalLink } from '@/components/common/ExternalLink';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Drawer, Skeleton } from '@/components/ui/OverlayAndDisplay';
import { PageStatusTag } from '@/features/websites/components/StatusTags';
import { useWebsitePageQuery } from '@/features/websites/hooks/useWebsites';
import { formatDateTime } from '@/utils/date.utils';
import { getSafeErrorMessage } from '@/utils/error.utils';

export interface PageDetailDrawerProps {
  websiteId: string;
  pageId: string | null;
  onClose: () => void;
}

/** One crawled page. Its extracted text is shown as plain text, never as HTML. */
export function PageDetailDrawer({ websiteId, pageId, onClose }: PageDetailDrawerProps) {
  const pageQuery = useWebsitePageQuery(websiteId, pageId);
  const page = pageQuery.data;

  return (
    <Drawer
      open={pageId !== null}
      onClose={onClose}
      title={page ? (page.title ?? page.url) : 'Page'}
      size="large"
    >
      {pageQuery.isPending ? (
        <Skeleton paragraph={{ rows: 8 }} />
      ) : pageQuery.isError ? (
        <ErrorState
          title="Couldn't load this page"
          description={getSafeErrorMessage(pageQuery.error)}
          onRetry={() => void pageQuery.refetch()}
        />
      ) : (
        <div className="space-y-5 text-sm">
          <div className="space-y-2">
            <ExternalLink
              href={pageQuery.data.url}
              className="break-all text-[var(--color-primary)] hover:underline"
            >
              {pageQuery.data.url}
            </ExternalLink>
            <div className="flex flex-wrap items-center gap-2 text-[var(--color-text-muted)]">
              <PageStatusTag status={pageQuery.data.status} />
              {pageQuery.data.http_status !== null ? (
                <span>HTTP {pageQuery.data.http_status}</span>
              ) : null}
              <span>Depth {pageQuery.data.depth}</span>
              <span>{pageQuery.data.chunk_count} chunks</span>
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">
              Crawled{' '}
              {pageQuery.data.last_crawled_at
                ? formatDateTime(pageQuery.data.last_crawled_at)
                : 'never'}{' '}
              · Indexed{' '}
              {pageQuery.data.last_indexed_at
                ? formatDateTime(pageQuery.data.last_indexed_at)
                : 'never'}
            </p>
          </div>

          {pageQuery.data.error_message ? (
            <Alert type="error" showIcon title={pageQuery.data.error_message} />
          ) : null}

          {pageQuery.data.description ? (
            <section>
              <h3 className="mb-1 font-semibold text-[var(--color-text-primary)]">Description</h3>
              <p className="text-[var(--color-text-secondary)]">{pageQuery.data.description}</p>
            </section>
          ) : null}

          {pageQuery.data.headings.length > 0 ? (
            <section>
              <h3 className="mb-1 font-semibold text-[var(--color-text-primary)]">Headings</h3>
              <ul className="list-disc space-y-0.5 pl-5 text-[var(--color-text-secondary)]">
                {pageQuery.data.headings.map((heading, index) => (
                  <li key={`${heading}-${String(index)}`}>{heading}</li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <h3 className="mb-1 font-semibold text-[var(--color-text-primary)]">
              Extracted content
            </h3>
            {pageQuery.data.content ? (
              <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words rounded-md border border-[var(--color-border)] bg-[var(--color-bg-muted)] p-3 font-sans text-[var(--color-text-secondary)]">
                {pageQuery.data.content}
              </pre>
            ) : (
              <p className="text-[var(--color-text-muted)]">No content was extracted.</p>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}
