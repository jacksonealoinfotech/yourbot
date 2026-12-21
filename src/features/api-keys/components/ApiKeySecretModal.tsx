import { Alert } from 'antd';
import { useState } from 'react';

import { CopyField } from '@/components/common/CopyField';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/OverlayAndDisplay';
import { Checkbox, RadioGroup } from '@/components/ui/SelectionControls';
import {
  customizeEmbedSnippet,
  DEFAULT_WIDGET_COLOR,
  WIDGET_COLOR_PATTERN,
  type WidgetOptions,
} from '@/features/api-keys/utils/api-key.utils';

/** The one-time secret of a created or rotated key. Lives in component state only. */
export interface ApiKeySecret {
  apiKey: string;
  embedSnippet: string;
  rotated: boolean;
}

export interface ApiKeySecretModalProps {
  secret: ApiKeySecret | null;
  /** Clears the secret: once closed it cannot be shown again. */
  onClose: () => void;
}

const DEFAULT_OPTIONS: WidgetOptions = {
  title: '',
  color: DEFAULT_WIDGET_COLOR,
  position: 'right',
};

/**
 * Shows the key and embed snippet exactly once. Closing requires confirming they were saved;
 * neither Escape nor a click outside closes it by accident.
 */
export function ApiKeySecretModal({ secret, onClose }: ApiKeySecretModalProps) {
  // Unmounted, not animated closed: a closing dialog keeps its content (the key) in the page
  // until its animation ends.
  if (!secret) {
    return null;
  }
  return (
    <Modal
      open
      title={secret.rotated ? 'Your new API key' : 'Your API key is ready'}
      closable={false}
      keyboard={false}
      mask={{ closable: false }}
      footer={null}
      width={640}
      destroyOnHidden
    >
      <SecretContent key={secret.apiKey} secret={secret} onClose={onClose} />
    </Modal>
  );
}

function SecretContent({ secret, onClose }: { secret: ApiKeySecret; onClose: () => void }) {
  const [confirmed, setConfirmed] = useState(false);
  const [options, setOptions] = useState<WidgetOptions>(DEFAULT_OPTIONS);
  const colorValid = WIDGET_COLOR_PATTERN.test(options.color.trim());
  const snippet = customizeEmbedSnippet(secret.embedSnippet, options);

  return (
    <div className="space-y-5 pt-1">
      <Alert
        type="warning"
        showIcon
        title="Copy it now. This is the only time the key is shown."
        description={
          secret.rotated
            ? 'The previous key stopped working immediately. Replace it on your website with the snippet below.'
            : 'We store only a fingerprint of the key. If you lose it, rotate the key to get a new one.'
        }
      />

      <CopyField label="API key" value={secret.apiKey} />

      <fieldset className="space-y-3 rounded-md border border-[var(--color-border)] p-3">
        <legend className="px-1 text-sm font-medium text-[var(--color-text-primary)]">
          Customize the widget (optional)
        </legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1 text-xs text-[var(--color-text-secondary)]">
            <label htmlFor="widget-title" className="block">
              Title
            </label>
            <Input
              id="widget-title"
              value={options.title}
              placeholder="Defaults to your website's name"
              maxLength={80}
              onChange={(event) => {
                setOptions((current) => ({ ...current, title: event.target.value }));
              }}
            />
          </div>
          <div className="space-y-1 text-xs text-[var(--color-text-secondary)]">
            <span className="block">Colour</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Pick a colour"
                value={
                  colorValid && options.color.length === 7 ? options.color : DEFAULT_WIDGET_COLOR
                }
                onChange={(event) => {
                  setOptions((current) => ({ ...current, color: event.target.value }));
                }}
                className="h-9 w-10 cursor-pointer rounded border border-[var(--color-border)] bg-transparent"
              />
              <Input
                value={options.color}
                status={colorValid ? undefined : 'error'}
                aria-invalid={!colorValid}
                aria-label="Colour as a hex code"
                onChange={(event) => {
                  setOptions((current) => ({ ...current, color: event.target.value }));
                }}
              />
            </div>
            {colorValid ? null : (
              <span className="text-[var(--color-error)]">Use a hex colour such as #2563eb.</span>
            )}
          </div>
          <div className="space-y-1 text-xs text-[var(--color-text-secondary)]">
            <span id="widget-position-label">Position</span>
            <RadioGroup
              aria-labelledby="widget-position-label"
              optionType="button"
              value={options.position}
              onChange={(event) => {
                setOptions((current) => ({
                  ...current,
                  position: event.target.value === 'left' ? 'left' : 'right',
                }));
              }}
              options={[
                { label: 'Right', value: 'right' },
                { label: 'Left', value: 'left' },
              ]}
            />
          </div>
        </div>
      </fieldset>

      <div className="space-y-1">
        <CopyField label="Embed snippet" value={snippet} multiline />
        <p className="text-xs text-[var(--color-text-muted)]">
          Paste it just before the closing <code>&lt;/body&gt;</code> tag on every page that should
          show the chatbot.
        </p>
      </div>

      <div className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <Checkbox
          checked={confirmed}
          onChange={(event) => {
            setConfirmed(event.target.checked);
          }}
        >
          <span className="text-sm">I have saved the key somewhere safe</span>
        </Checkbox>
        <Button variant="primary" disabled={!confirmed} onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  );
}
