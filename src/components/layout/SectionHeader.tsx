import type { ReactNode } from 'react';

export interface SectionHeaderProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}

/** Heading of one section inside a page, such as a website tab. */
export function SectionHeader({ title, description, actions }: SectionHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">{title}</h2>
        {description ? (
          <p className="mt-0.5 max-w-2xl text-sm text-[var(--color-text-secondary)]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
