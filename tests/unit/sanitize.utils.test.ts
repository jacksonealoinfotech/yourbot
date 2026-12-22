import { describe, expect, it } from 'vitest';

import { isSafeExternalUrl, safeActionUrl, sanitizeHtml } from '@/utils/sanitize.utils';

describe('sanitize.utils', () => {
  it('strips dangerous script tags and event handlers from HTML', () => {
    const dirty = '<p onclick="alert(1)">Hello <strong>World</strong></p><script>evil()</script>';
    const clean = sanitizeHtml(dirty);

    expect(clean).toContain('<p>Hello <strong>World</strong></p>');
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('onclick');
  });

  it('allows safe external protocols and blocks javascript: URLs', () => {
    expect(isSafeExternalUrl('https://example.com/docs')).toBe(true);
    expect(isSafeExternalUrl('mailto:security@example.com')).toBe(true);
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalUrl('not-a-url')).toBe(false);
  });

  describe('safeActionUrl (chatbot action scheme guard)', () => {
    it.each([
      ['https://example.com/pricing', 'https://example.com/pricing'],
      ['http://example.com', 'http://example.com/'],
      ['tel:+15551234567', 'tel:+15551234567'],
      ['mailto:hello@example.com', 'mailto:hello@example.com'],
      ['https://wa.me/15551234567?text=Hi', 'https://wa.me/15551234567?text=Hi'],
    ])('allows %s', (input, expected) => {
      expect(safeActionUrl(input)).toBe(expected);
    });

    it.each([
      'javascript:alert(1)',
      'JavaScript:alert(document.cookie)',
      ' javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'ftp://example.com',
      '/relative/path',
      '//example.com/protocol-relative',
      'not a url',
      '',
      'https://',
    ])('blocks %s', (input) => {
      expect(safeActionUrl(input)).toBeNull();
    });
  });
});
