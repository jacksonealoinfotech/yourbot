import { zodResolver } from '@hookform/resolvers/zod';
import { Progress } from 'antd';
import { FileUp } from 'lucide-react';
import { type ChangeEvent, useId, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { FormInput } from '@/components/forms';
import { Button } from '@/components/ui/Button';
import { WebsiteLinkSelect } from '@/features/data-sources/components/WebsiteLinkSelect';
import { useUploadDataSourceMutation } from '@/features/data-sources/hooks/useDataSources';
import {
  type UploadFormValues,
  uploadSchema,
} from '@/features/data-sources/schemas/data-source.schemas';
import type { DataSource, FormatsResponse } from '@/features/data-sources/types/data-source.types';
import {
  formatBytes,
  UPLOAD_ACCEPT,
  uploadProblem,
} from '@/features/data-sources/utils/data-source.utils';

export interface UploadFormProps {
  formats: FormatsResponse;
  initialWebsiteIds: string[];
  onUploaded: (source: DataSource) => void;
  onBack: () => void;
}

/** Step 2b: a backup file, checked for format and size before anything is sent. */
export function UploadForm({ formats, initialWebsiteIds, onUploaded, onBack }: UploadFormProps) {
  const inputId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const mutation = useUploadDataSourceMutation(setProgress);

  const { control, handleSubmit } = useForm<UploadFormValues>({
    resolver: zodResolver(uploadSchema),
    defaultValues: { name: '', website_ids: initialWebsiteIds },
  });

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null;
    mutation.reset();
    setProgress(0);
    setFile(picked);
    setFileError(picked ? uploadProblem(picked, formats) : null);
  };

  const onSubmit = (values: UploadFormValues) => {
    if (!file) {
      setFileError('Choose a file to upload.');
      return;
    }
    const problem = uploadProblem(file, formats);
    if (problem) {
      setFileError(problem);
      return;
    }
    setProgress(0);
    mutation.mutate(
      { file, name: values.name || undefined, website_ids: values.website_ids },
      { onSuccess: onUploaded },
    );
  };

  const fileHintId = `${inputId}-hint`;

  return (
    <form onSubmit={(event) => void handleSubmit(onSubmit)(event)} className="space-y-5" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-sm font-medium text-[var(--color-text-primary)]">
          Backup file
          <span className="ml-1 text-[var(--color-error)]" aria-hidden="true">
            *
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-[var(--color-border-strong)] p-4">
          <FileUp className="h-5 w-5 text-[var(--color-text-muted)]" aria-hidden="true" />
          <input
            id={inputId}
            type="file"
            accept={UPLOAD_ACCEPT}
            onChange={onFileChange}
            disabled={mutation.isPending}
            aria-invalid={fileError !== null}
            aria-describedby={fileHintId}
            className="min-w-0 flex-1 text-sm file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-[var(--color-border)] file:bg-[var(--color-bg-muted)] file:px-3 file:py-1.5 file:text-sm file:font-medium"
          />
          {file ? (
            <span className="text-xs text-[var(--color-text-muted)]">{formatBytes(file.size)}</span>
          ) : null}
        </div>
        {fileError ? (
          <p id={fileHintId} role="alert" className="text-xs font-medium text-[var(--color-error)]">
            {fileError}
          </p>
        ) : (
          <p id={fileHintId} className="text-xs text-[var(--color-text-muted)]">
            {UPLOAD_ACCEPT.split(',').join(', ')}, up to {formatBytes(formats.max_upload_bytes)}.
          </p>
        )}
      </div>

      <FormInput
        control={control}
        name="name"
        label="Name (optional)"
        placeholder="Uses the file name"
      />

      <Controller
        control={control}
        name="website_ids"
        render={({ field }) => (
          <WebsiteLinkSelect
            value={field.value}
            onChange={field.onChange}
            disabled={mutation.isPending}
          />
        )}
      />

      {mutation.isPending ? (
        <div aria-live="polite">
          <Progress percent={progress} size="small" aria-label="Upload progress" />
          <p className="text-xs text-[var(--color-text-muted)]">
            {progress < 100 ? 'Uploading…' : 'Reading the file…'}
          </p>
        </div>
      ) : null}

      <ApiErrorAlert error={mutation.error} className="mb-0" />

      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="outline" onClick={onBack} disabled={mutation.isPending}>
          Back
        </Button>
        <Button
          variant="primary"
          htmlType="submit"
          loading={mutation.isPending}
          disabled={fileError !== null}
          icon={<FileUp className="h-4 w-4" aria-hidden="true" />}
        >
          Upload
        </Button>
      </div>
    </form>
  );
}
