import type { WidgetAppearance } from '@/features/install/types/install.types';

/** Defaults of `widget.js`: attributes with these values are left out of the snippet. */
export const DEFAULT_WIDGET_COLOR = '#2563eb';
export const DEFAULT_WIDGET_GREETING = 'Hi, how can we help?';

export const DEFAULT_APPEARANCE: WidgetAppearance = {
  title: '',
  greeting: '',
  color: DEFAULT_WIDGET_COLOR,
  theme: 'light',
  position: 'right',
};

/** Stands in for the key when it is unknown: the backend shows a key only once. */
export const API_KEY_PLACEHOLDER = 'YOUR_API_KEY';

/** The same colours `widget.js` accepts; it ignores anything else. */
const WIDGET_COLOR_PATTERN = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export function isWidgetColor(value: string): boolean {
  return WIDGET_COLOR_PATTERN.test(value.trim());
}

/** `#rrggbb` for any accepted colour, or the default colour. */
export function toHexColor(value: string): string {
  const match = WIDGET_COLOR_PATTERN.exec(value.trim())?.[1];
  if (!match) {
    return DEFAULT_WIDGET_COLOR;
  }
  const full = match.length < 6 ? match.replace(/./g, '$&$&') : match;
  return `#${full.slice(0, 6).toLowerCase()}`;
}

function channels(hex: string): [number, number, number] {
  return [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16)) as [
    number,
    number,
    number,
  ];
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/** Mixes two `#rrggbb` colours; `amount` 0 keeps `from`, 1 gives `to`. */
export function mixColors(from: string, to: string, amount: number): string {
  const target = channels(to);
  const mixed = channels(from).map((value, index) =>
    Math.round(value + ((target[index] ?? 0) - value) * amount)
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${mixed.join('')}`;
}

/** Text colour on the brand colour, chosen like `widget.js` does. */
export function textOnColor(color: string): string {
  return contrastRatio(color, '#ffffff') >= 3.6 ? '#ffffff' : '#14171c';
}

function escapeAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/** The script lives at the root of the API's host: `https://host/api/v1` -> `https://host/widget.js`. */
export function widgetScriptUrl(apiBaseUrl: string): string {
  return new URL('/widget.js', apiBaseUrl).toString();
}

/** The snippet the backend would return for `apiKey`. */
export function baseSnippet(scriptUrl: string, apiKey: string): string {
  return `<script src="${escapeAttribute(scriptUrl)}" data-api-key="${escapeAttribute(apiKey)}" defer></script>`;
}

/** Adds the chosen options to a snippet. Defaults are left out, so an untouched one is unchanged. */
export function customizeSnippet(snippet: string, appearance: WidgetAppearance): string {
  const attributes: string[] = [];
  const title = appearance.title.trim();
  if (title) {
    attributes.push(`data-title="${escapeAttribute(title)}"`);
  }
  const greeting = appearance.greeting.trim();
  if (greeting && greeting !== DEFAULT_WIDGET_GREETING) {
    attributes.push(`data-greeting="${escapeAttribute(greeting)}"`);
  }
  const color = appearance.color.trim();
  if (isWidgetColor(color) && toHexColor(color) !== DEFAULT_WIDGET_COLOR) {
    attributes.push(`data-color="${color}"`);
  }
  if (appearance.theme !== DEFAULT_APPEARANCE.theme) {
    attributes.push(`data-theme="${appearance.theme}"`);
  }
  if (appearance.position !== DEFAULT_APPEARANCE.position) {
    attributes.push(`data-position="${appearance.position}"`);
  }
  const insertAt = snippet.search(/\s+defer\b|><\/script>/);
  if (attributes.length === 0 || insertAt === -1) {
    return snippet;
  }
  return `${snippet.slice(0, insertAt)} ${attributes.join(' ')}${snippet.slice(insertAt)}`;
}
