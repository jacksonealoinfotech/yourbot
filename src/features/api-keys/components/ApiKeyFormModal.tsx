import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { FormInput, FormTagsInput } from '@/components/forms';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/OverlayAndDisplay';
import {
  useCreateApiKeyMutation,
  useUpdateApiKeyMutation,
} from '@/features/api-keys/hooks/useApiKeys';
import {
  API_KEY_LIMITS,
  apiKeyFormSchema,
  type ApiKeyFormValues,
  toAllowedOrigins,
} from '@/features/api-keys/schemas/api-key.schemas';
import type { ApiKey, ApiKeyCreatedResponse } from '@/features/api-keys/types/api-key.types';
import { normalizeApiError } from '@/utils/error.utils';
import { applyApiFieldErrors } from '@/utils/form-errors.utils';

export interface ApiKeyFormModalProps {
  websiteId: string;
  open: boolean;
  /** Edit this key; create a new one when absent. */
  apiKey?: ApiKey | null;
  onClose: () => void;
  /** Create only: receives the one-time secret. */
  onCreated?: (result: ApiKeyCreatedResponse) => void;
}

const FIELDS = ['name', 'allowed_origins'] as const;
const DEFAULT_NAME = 'Website widget';

export function ApiKeyFormModal({
  websiteId,
  open,
  apiKey,
  onClose,
  onCreated,
}: ApiKeyFormModalProps) {
  const isEdit = Boolean(apiKey);
  return (
    <Modal
      open={open}
      title={isEdit ? 'Edit API key' : 'Create an API key'}
      onCancel={onClose}
      footer={null}
      width={560}
      destroyOnHidden
    >
      {open ? (
        <ApiKeyForm
          websiteId={websiteId}
          apiKey={apiKey ?? null}
          onClose={onClose}
          onCreated={onCreated}
        />
      ) : null}
    </Modal>
  );
}

function ApiKeyForm({
  websiteId,
  apiKey,
  onClose,
  onCreated,
}: {
  websiteId: string;
  apiKey: ApiKey | null;
  onClose: () => void;
  onCreated?: (result: ApiKeyCreatedResponse) => void;
}) {
  const createMutation = useCreateApiKeyMutation(websiteId);
  const updateMutation = useUpdateApiKeyMutation(websiteId);
  const mutation = apiKey ? updateMutation : createMutation;
  /** Same rule as the add-website form: reuse only while the outcome is unknown. */
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  /** Errors that landed on a field are not repeated in the alert. */
  const [alertError, setAlertError] = useState<unknown>(null);

  const {
    control,
    handleSubmit,
    setError,
    subscribe,
    formState: { isSubmitting },
  } = useForm<ApiKeyFormValues>({
    resolver: zodResolver(apiKeyFormSchema),
    defaultValues: {
      name: apiKey?.name ?? DEFAULT_NAME,
      allowed_origins: apiKey ? [...apiKey.allowed_origins] : [],
    },
  });

  useEffect(
    () =>
      subscribe({
        formState: { values: true },
        callback: ({ type }) => {
          if (type === 'change') {
            setIdempotencyKey(null);
          }
        },
      }),
    [subscribe],
  );

  const onSubmit = async (values: ApiKeyFormValues) => {
    const payload = {
      name: values.name,
      allowed_origins: toAllowedOrigins(values.allowed_origins),
    };
    setAlertError(null);
    try {
      if (apiKey) {
        await updateMutation.mutateAsync({ keyId: apiKey.id, payload });
        onClose();
        return;
      }
      const key = idempotencyKey ?? crypto.randomUUID();
      setIdempotencyKey(key);
      const result = await createMutation.mutateAsync({ payload, idempotencyKey: key });
      // Hand the secret over and drop it from the mutation state right away.
      createMutation.reset();
      onCreated?.(result);
    } catch (error: unknown) {
      const status = normalizeApiError(error).status;
      if (status >= 400 && status < 500) {
        setIdempotencyKey(null);
      }
      if (!applyApiFieldErrors(error, setError, FIELDS)) {
        setAlertError(error);
      }
    }
  };

  const isBusy = isSubmitting || mutation.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 pt-1">
      {alertError ? <ApiErrorAlert error={alertError} className="mb-0" /> : null}

      <FormInput
        control={control}
        name="name"
        label="Name"
        hint="Helps you tell keys apart, for example “Main site” or “Staging”."
        required
        disabled={isBusy}
      />

      <FormTagsInput
        control={control}
        name="allowed_origins"
        label="Allowed websites"
        placeholder="https://www.example.com"
        hint={`Only pages on these origins can use the key. Leave empty to allow any website. Press Enter after each one (at most ${API_KEY_LIMITS.MAX_ORIGINS}).`}
        tokenSeparators={[',', ' ']}
        maxCount={API_KEY_LIMITS.MAX_ORIGINS}
        disabled={isBusy}
      />

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose} disabled={isBusy}>
          Cancel
        </Button>
        <Button variant="primary" htmlType="submit" loading={isBusy}>
          {apiKey ? 'Save changes' : 'Create key'}
        </Button>
      </div>
    </form>
  );
}
