import { describe, expect, it } from 'vitest';

import {
  baseSnippet,
  customizeSnippet,
  DEFAULT_APPEARANCE,
  isWidgetColor,
  textOnColor,
  toHexColor,
  widgetScriptUrl,
} from '@/features/install/utils/widget.utils';

const SNIPPET = '<script src="https://api.example.com/widget.js" data-api-key="k1" defer></script>';

describe('install snippet', () => {
  it('builds the same snippet as the backend', () => {
    expect(baseSnippet(widgetScriptUrl('https://api.example.com/api/v1'), 'k1')).toBe(SNIPPET);
  });

  it('leaves the snippet alone when nothing was changed', () => {
    expect(customizeSnippet(SNIPPET, DEFAULT_APPEARANCE)).toBe(SNIPPET);
    expect(customizeSnippet(SNIPPET, { ...DEFAULT_APPEARANCE, color: '#2563EB' })).toBe(SNIPPET);
  });

  it('adds only the changed options, before defer', () => {
    expect(
      customizeSnippet(SNIPPET, {
        title: 'Ask us',
        greeting: 'Hello!',
        color: '#0f766e',
        theme: 'auto',
        position: 'left',
      }),
    ).toBe(
      '<script src="https://api.example.com/widget.js" data-api-key="k1" data-title="Ask us" data-greeting="Hello!" data-color="#0f766e" data-theme="auto" data-position="left" defer></script>',
    );
  });

  it('cannot be broken out of by a title, a greeting or a key', () => {
    const element = document.createElement('div');
    const attack = '"></script><img src=x onerror=alert(1)>';
    element.innerHTML = customizeSnippet(baseSnippet('https://a.example/widget.js', attack), {
      ...DEFAULT_APPEARANCE,
      title: attack,
      greeting: attack,
    });
    expect(element.children).toHaveLength(1);
    expect(element.querySelector('script')?.dataset).toMatchObject({
      apiKey: attack,
      title: attack,
      greeting: attack,
    });
  });

  it('drops colors the widget would ignore', () => {
    for (const color of ['red', '#12345', '#1234567', '#ggg', '']) {
      expect(isWidgetColor(color)).toBe(false);
      expect(customizeSnippet(SNIPPET, { ...DEFAULT_APPEARANCE, color })).toBe(SNIPPET);
    }
  });

  it('normalizes colors and picks readable text', () => {
    expect(toHexColor('#ABC')).toBe('#aabbcc');
    expect(toHexColor('#11223344')).toBe('#112233');
    expect(toHexColor('nope')).toBe('#2563eb');
    expect(textOnColor('#111111')).toBe('#ffffff');
    expect(textOnColor('#ffe14d')).toBe('#14171c');
  });
});
