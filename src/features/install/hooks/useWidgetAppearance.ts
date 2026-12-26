import { useState } from 'react';

import { APP_STORAGE_KEYS } from '@/constants/app.constants';
import type { WidgetAppearance } from '@/features/install/types/install.types';
import { DEFAULT_APPEARANCE } from '@/features/install/utils/widget.utils';
import { storage } from '@/utils/storage.utils';

type Saved = Record<string, Partial<WidgetAppearance>>;

/** Stored data can be from an older version, so every value is checked. */
function readAppearance(websiteId: string): WidgetAppearance {
  const saved = storage.get<Saved | null>(APP_STORAGE_KEYS.WIDGET_APPEARANCE, null)?.[websiteId];
  const text = (value: unknown, fallback: string) => (typeof value === 'string' ? value : fallback);
  return {
    title: text(saved?.title, DEFAULT_APPEARANCE.title),
    greeting: text(saved?.greeting, DEFAULT_APPEARANCE.greeting),
    color: text(saved?.color, DEFAULT_APPEARANCE.color),
    theme: saved?.theme === 'dark' || saved?.theme === 'auto' ? saved.theme : 'light',
    position: saved?.position === 'left' ? 'left' : 'right',
  };
}

/**
 * The widget options being edited. The backend has nowhere to store them (they live in the
 * script tag on the owner's website), so this browser remembers them. Never the API key.
 */
export function useWidgetAppearance(websiteId: string) {
  const [appearance, setAppearance] = useState(() => readAppearance(websiteId));

  const update = (change: Partial<WidgetAppearance>) => {
    const next = { ...appearance, ...change };
    setAppearance(next);
    storage.set(APP_STORAGE_KEYS.WIDGET_APPEARANCE, {
      ...storage.get<Saved | null>(APP_STORAGE_KEYS.WIDGET_APPEARANCE, null),
      [websiteId]: next,
    });
  };

  return { appearance, update };
}
