import { ExternalLink as ExternalLinkIcon, Mail, MessageCircle, Phone } from 'lucide-react';
import type { ReactNode } from 'react';

import type { ChatAction, ChatActionType } from '@/features/chat/types/chat.types';
import { safeActionUrl } from '@/utils/sanitize.utils';

const ICONS: Record<ChatActionType, ReactNode> = {
  link: <ExternalLinkIcon className="h-3.5 w-3.5" aria-hidden="true" />,
  call: <Phone className="h-3.5 w-3.5" aria-hidden="true" />,
  email: <Mail className="h-3.5 w-3.5" aria-hidden="true" />,
  whatsapp: <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />,
};

/**
 * The bot's suggested actions as link buttons. Each URL passes the scheme guard first; an
 * action with any other scheme is not rendered at all.
 */
export function ChatActions({ actions }: { actions: readonly ChatAction[] }) {
  const safe = actions.flatMap((action) => {
    const href = safeActionUrl(action.url);
    return href ? [{ action, href }] : [];
  });
  if (safe.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Suggested actions">
      {safe.map(({ action, href }, index) => {
        const opensNewTab = href.startsWith('http');
        return (
          <li key={`${action.type}-${href}-${String(index)}`}>
            <a
              href={href}
              {...(opensNewTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-primary)] px-3 py-1 text-xs font-medium text-[var(--color-primary)] no-underline transition-colors hover:bg-[var(--color-primary-subtle)]"
            >
              {ICONS[action.type]}
              {action.label}
              {opensNewTab ? <span className="sr-only"> (opens in a new tab)</span> : null}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
