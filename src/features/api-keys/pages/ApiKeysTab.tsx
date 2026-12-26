import { Alert } from 'antd';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { Button } from '@/components/ui/Button';
import { PAGINATION_DEFAULTS } from '@/constants/app.constants';
import { WEBSITE_TABS, websitePath } from '@/constants/route.constants';
import { ApiKeyFormModal } from '@/features/api-keys/components/ApiKeyFormModal';
import {
  type ApiKeySecret,
  ApiKeySecretModal,
} from '@/features/api-keys/components/ApiKeySecretModal';
import { ApiKeysTable } from '@/features/api-keys/components/ApiKeysTable';
import {
  useApiKeysQuery,
  useRevokeApiKeyMutation,
  useRotateApiKeyMutation,
  useToggleApiKeyMutation,
} from '@/features/api-keys/hooks/useApiKeys';
import type { ApiKey, ApiKeyCreatedResponse } from '@/features/api-keys/types/api-key.types';
import { creationBlockedReason, sortApiKeys } from '@/features/api-keys/utils/api-key.utils';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import { getSafeErrorMessage, normalizeApiError } from '@/utils/error.utils';
import { paginateLocally } from '@/utils/pagination.utils';

function toSecret(result: ApiKeyCreatedResponse, rotated: boolean): ApiKeySecret {
  return {
    apiKey: result.api_key,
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

      <section aria-label="API keys" className="space-y-4">
        <SectionHeader
          title="API keys"
          description={
            <>
              Each key connects the chat widget on your website to this chatbot. To get the code to
              paste, open{' '}
              <Link
                to={websitePath(website.id, WEBSITE_TABS.INSTALL)}
                className="font-medium text-[var(--color-primary)] hover:underline"
              >
                Install
              </Link>
              .
            </>
          }
          actions={createButton}
        />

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
