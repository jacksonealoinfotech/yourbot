import { Select as AntSelect } from 'antd';
import { useId } from 'react';

import { useWebsiteOptions } from '@/features/data-sources/hooks/useWebsiteOptions';
import { linkingExplanation } from '@/features/data-sources/utils/data-source.utils';

export interface WebsiteLinkSelectProps {
  value: string[];
  onChange: (websiteIds: string[]) => void;
  disabled?: boolean;
  label?: string;
}

/** Which chatbots answer from the source; the line below says what the choice means. */
export function WebsiteLinkSelect({
  value,
  onChange,
  disabled,
  label = 'Linked websites',
}: WebsiteLinkSelectProps) {
  const id = useId();
  const { options, isLoading, isError } = useWebsiteOptions();
  const hintId = `${id}-hint`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[var(--color-text-primary)]">
        {label}
      </label>
      <AntSelect<string[]>
        id={id}
        mode="multiple"
        value={value}
        onChange={onChange}
        options={options}
        loading={isLoading}
        disabled={disabled}
        placeholder="No website: save it without using it yet"
        showSearch={{ optionFilterProp: 'label' }}
        aria-describedby={hintId}
        size="large"
        className="w-full"
      />
      <p id={hintId} aria-live="polite" className="text-xs text-[var(--color-text-muted)]">
        {isError ? 'Your websites could not be loaded. ' : ''}
        {linkingExplanation(value.length)}
      </p>
    </div>
  );
}
