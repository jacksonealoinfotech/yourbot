import { Alert } from 'antd';
import { useState } from 'react';

import { CopyField } from '@/components/common/CopyField';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/OverlayAndDisplay';
import { Checkbox } from '@/components/ui/SelectionControls';

/** The one-time secret of a created or rotated key. Lives in component state only. */
export interface ApiKeySecret {
  apiKey: string;
  rotated: boolean;
}

export interface ApiKeySecretModalProps {
  secret: ApiKeySecret | null;
  /** Clears the secret: once closed it cannot be shown again. */
  onClose: () => void;
}

/**
 * Shows the key exactly once. Closing requires confirming they were saved;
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

  return (
    <div className="space-y-5 pt-1">
      <Alert
        type="warning"
        showIcon
        title="Copy it now. This is the only time the key is shown."
        description={
          secret.rotated
            ? 'The previous key stopped working immediately. Replace it wherever you use it.'
            : 'We store only a fingerprint of the key. If you lose it, rotate the key to get a new one.'
        }
      />

      <CopyField label="API key" value={secret.apiKey} />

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
