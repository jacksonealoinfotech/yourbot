import { useId } from 'react';

import { Select } from '@/components/ui/Select';
import { SYNC_INTERVAL_OPTIONS } from '@/features/data-sources/utils/data-source.utils';

export interface SyncIntervalSelectProps {
  value: number;
  onChange: (hours: number) => void;
  disabled?: boolean;
  loading?: boolean;
}

/** How often a database is read again on its own. Uploaded files never change, so they have none. */
export function SyncIntervalSelect({
  value,
  onChange,
  disabled,
  loading,
}: SyncIntervalSelectProps) {
  const id = useId();
  const options = SYNC_INTERVAL_OPTIONS.some((option) => option.value === value)
    ? SYNC_INTERVAL_OPTIONS
    : [...SYNC_INTERVAL_OPTIONS, { value, label: `Every ${String(value)} hours` }];
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[var(--color-text-primary)]">
        Automatic sync
      </label>
      <Select<number>
        id={id}
        value={value}
        onChange={onChange}
        options={options}
        disabled={disabled}
        loading={loading}
        size="large"
      />
      <p className="text-xs text-[var(--color-text-muted)]">
        Re-reads the database on this schedule so the chatbot sees new prices and stock.
      </p>
    </div>
  );
}
