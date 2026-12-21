import { Alert } from 'antd';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/OverlayAndDisplay';
import { Checkbox } from '@/components/ui/SelectionControls';
import { API_ERROR_CODES } from '@/constants/api.constants';
import { useRefreshWebsiteMutation } from '@/features/websites/hooks/useWebsites';
import type { RefreshResult } from '@/features/websites/types/website.types';
import { formatCountdown, useCountdown } from '@/hooks/useCountdown';
import { normalizeApiError } from '@/utils/error.utils';

export interface RefreshWebsiteButtonProps {
  websiteId: string;
  /** A job is already running: the button opens nothing and says so. */
  isIndexing: boolean;
  disabled?: boolean;
  onRefreshed?: (result: RefreshResult) => void;
}

/**
 * Re-crawls the site and clears cached answers. The backend enforces a cooldown between
 * refreshes (429 `QUOTA_EXCEEDED` with `details.retry_after_seconds`), shown as a countdown.
 */
export function RefreshWebsiteButton({
  websiteId,
  isIndexing,
  disabled,
  onRefreshed,
}: RefreshWebsiteButtonProps) {
  const refreshMutation = useRefreshWebsiteMutation(websiteId);
  const [open, setOpen] = useState(false);
  const [fullReindex, setFullReindex] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null);
  const secondsLeft = useCountdown(cooldownUntil);
  const coolingDown = secondsLeft > 0;

  const close = () => {
    setOpen(false);
    setFullReindex(false);
    refreshMutation.reset();
  };

  const submit = async () => {
    try {
      const result = await refreshMutation.mutateAsync({ full_reindex: fullReindex });
      close();
      onRefreshed?.(result);
    } catch (error: unknown) {
      const apiError = normalizeApiError(error);
      if (
        apiError.code === API_ERROR_CODES.QUOTA_EXCEEDED &&
        apiError.retryAfterSeconds !== undefined
      ) {
        setCooldownUntil(Date.now() + apiError.retryAfterSeconds * 1000);
        close();
      }
    }
  };

  const label = isIndexing
    ? 'Indexing…'
    : coolingDown
      ? `Refresh in ${formatCountdown(secondsLeft)}`
      : 'Refresh';

  return (
    <>
      <Button
        variant="outline"
        icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
        disabled={disabled || isIndexing || coolingDown}
        onClick={() => {
          setOpen(true);
        }}
        aria-describedby={coolingDown ? `refresh-cooldown-${websiteId}` : undefined}
      >
        {label}
      </Button>
      {coolingDown ? (
        <span id={`refresh-cooldown-${websiteId}`} className="sr-only" aria-live="polite">
          {secondsLeft % 15 === 0 || secondsLeft <= 5
            ? `Refresh available in ${secondsLeft} seconds`
            : ''}
        </span>
      ) : null}

      <Modal
        open={open}
        title="Refresh website"
        onCancel={refreshMutation.isPending ? undefined : close}
        closable={!refreshMutation.isPending}
        footer={
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={close} disabled={refreshMutation.isPending}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={refreshMutation.isPending}
              onClick={() => void submit()}
            >
              Refresh now
            </Button>
          </div>
        }
        width={480}
      >
        <div className="space-y-4 pt-1">
          <p className="text-sm text-[var(--color-text-secondary)]">
            Use this after adding new pages or features to your site.{' '}
            <strong className="text-[var(--color-text-primary)]">
              Cached answers are cleared immediately.
            </strong>{' '}
            We then re-crawl the site; only pages that changed are processed again.
          </p>

          <Checkbox
            checked={fullReindex}
            onChange={(event) => {
              setFullReindex(event.target.checked);
            }}
            disabled={refreshMutation.isPending}
          >
            <span className="text-sm">
              Full re-index: process every page again, even unchanged ones (slower)
            </span>
          </Checkbox>

          {refreshMutation.isError &&
          normalizeApiError(refreshMutation.error).code !== API_ERROR_CODES.QUOTA_EXCEEDED ? (
            <ApiErrorAlert error={refreshMutation.error} className="mb-0" />
          ) : null}
          {refreshMutation.isError &&
          normalizeApiError(refreshMutation.error).code === API_ERROR_CODES.QUOTA_EXCEEDED ? (
            <Alert
              type="warning"
              showIcon
              title={normalizeApiError(refreshMutation.error).message}
            />
          ) : null}
        </div>
      </Modal>
    </>
  );
}
