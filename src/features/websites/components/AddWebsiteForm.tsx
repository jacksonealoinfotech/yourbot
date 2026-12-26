import { zodResolver } from '@hookform/resolvers/zod';
import { Collapse } from 'antd';
import { Globe } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type FieldErrors, useForm } from 'react-hook-form';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { FormInput } from '@/components/forms';
import { Button } from '@/components/ui/Button';
import { API_ERROR_CODES } from '@/constants/api.constants';
import { CrawlSettingsFields } from '@/features/websites/components/CrawlSettingsFields';
import { useCreateWebsiteMutation } from '@/features/websites/hooks/useWebsites';
import {
  type AddWebsiteFormValues,
  addWebsiteSchema,
  CRAWL_FIELD_NAMES,
  EMPTY_CRAWL_SETTINGS,
  toCrawlSettingsIn,
} from '@/features/websites/schemas/website.schemas';
import type { WebsiteCreatedResponse } from '@/features/websites/types/website.types';
import { normalizeApiError } from '@/utils/error.utils';
import { applyApiFieldErrors } from '@/utils/form-errors.utils';

/** Errors that belong on the URL field rather than in the alert. */
const URL_ERROR_CODES: ReadonlySet<string> = new Set([
  API_ERROR_CODES.UNSAFE_URL,
  API_ERROR_CODES.RESOURCE_CONFLICT,
]);

/** The server answered and stored a 4xx: retrying with the same key would replay it. */
function isDefiniteRejection(status: number): boolean {
  return status >= 400 && status < 500;
}

const SERVER_FIELDS = ['url', 'name', ...CRAWL_FIELD_NAMES] as const;

export interface AddWebsiteFormProps {
  onCreated: (result: WebsiteCreatedResponse) => void;
  /** Without it there is no Cancel button. */
  onCancel?: () => void;
}

export function AddWebsiteForm({ onCreated, onCancel }: AddWebsiteFormProps) {
  const createMutation = useCreateWebsiteMutation();
  /**
   * One Idempotency-Key per intent. When the outcome is unknown (network error, timeout, 5xx),
   * resubmitting the same values reuses it, so the server never creates the website twice.
   * Editing the form, or a definite 4xx answer, starts a new intent: the backend replays a
   * stored 4xx for the same key for 24 hours, which would hide a later success.
   */
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const {
    control,
    handleSubmit,
    setError,
    subscribe,
    formState: { isSubmitting },
  } = useForm<AddWebsiteFormValues>({
    resolver: zodResolver(addWebsiteSchema),
    defaultValues: { url: '', name: '', crawl: EMPTY_CRAWL_SETTINGS },
  });

  useEffect(
    () =>
      subscribe({
        formState: { values: true },
        callback: ({ type }) => {
          // Only user edits start a new intent; submitting and validating do not.
          if (type === 'change') {
            setIdempotencyKey(null);
          }
        },
      }),
    [subscribe],
  );

  const onSubmit = async (values: AddWebsiteFormValues) => {
    const key = idempotencyKey ?? crypto.randomUUID();
    setIdempotencyKey(key);
    try {
      const result = await createMutation.mutateAsync({
        idempotencyKey: key,
        payload: {
          url: values.url,
          name: values.name.length > 0 ? values.name : null,
          crawl: toCrawlSettingsIn(values.crawl, 'create'),
        },
      });
      onCreated(result);
    } catch (error: unknown) {
      const apiError = normalizeApiError(error);
      if (isDefiniteRejection(apiError.status)) {
        setIdempotencyKey(null);
      }
      if (URL_ERROR_CODES.has(apiError.code)) {
        setError('url', { type: 'server', message: apiError.message }, { shouldFocus: true });
        return;
      }
      applyApiFieldErrors(error, setError, SERVER_FIELDS);
      if (Object.keys(apiError.fieldErrors ?? {}).some((path) => path.startsWith('crawl.'))) {
        setAdvancedOpen(true);
      }
    }
  };

  // Keep the advanced section open when one of its fields fails validation.
  const onInvalid = (invalid: FieldErrors<AddWebsiteFormValues>) => {
    if (invalid.crawl) {
      setAdvancedOpen(true);
    }
  };

  const apiError = createMutation.isError ? normalizeApiError(createMutation.error) : null;
  const showAlert = apiError !== null && !URL_ERROR_CODES.has(apiError.code);
  const isBusy = isSubmitting || createMutation.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="space-y-5">
      {showAlert ? <ApiErrorAlert error={createMutation.error} className="mb-0" /> : null}

      <FormInput
        control={control}
        name="url"
        type="text"
        label="Website address"
        placeholder="example.com or https://example.com"
        autoComplete="url"
        hint="Public website only. We crawl it in the background; this usually takes a few minutes."
        required
        disabled={isBusy}
        prefix={<Globe className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />}
      />

      <FormInput
        control={control}
        name="name"
        label="Name"
        placeholder="Defaults to the domain"
        hint="Shown in this panel only."
        disabled={isBusy}
      />

      <Collapse
        activeKey={advancedOpen ? ['crawl'] : []}
        onChange={(keys) => {
          setAdvancedOpen(keys.includes('crawl'));
        }}
        items={[
          {
            key: 'crawl',
            label: 'Advanced crawl settings',
            forceRender: true,
            children: <CrawlSettingsFields control={control} mode="create" disabled={isBusy} />,
          },
        ]}
      />

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel ? (
          <Button variant="outline" onClick={onCancel} disabled={isBusy}>
            Cancel
          </Button>
        ) : null}
        <Button variant="primary" htmlType="submit" loading={isBusy}>
          Add website
        </Button>
      </div>
    </form>
  );
}
