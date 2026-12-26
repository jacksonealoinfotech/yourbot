import { zodResolver } from '@hookform/resolvers/zod';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { FormInput } from '@/components/forms';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ROUTES } from '@/constants/route.constants';
import { CrawlSettingsFields } from '@/features/websites/components/CrawlSettingsFields';
import {
  useDeleteWebsiteMutation,
  useUpdateWebsiteMutation,
} from '@/features/websites/hooks/useWebsites';
import { useWebsiteDetailContext } from '@/features/websites/pages/websiteDetailContext';
import {
  CRAWL_FIELD_NAMES,
  crawlSettingsToFormValues,
  toCrawlSettingsIn,
  type WebsiteSettingsFormValues,
  websiteSettingsSchema,
} from '@/features/websites/schemas/website.schemas';
import { applyApiFieldErrors } from '@/utils/form-errors.utils';

const SERVER_FIELDS = ['name', ...CRAWL_FIELD_NAMES] as const;

export function WebsiteSettingsTab() {
  const { website } = useWebsiteDetailContext();
  const navigate = useNavigate();
  const updateMutation = useUpdateWebsiteMutation(website.id);
  const deleteMutation = useDeleteWebsiteMutation(website.id);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const {
    control,
    handleSubmit,
    setError,
    reset,
    formState: { isSubmitting, isDirty },
  } = useForm<WebsiteSettingsFormValues>({
    resolver: zodResolver(websiteSettingsSchema),
    values: { name: website.name, crawl: crawlSettingsToFormValues(website.crawl_config) },
    resetOptions: { keepDirtyValues: true },
  });

  const onSubmit = async (values: WebsiteSettingsFormValues) => {
    try {
      const updated = await updateMutation.mutateAsync({
        name: values.name,
        crawl: toCrawlSettingsIn(values.crawl, 'update'),
      });
      reset({ name: updated.name, crawl: crawlSettingsToFormValues(updated.crawl_config) });
    } catch (error: unknown) {
      applyApiFieldErrors(error, setError, SERVER_FIELDS);
    }
  };

  const confirmDelete = async () => {
    try {
      await deleteMutation.mutateAsync(website);
      setConfirmOpen(false);
      void navigate(ROUTES.WEBSITES, { replace: true });
    } catch {
      // The global error toast reports the failure; the dialog stays open to retry.
    }
  };

  const isBusy = isSubmitting || updateMutation.isPending;

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Settings"
        description="The website's name in this panel, and how its pages are read."
      />
      <Card title="General and crawl settings">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          {updateMutation.isError ? (
            <ApiErrorAlert error={updateMutation.error} className="mb-0" />
          ) : null}

          <FormInput control={control} name="name" label="Name" required disabled={isBusy} />

          <CrawlSettingsFields control={control} mode="update" disabled={isBusy} />

          <p className="text-xs text-[var(--color-text-muted)]">
            Crawl settings apply from the next refresh.
          </p>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              disabled={isBusy || !isDirty}
              onClick={() => {
                updateMutation.reset();
                reset({
                  name: website.name,
                  crawl: crawlSettingsToFormValues(website.crawl_config),
                });
              }}
            >
              Discard changes
            </Button>
            <Button variant="primary" htmlType="submit" loading={isBusy} disabled={!isDirty}>
              Save settings
            </Button>
          </div>
        </form>
      </Card>

      <Card title={<span className="text-[var(--color-error)]">Danger zone</span>}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium text-[var(--color-text-primary)]">Delete this website</p>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Removes its pages, search index and contacts, and cancels any running indexing job.
              Its chatbot stops answering, including on installed widgets. This cannot be undone.
            </p>
          </div>
          <Button
            variant="danger"
            icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
            onClick={() => {
              setConfirmOpen(true);
            }}
          >
            Delete website
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        danger
        title={`Delete ${website.name}?`}
        description="Its pages, search index and contacts are removed and its chatbot stops answering. This cannot be undone."
        confirmText="Delete website"
        loading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onCancel={() => {
          setConfirmOpen(false);
        }}
      />
    </div>
  );
}
