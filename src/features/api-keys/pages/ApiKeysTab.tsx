import { Alert } from 'antd';
import { KeyRound, Plus } from 'lucide-react';
import { useState } from 'react';

import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { ApiKeyFormModal } from '@/features/api-keys/components/ApiKeyFormModal';
import {
  type ApiKeySecret,
  ApiKeySecretModal,
} from '@/features/api-keys/components/ApiKeySecretModal';
import { ApiKeysTable } from '@/features/api-keys/components/ApiKeysTable';
import { EmbedGuide } from '@/features/api-keys/components/EmbedGuide';
import {
  useApiKeysQuery,
  useRevokeApiKeyMutation,
  useRotateApiKeyMutation,
  useToggleApiKeyMutation,
} from '@/features/api-keys/hooks/useApiKeys';
import type { ApiKey, ApiKeyCreatedResponse } from '@/features/api-keys/types/api-key.types';
import { sortApiKeys } from '@/features/api-keys/utils/api-key.utils';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import type { Website } from '@/features/websites/types/website.types';
import { isWebsiteChatReady, WEBSITE_STATUS_META } from '@/features/websites/utils/website.utils';
import { getSafeErrorMessage, normalizeApiError } from '@/utils/error.utils';
import { paginateLocally } from '@/utils/pagination.utils';

/** Why new keys cannot be created yet, or `null` when they can. */
function creationBlockedReason(website: Website): string | null {
  if (website.is_suspended) {
    return 'This website is suspended, so new keys cannot be created.';
  }
  if (!isWebsiteChatReady(website)) {
    const status = WEBSITE_STATUS_META[website.status].label.toLowerCase();
    return website.status === 'failed'
      ? 'Indexing failed, so the chatbot has nothing to answer from. Refresh the website, then create a key once it is ready.'
      : `The chatbot can be installed once indexing finishes (current status: ${status}). You can create a key as soon as it is ready.`;
  }
  return null;
}

function toSecret(result: ApiKeyCreatedResponse, rotated: boolean): ApiKeySecret {
  return {
    apiKey: result.api_key,
    embedSnippet: result.embed_snippet,
    rotated,
  };
}

export function ApiKeysTab() {
  const { website } = useWebsiteDetailContext();
  const keysQuery = useApiKeysQuery(website.id);
  const toggleMutation = useToggleApiKeyMutation(website.id);
  const rotateMutation = useRotateApiKeyMutation(website.id);
  const revokeMutation = useRevokeApiKeyMutation(website.id);

  const [page, setPage] = useState<number>(PAGINATION_DEFAULTS.PAGE);
  const [pageSize, setPageSize] = useState<number>(PAGINATION_DEFAULTS.PAGE_SIZE);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ApiKey | null>(null);
  const [rotating, setRotating] = useState<{ key: ApiKey; idempotencyKey: string } | null>(null);
  const [revoking, setRevoking] = useState<ApiKey | null>(null);
  /** The one-time key: component state only, cleared when its window closes. */
  const [secret, setSecret] = useState<ApiKeySecret | null>(null);

  const blockedReason = creationBlockedReason(website);
  const keys = paginateLocally(sortApiKeys(keysQuery.data ?? []), page, pageSize);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const confirmRotate = async () => {
    if (!rotating) {
      return;
    }
    try {
      const result = await rotateMutation.mutateAsync({
        keyId: rotating.key.id,
        idempotencyKey: rotating.idempotencyKey,
      });
      rotateMutation.reset();
      setRotating(null);
      setSecret(toSecret(result, true));
    } catch (error: unknown) {
      // A definite answer would be replayed for this key; a retry needs a new one.
      const status = normalizeApiError(error).status;
      if (status >= 400 && status < 500) {
        setRotating((current) =>
          current ? { ...current, idempotencyKey: crypto.randomUUID() } : current,
        );
      }
    }
  };

  const confirmRevoke = async () => {
    if (!revoking) {
      return;
    }
    try {
      await revokeMutation.mutateAsync(revoking);
      setRevoking(null);
    } catch {
      // The global error toast reports it; the dialog stays open to retry.
    }
  };

  const createButton = (
    <Button
      variant="primary"
      icon={<Plus className="h-4 w-4" aria-hidden="true" />}
      disabled={blockedReason !== null}
      onClick={openCreate}
    >
      Create API key
    </Button>
  );

  return (
    <div className="space-y-5">
      {blockedReason ? (
        <Alert type="info" showIcon title="Not ready for keys yet" description={blockedReason} />
      ) : null}

      <section aria-labelledby="api-keys-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="api-keys-heading"
              className="flex items-center gap-2 text-base font-semibold text-[var(--color-text-primary)]"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              API keys
            </h2>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Each key connects the chat widget on your website to this chatbot.
            </p>
          </div>
          {createButton}
        </div>

        <ApiKeysTable
          keys={keys.items}
          pagination={keys.meta}
          onPageChange={(nextPage, nextPageSize) => {
            setPage(nextPageSize === pageSize ? nextPage : PAGINATION_DEFAULTS.PAGE);
            setPageSize(nextPageSize);
          }}
          isLoading={keysQuery.isPending}
          isError={keysQuery.isError}
          errorMessage={keysQuery.isError ? getSafeErrorMessage(keysQuery.error) : undefined}
          onRetry={() => void keysQuery.refetch()}
          togglingKeyId={toggleMutation.isPending ? toggleMutation.variables.key.id : null}
          onEdit={(key) => {
            setEditing(key);
            setFormOpen(true);
          }}
          onToggle={(key, active) => {
            toggleMutation.mutate({ key, active });
          }}
          onRotate={(key) => {
            rotateMutation.reset();
            setRotating({ key, idempotencyKey: crypto.randomUUID() });
          }}
          onRevoke={(key) => {
            setRevoking(key);
          }}
          emptyAction={blockedReason ? undefined : createButton}
        />
      </section>

      <EmbedGuide />

      <ApiKeyFormModal
        websiteId={website.id}
        open={formOpen}
        apiKey={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onCreated={(result) => {
          setFormOpen(false);
          setSecret(toSecret(result, false));
        }}
      />

      <ConfirmDialog
        open={rotating !== null}
        title={`Rotate ${rotating?.key.name ?? 'this key'}?`}
        description={
          <div className="space-y-2">
            <p>
              You get a new key with the same name and allowed websites.{' '}
              <strong>The current key stops working immediately</strong>, so the chatbot on your
              website is offline until you replace the snippet.
            </p>
            {rotateMutation.isError ? (
              <p className="text-[var(--color-error)]">
                {getSafeErrorMessage(rotateMutation.error)}
              </p>
            ) : null}
          </div>
        }
        confirmText="Rotate key"
        danger
        loading={rotateMutation.isPending}
        onConfirm={confirmRotate}
        onCancel={() => {
          setRotating(null);
          rotateMutation.reset();
        }}
      />

      <ConfirmDialog
        open={revoking !== null}
        title={`Revoke ${revoking?.name ?? 'this key'}?`}
        description="The chatbot stops working on every website that uses this key, immediately. A revoked key cannot be turned back on. To pause it instead, use its switch."
        confirmText="Revoke key"
        danger
        loading={revokeMutation.isPending}
        onConfirm={confirmRevoke}
        onCancel={() => {
          setRevoking(null);
        }}
      />

      <ApiKeySecretModal
        secret={secret}
        onClose={() => {
          setSecret(null);
        }}
      />
    </div>
  );
}
