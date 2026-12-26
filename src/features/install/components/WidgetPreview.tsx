import { ArrowUp, ChevronRight, MessageCircle, MessageCirclePlus, X } from 'lucide-react';
import { useState } from 'react';

import type { WidgetAppearance } from '@/features/install/types/install.types';
import {
  DEFAULT_WIDGET_GREETING,
  mixColors,
  textOnColor,
  toHexColor,
} from '@/features/install/utils/widget.utils';
import { cn } from '@/lib/utils';
import { resolveThemeMode, useThemeMode } from '@/stores/theme.store';

export interface WidgetPreviewProps {
  appearance: WidgetAppearance;
  websiteName: string;
  domain: string;
  starterQuestions: readonly string[];
}

/**
 * A drawing of the widget with the chosen options. It is not the real widget: that would need
 * the API key and would count as visitor traffic. Keep it in step with the backend's `widget.js`.
 */
export function WidgetPreview({
  appearance,
  websiteName,
  domain,
  starterQuestions,
}: WidgetPreviewProps) {
  const [open, setOpen] = useState(true);
  const panelTheme = resolveThemeMode(useThemeMode());
  const dark =
    appearance.theme === 'dark' || (appearance.theme === 'auto' && panelTheme === 'dark');
  const color = toHexColor(appearance.color);
  const on = textOnColor(color);
  const gradient = `linear-gradient(150deg, ${color}, ${mixColors(color, on === '#ffffff' ? '#0b1020' : '#ffffff', 0.28)})`;
  const title = appearance.title.trim() || websiteName;
  const onSoft = on === '#ffffff' ? 'rgb(255 255 255 / 0.18)' : 'rgb(20 23 28 / 0.1)';
  const side = appearance.position === 'left' ? 'items-start' : 'items-end';
  const surface = dark
    ? {
        background: '#131519',
        color: '#f1f3f5',
        line: '#2d3138',
        soft: '#1f2228',
        muted: '#a2abb6',
      }
    : {
        background: '#ffffff',
        color: '#14171c',
        line: '#e6e8ec',
        soft: '#f4f5f7',
        muted: '#5d6570',
      };

  return (
    <div className="surface overflow-hidden">
      <div className="flex items-center gap-3 border-b border-[var(--color-border)] px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="h-2.5 w-2.5 rounded-full bg-[var(--color-border-strong)]" />
          ))}
        </span>
        <span className="min-w-0 flex-1 truncate rounded-md bg-[var(--color-bg-muted)] px-3 py-1 text-center text-xs text-[var(--color-text-muted)]">
          {domain}
        </span>
      </div>

      <div
        className={cn(
          'bg-grid flex h-[560px] flex-col justify-end gap-3 bg-[var(--color-bg-canvas)] p-4',
          side,
        )}
      >
        {open ? (
          <figure
            key="panel"
            aria-label={`Preview of the chat window titled ${title}`}
            className="animate-pop-in flex min-h-0 w-full max-w-[330px] flex-1 flex-col overflow-hidden rounded-[20px] shadow-[0_24px_56px_-14px_rgb(16_20_28/0.35)]"
            style={{ background: surface.background, color: surface.color }}
          >
            <div
              className="px-4 pt-3.5 pb-7 transition-[background] duration-200"
              style={{ background: gradient, color: on }}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[15px] font-semibold"
                  style={{ background: onSoft }}
                >
                  {(Array.from(title)[0] ?? '?').toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-sm font-semibold">{title}</span>
                  <span className="block text-xs">AI assistant</span>
                </span>
                <MessageCirclePlus className="h-4 w-4 shrink-0" />
                <X className="h-4 w-4 shrink-0" />
              </div>
              <p className="mt-5 text-[22px] leading-tight font-semibold tracking-[-0.02em] break-words">
                {appearance.greeting.trim() || DEFAULT_WIDGET_GREETING}
              </p>
              <p className="mt-1.5 text-[13px]">Ask anything about {websiteName}.</p>
            </div>

            <div
              className="-mt-4 min-h-0 flex-1 space-y-2 overflow-hidden rounded-t-[18px] px-3.5 pt-4"
              style={{ background: surface.background }}
            >
              {starterQuestions.length > 0 ? (
                <p className="text-xs" style={{ color: surface.muted }}>
                  Try asking
                </p>
              ) : null}
              {starterQuestions.map((question) => (
                <p
                  key={question}
                  className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-[13px] font-medium"
                  style={{ borderColor: surface.line }}
                >
                  <span className="min-w-0 truncate">{question}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" style={{ color: surface.muted }} />
                </p>
              ))}
            </div>

            <div className="p-3">
              <div
                className="flex items-center justify-between rounded-2xl py-1.5 pr-1.5 pl-3.5 text-[13px]"
                style={{ background: surface.soft, color: surface.muted }}
              >
                Ask a question
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-[10px]"
                  style={{ background: color, color: on }}
                >
                  <ArrowUp className="h-4 w-4" />
                </span>
              </div>
            </div>
          </figure>
        ) : null}

        <button
          type="button"
          aria-label={open ? 'Close the preview chat' : 'Open the preview chat'}
          onClick={() => {
            setOpen((current) => !current);
          }}
          className="flex h-13 w-13 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-[0_10px_24px_-6px_rgb(16_20_28/0.45)] transition-transform duration-200 hover:-translate-y-0.5 active:scale-95"
          style={{ background: gradient, color: on }}
        >
          {open ? (
            <X className="h-6 w-6" aria-hidden="true" />
          ) : (
            <MessageCircle className="h-6 w-6" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
