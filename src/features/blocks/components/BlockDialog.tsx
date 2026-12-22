import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { ApiErrorAlert } from '@/components/feedback/ApiErrorAlert';
import { FormInput, FormSelect, FormTextarea } from '@/components/forms';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/OverlayAndDisplay';
import { Radio, RadioGroup } from '@/components/ui/SelectionControls';
import { useCreateBlockMutation } from '@/features/blocks/hooks/useBlocks';
import {
  BLOCK_LIMITS,
  blockFormSchema,
  type BlockFormValues,
} from '@/features/blocks/schemas/block.schemas';
import type { BlockType } from '@/features/blocks/types/block.types';
import { applyApiFieldErrors } from '@/utils/form-errors.utils';

/** Who to block, when the dialog opens from a visitor or a failed call. */
export interface BlockTarget {
  visitorId: string | null;
  ipAddresses: readonly string[];
}

export interface BlockDialogProps {
  websiteId: string;
  open: boolean;
  /** Offer this visitor's ID and IPs; without it the dialog asks for a type and value. */
  target?: BlockTarget | null;
  onClose: () => void;
}

const FIELDS = ['block_type', 'value', 'reason'] as const;

const TYPE_OPTIONS: { label: string; value: BlockType }[] = [
  { label: 'Visitor ID', value: 'visitor' },
  { label: 'IP address', value: 'ip' },
];

export function BlockDialog({ websiteId, open, target, onClose }: BlockDialogProps) {
  return (
    <Modal
      open={open}
      title={target ? 'Block this visitor?' : 'Block a visitor or IP address'}
      onCancel={onClose}
      footer={null}
      width={520}
      destroyOnHidden
    >
      {open ? <BlockForm websiteId={websiteId} target={target ?? null} onClose={onClose} /> : null}
    </Modal>
  );
}

function choiceValue(type: BlockType, value: string): string {
  return `${type}|${value}`;
}

function BlockForm({
  websiteId,
  target,
  onClose,
}: {
  websiteId: string;
  target: BlockTarget | null;
  onClose: () => void;
}) {
  const mutation = useCreateBlockMutation(websiteId);
  const [alertError, setAlertError] = useState<unknown>(null);
  const choices: { type: BlockType; value: string }[] = target
    ? [
        ...(target.visitorId ? [{ type: 'visitor' as const, value: target.visitorId }] : []),
        ...target.ipAddresses.map((ip) => ({ type: 'ip' as const, value: ip })),
      ]
    : [];
  const first = choices[0];

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { isSubmitting, errors },
  } = useForm<BlockFormValues>({
    resolver: zodResolver(blockFormSchema),
    defaultValues: {
      block_type: first?.type ?? 'visitor',
      value: first?.value ?? '',
      reason: '',
    },
  });
  const blockType = useWatch({ control, name: 'block_type' });
  const value = useWatch({ control, name: 'value' });

  const onSubmit = async (values: BlockFormValues) => {
    setAlertError(null);
    try {
      await mutation.mutateAsync({
        block_type: values.block_type,
        value: values.value,
        reason: values.reason || null,
      });
      onClose();
    } catch (error: unknown) {
      // A conflict (already blocked) or an error without field details goes in the alert.
      if (!applyApiFieldErrors(error, setError, FIELDS)) {
        setAlertError(error);
      }
    }
  };

  const isBusy = isSubmitting || mutation.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 pt-1">
      <p className="text-sm text-[var(--color-text-secondary)]">
        The chatbot refuses their requests from now on. You can unblock them at any time under
        Blocked.
      </p>

      {alertError ? <ApiErrorAlert error={alertError} className="mb-0" /> : null}

      {target ? (
        choices.length > 0 ? (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium text-[var(--color-text-primary)]">
              Block by
            </legend>
            <RadioGroup
              value={choiceValue(blockType, value)}
              disabled={isBusy}
              onChange={(event) => {
                const picked = choices.find(
                  (choice) => choiceValue(choice.type, choice.value) === event.target.value,
                );
                if (picked) {
                  setValue('block_type', picked.type);
                  setValue('value', picked.value, { shouldValidate: true });
                }
              }}
              className="flex flex-col gap-2"
            >
              {choices.map((choice) => (
                <Radio
                  key={choiceValue(choice.type, choice.value)}
                  value={choiceValue(choice.type, choice.value)}
                >
                  <span className="text-sm">
                    {choice.type === 'visitor' ? 'Visitor ID ' : 'IP address '}
                    <code className="break-all text-xs">{choice.value}</code>
                  </span>
                </Radio>
              ))}
            </RadioGroup>
            <p className="text-xs text-[var(--color-text-muted)]">
              A visitor ID follows one browser. Blocking an IP address also blocks everyone else who
              shares it (an office or a mobile network).
            </p>
            {errors.value?.message ? (
              <p role="alert" className="text-xs font-medium text-[var(--color-error)]">
                {errors.value.message}
              </p>
            ) : null}
          </fieldset>
        ) : (
          <p className="text-sm text-[var(--color-text-muted)]">
            This request carried no visitor ID or IP address, so there is nothing to block.
          </p>
        )
      ) : (
        <>
          <FormSelect
            control={control}
            name="block_type"
            label="Block by"
            options={TYPE_OPTIONS}
            disabled={isBusy}
            required
          />
          <FormInput
            control={control}
            name="value"
            label={blockType === 'ip' ? 'IP address' : 'Visitor ID'}
            placeholder={
              blockType === 'ip' ? '203.0.113.7' : 'The ID shown in Conversations or Analytics'
            }
            hint={
              blockType === 'ip'
                ? 'Everyone who shares this IP address is blocked too.'
                : 'A visitor ID follows one browser.'
            }
            disabled={isBusy}
            required
          />
        </>
      )}

      {!target || choices.length > 0 ? (
        <FormTextarea
          control={control}
          name="reason"
          label="Reason (optional)"
          hint={`Only you see it. At most ${BLOCK_LIMITS.REASON_MAX} characters.`}
          placeholder="For example: spam, abusive messages"
          rows={2}
          disabled={isBusy}
        />
      ) : null}

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose} disabled={isBusy}>
          Cancel
        </Button>
        {!target || choices.length > 0 ? (
          <Button variant="primary" danger htmlType="submit" loading={isBusy}>
            Block
          </Button>
        ) : null}
      </div>
    </form>
  );
}
