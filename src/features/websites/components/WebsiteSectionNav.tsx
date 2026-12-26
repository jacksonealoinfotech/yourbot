import { type KeyboardEvent, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import { WEBSITE_TAB_GROUPS, WEBSITE_TAB_ITEMS } from '@/config/navigation.config';
import { websitePath, type WebsiteTab } from '@/constants/route.constants';
import { cn } from '@/lib/utils';

export interface WebsiteSectionNavProps {
  websiteId: string;
  active: WebsiteTab;
  /** `id` of the panel these tabs control. */
  panelId: string;
}

/**
 * The website's sections: a grouped rail on wide screens, a scrolling strip on narrow ones.
 * Tabs are links (each section has its own URL); arrow keys move between them.
 */
export function WebsiteSectionNav({ websiteId, active, panelId }: WebsiteSectionNavProps) {
  const listRef = useRef<HTMLDivElement>(null);

  // On narrow screens the open section can be outside the strip.
  useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && tab && list.scrollWidth > list.clientWidth) {
      list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
    }
  }, [active]);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, key: WebsiteTab) => {
    const last = WEBSITE_TAB_ITEMS.length - 1;
    const index = WEBSITE_TAB_ITEMS.findIndex((item) => item.key === key);
    let next: number;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        next = index === last ? 0 : index + 1;
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
        next = index === 0 ? last : index - 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = last;
        break;
      case ' ':
        // Links open on Enter only; tabs are expected to open on Space too.
        event.preventDefault();
        event.currentTarget.click();
        return;
      default:
        return;
    }
    event.preventDefault();
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label="Website sections"
      className="no-scrollbar relative -mx-4 flex gap-1 overflow-x-auto border-b border-[var(--color-border)] px-4 pb-2 sm:-mx-6 sm:px-6 xl:sticky xl:top-22 xl:mx-0 xl:flex-col xl:gap-5 xl:self-start xl:overflow-visible xl:border-b-0 xl:p-0"
    >
      {WEBSITE_TAB_GROUPS.map((group) => (
        <div
          key={group.key}
          role="presentation"
          className="flex shrink-0 gap-1 not-first:border-l not-first:border-[var(--color-border)] not-first:pl-1 xl:flex-col xl:gap-0.5 xl:not-first:border-l-0 xl:not-first:pl-0"
        >
          {group.label ? (
            <p
              aria-hidden="true"
              className="mb-1 hidden px-2.5 text-xs font-medium text-[var(--color-text-muted)] xl:block"
            >
              {group.label}
            </p>
          ) : null}
          {group.items.map(({ key, label, icon: Icon }) => {
            const selected = key === active;
            return (
              <Link
                key={key}
                to={websitePath(websiteId, key)}
                role="tab"
                aria-selected={selected}
                aria-controls={selected ? panelId : undefined}
                tabIndex={selected ? 0 : -1}
                onKeyDown={(event) => {
                  onKeyDown(event, key);
                }}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium whitespace-nowrap no-underline transition-colors duration-150 xl:h-8',
                  selected
                    ? 'bg-[var(--color-primary-subtle)] text-[var(--color-primary)]'
                    : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-muted)] hover:text-[var(--color-text-primary)]',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}
