import { Alert } from 'antd';
import { Check, Code, Copy, Plus } from 'lucide-react';
import { useState } from 'react';

import { CopyField } from '@/components/common/CopyField';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { envConfig } from '@/config/env.config';
import { ApiKeyFormModal } from '@/features/api-keys/components/ApiKeyFormModal';
import type { ApiKeyCreatedResponse } from '@/features/api-keys/types/api-key.types';
import type { WidgetAppearance } from '@/features/install/types/install.types';
import {
  API_KEY_PLACEHOLDER,
  baseSnippet,
  customizeSnippet,
  widgetScriptUrl,
} from '@/features/install/utils/widget.utils';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';

export interface InstallCodeProps {
  websiteId: string;
  appearance: WidgetAppearance;
  /** Why no key can be created, or `null`. */
  blockedReason: string | null;
  hasActiveKey: boolean;
  /** The key made on this page, with its secret. Component state only. */
  created: ApiKeyCreatedResponse | null;
  onCreated: (result: ApiKeyCreatedResponse) => void;
}

function developerNote(snippet: string): string {
  return [
    'Please add our chatbot to the website.',
    '',
    'Paste this code once, just before the closing </body> tag of every page (for example in the shared footer or layout):',
    '',
    snippet,
    '',
    'If the website uses a Content Security Policy, allow the domain of the script in script-src and connect-src.',
    'Do not load it through Google Tag Manager.',
  ].join('\n');
}

/** The code to paste, with the owner's key in it when this page knows it. */
export function InstallCode({
  websiteId,
  appearance,
  blockedReason,
  hasActiveKey,
  created,
  onCreated,
}: InstallCodeProps) {
  const [formOpen, setFormOpen] = useState(false);
  /** A key the owner saved earlier. Never stored: it only fills in the code below. */
  const [savedKey, setSavedKey] = useState('');
  const developerCopy = useCopyToClipboard();

  const key = savedKey.trim();
  const snippet = customizeSnippet(
    created?.embed_snippet ??
      baseSnippet(widgetScriptUrl(envConfig.VITE_API_BASE_URL), key || API_KEY_PLACEHOLDER),
    appearance,
  );
  const hasKey = created !== null || key !== '';

  const createModal = (
    <ApiKeyFormModal
      websiteId={websiteId}
      open={formOpen}
      onClose={() => {
        setFormOpen(false);
      }}
      onCreated={(result) => {
        setFormOpen(false);
        onCreated(result);
      }}
    />
  );

  if (!created && !hasActiveKey) {
    return (
      <div className="flex flex-col items-start gap-4">
        {blockedReason ? (
          <Alert
            type="info"
            showIcon
            title="Not ready to install yet"
            description={blockedReason}
            className="w-full"
          />
        ) : (
          <p className="text-sm text-[var(--color-text-secondary)]">
            Create your install code, then paste it into your website. It takes one click.
          </p>
        )}
        <Button
          variant="primary"
          icon={<Code className="h-4 w-4" aria-hidden="true" />}
          disabled={blockedReason !== null}
          onClick={() => {
            setFormOpen(true);
          }}
        >
          Create install code
        </Button>
        {createModal}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {created ? (
        <Alert
          type="warning"
          showIcon
          title="Copy the code before you leave this page"
          description="It contains your API key, which is shown only once. If you lose it, create a new code here."
        />
      ) : (
        <div className="space-y-3 rounded-lg bg-[var(--color-bg-muted)] p-4">
          <p className="text-sm text-[var(--color-text-secondary)]">
            You already have an API key. Keys are shown only once, so paste the one you saved, or
            create a new code. If the chat is already on your website, you can also copy the key
            from there.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              aria-label="Your API key"
              value={savedKey}
              placeholder="wcb_live_…"
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
              onChange={(event) => {
                setSavedKey(event.target.value);
              }}
            />
            <Button
              variant="outline"
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              disabled={blockedReason !== null}
              onClick={() => {
                setFormOpen(true);
              }}
            >
              Create new code
            </Button>
          </div>
          {blockedReason ? (
            <p className="text-xs text-[var(--color-text-muted)]">{blockedReason}</p>
          ) : null}
        </div>
      )}

      <CopyField label="Install code" value={snippet} multiline rows={5} />

      {hasKey ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-[var(--color-text-secondary)]">
          Someone else looks after your website?
          <Button
            variant="outline"
            size="small"
            icon={
              developerCopy.state === 'copied' ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )
            }
            onClick={() => void developerCopy.copy(developerNote(snippet))}
          >
            {developerCopy.state === 'copied' ? 'Copied' : 'Copy instructions for them'}
          </Button>
          <output className="text-xs">
            {developerCopy.state === 'failed'
              ? 'Copying failed. Copy the install code above instead.'
              : ''}
          </output>
        </div>
      ) : (
        <p className="text-xs text-[var(--color-warning)]">
          Replace {API_KEY_PLACEHOLDER} with your key before you publish.
        </p>
      )}
      {createModal}
    </div>
  );
}
