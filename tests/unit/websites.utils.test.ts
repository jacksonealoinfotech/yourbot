import { describe, expect, it } from 'vitest';

import {
  crawlSettingsToFormValues,
  EMPTY_CRAWL_SETTINGS,
  looksLikeWebsiteUrl,
  toCrawlSettingsIn,
} from '@/features/websites/schemas/website.schemas';
import {
  describeErrorValue,
  estimateJobProgress,
  formatDuration,
  isJobActive,
} from '@/features/websites/utils/website.utils';
import { paginateLocally } from '@/utils/pagination.utils';

import { mockJob, mockWebsite } from '../mocks/websites.fixtures';

describe('toCrawlSettingsIn', () => {
  it('sends nothing on create when every field is left to the platform', () => {
    expect(toCrawlSettingsIn(EMPTY_CRAWL_SETTINGS, 'create')).toBeNull();
  });

  it('sends only the fields that were set on create', () => {
    expect(
      toCrawlSettingsIn(
        {
          ...EMPTY_CRAWL_SETTINGS,
          max_pages: 50,
          use_sitemap: 'no',
          exclude_patterns: ['/blog/*'],
        },
        'create',
      ),
    ).toEqual({ max_pages: 50, use_sitemap: false, exclude_patterns: ['/blog/*'] });
  });

  it('always sends the lists on update, so emptying one clears it', () => {
    const values = crawlSettingsToFormValues({
      ...mockWebsite().crawl_config,
      include_patterns: ['/docs/*'],
    });
    const payload = toCrawlSettingsIn({ ...values, include_patterns: [] }, 'update');

    expect(payload).toMatchObject({
      max_pages: 100,
      use_sitemap: true,
      render_javascript: 'auto',
      allowed_domains: [],
      include_patterns: [],
      exclude_patterns: [],
    });
  });
});

describe('looksLikeWebsiteUrl', () => {
  it.each(['example.com', 'https://example.com/path', 'http://shop.example.co.uk:8080'])(
    'accepts %s',
    (value) => {
      expect(looksLikeWebsiteUrl(value)).toBe(true);
    },
  );

  it.each(['localhost', 'ftp://example.com', 'javascript:alert(1)', 'not a url', 'example.'])(
    'rejects %s',
    (value) => {
      expect(looksLikeWebsiteUrl(value)).toBe(false);
    },
  );
});

describe('estimateJobProgress', () => {
  it('fills the first half while crawling and the second half while embedding', () => {
    expect(estimateJobProgress(mockJob({ status: 'PENDING' }))).toBe(0);
    expect(
      estimateJobProgress(
        mockJob({ status: 'CRAWLING', pages_crawled: 5, total_pages_discovered: 10 }),
      ),
    ).toBe(23);
    expect(
      estimateJobProgress(
        mockJob({ status: 'CRAWLING', pages_crawled: 0, total_pages_discovered: 0 }),
      ),
    ).toBe(0);
    expect(
      estimateJobProgress(mockJob({ status: 'EMBEDDING', pages_processed: 10, pages_crawled: 10 })),
    ).toBe(95);
    expect(estimateJobProgress(mockJob({ status: 'FAILED' }))).toBe(100);
  });

  it('knows which jobs are still running', () => {
    expect(isJobActive(mockJob({ status: 'INDEXING' }))).toBe(true);
    expect(isJobActive(mockJob({ status: 'PARTIALLY_COMPLETED' }))).toBe(false);
    expect(isJobActive(null)).toBe(false);
  });
});

describe('formatDuration', () => {
  it('formats elapsed time', () => {
    expect(formatDuration('2026-12-21T09:00:00Z', '2026-12-21T09:02:05Z')).toBe('2m 05s');
    expect(formatDuration('2026-12-21T09:00:00Z', '2026-12-21T10:15:00Z')).toBe('1h 15m');
    expect(formatDuration(null, null)).toBe('—');
  });
});

describe('describeErrorValue', () => {
  it('turns any value into plain text', () => {
    expect(describeErrorValue('<b>x</b>')).toBe('<b>x</b>');
    expect(describeErrorValue({ a: 1 })).toBe('{"a":1}');
    expect(describeErrorValue(undefined)).toBe('');
  });
});

describe('paginateLocally', () => {
  const items = Array.from({ length: 25 }, (_, index) => index);

  it('returns the requested page in the backend shape', () => {
    expect(paginateLocally(items, 2, 10)).toEqual({
      items: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
      meta: {
        page: 2,
        page_size: 10,
        total_items: 25,
        total_pages: 3,
        has_next: true,
        has_previous: true,
      },
    });
  });

  it('clamps an out-of-range page and handles an empty list', () => {
    expect(paginateLocally(items, 9, 10).meta.page).toBe(3);
    expect(paginateLocally([], 1, 10)).toMatchObject({
      items: [],
      meta: { total_items: 0, total_pages: 1, has_next: false },
    });
  });
});
