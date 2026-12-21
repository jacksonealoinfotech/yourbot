import { z } from 'zod';

import type {
  CrawlSettingsIn,
  CrawlSettingsOut,
  JavaScriptRenderMode,
} from '@/features/websites/types/website.types';

/** Limits enforced by the backend `CrawlSettingsIn` schema. */
export const CRAWL_LIMITS = {
  MAX_DEPTH: 10,
  MAX_REQUEST_DELAY_MS: 30000,
  MAX_ALLOWED_DOMAINS: 5,
  MAX_PATTERNS: 20,
  MAX_PATTERN_LENGTH: 200,
} as const;

/** `'default'` leaves the setting to the server (create) or unchanged (update). */
export type SitemapChoice = 'default' | 'yes' | 'no';
export type RenderChoice = 'default' | JavaScriptRenderMode;

/** True for `example.com`, `https://example.com/path`, `http://shop.example.co.uk:8080`. */
export function looksLikeWebsiteUrl(value: string): boolean {
  const candidate = value.includes('://') ? value : `https://${value}`;
  try {
    const parsed = new URL(candidate);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.hostname.includes('.') &&
      !parsed.hostname.startsWith('.') &&
      !parsed.hostname.endsWith('.')
    );
  } catch {
    return false;
  }
}

/** Mirrors the backend hostname check for `allowed_domains`. */
function isHostname(value: string): boolean {
  return value.includes('.') && !/[/:\s]/.test(value);
}

const optionalInt = (min: number, max: number | undefined, label: string) => {
  let schema = z
    .number({ error: `${label} must be a number` })
    .int(`${label} must be a whole number`);
  schema = schema.min(min, `${label} must be at least ${min}`);
  if (max !== undefined) {
    schema = schema.max(max, `${label} must be at most ${max}`);
  }
  return schema.nullable();
};

const patternList = (label: string) =>
  z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(
          CRAWL_LIMITS.MAX_PATTERN_LENGTH,
          `Each pattern must be at most ${CRAWL_LIMITS.MAX_PATTERN_LENGTH} characters`,
        ),
    )
    .max(CRAWL_LIMITS.MAX_PATTERNS, `Add at most ${CRAWL_LIMITS.MAX_PATTERNS} ${label}`);

export const crawlSettingsFormSchema = z.object({
  max_pages: optionalInt(1, undefined, 'Max pages'),
  max_depth: optionalInt(0, CRAWL_LIMITS.MAX_DEPTH, 'Max depth'),
  request_delay_ms: optionalInt(0, CRAWL_LIMITS.MAX_REQUEST_DELAY_MS, 'Request delay'),
  use_sitemap: z.enum(['default', 'yes', 'no']),
  render_javascript: z.enum(['default', 'never', 'auto', 'always']),
  allowed_domains: z
    .array(
      z
        .string()
        .trim()
        .toLowerCase()
        .refine(isHostname, 'Enter host names only, such as shop.example.com'),
    )
    .max(
      CRAWL_LIMITS.MAX_ALLOWED_DOMAINS,
      `Add at most ${CRAWL_LIMITS.MAX_ALLOWED_DOMAINS} domains`,
    ),
  include_patterns: patternList('include patterns'),
  exclude_patterns: patternList('exclude patterns'),
});

export type CrawlSettingsFormValues = z.infer<typeof crawlSettingsFormSchema>;

export const addWebsiteSchema = z.object({
  url: z
    .string()
    .trim()
    .min(4, 'Enter your website address')
    .max(2048, 'The address must be at most 2048 characters')
    .refine(looksLikeWebsiteUrl, 'Enter an address such as example.com or https://example.com'),
  name: z.string().trim().max(255, 'The name must be at most 255 characters'),
  crawl: crawlSettingsFormSchema,
});

export type AddWebsiteFormValues = z.infer<typeof addWebsiteSchema>;

export const websiteSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(255, 'The name must be at most 255 characters'),
  crawl: crawlSettingsFormSchema,
});

export type WebsiteSettingsFormValues = z.infer<typeof websiteSettingsSchema>;

export const EMPTY_CRAWL_SETTINGS: CrawlSettingsFormValues = {
  max_pages: null,
  max_depth: null,
  request_delay_ms: null,
  use_sitemap: 'default',
  render_javascript: 'default',
  allowed_domains: [],
  include_patterns: [],
  exclude_patterns: [],
};

export function crawlSettingsToFormValues(config: CrawlSettingsOut): CrawlSettingsFormValues {
  return {
    max_pages: config.max_pages,
    max_depth: config.max_depth,
    request_delay_ms: config.request_delay_ms,
    use_sitemap: config.use_sitemap ? 'yes' : 'no',
    render_javascript: config.render_javascript,
    allowed_domains: [...config.allowed_domains],
    include_patterns: [...config.include_patterns],
    exclude_patterns: [...config.exclude_patterns],
  };
}

/**
 * Builds `CrawlSettingsIn`. On create, empty fields are omitted so the server defaults apply.
 * On update, lists are always sent so that removing every entry clears them.
 * Returns `null` when nothing would be sent.
 */
export function toCrawlSettingsIn(
  values: CrawlSettingsFormValues,
  mode: 'create' | 'update',
): CrawlSettingsIn | null {
  const settings: CrawlSettingsIn = {};
  if (values.max_pages !== null) {
    settings.max_pages = values.max_pages;
  }
  if (values.max_depth !== null) {
    settings.max_depth = values.max_depth;
  }
  if (values.request_delay_ms !== null) {
    settings.request_delay_ms = values.request_delay_ms;
  }
  if (values.use_sitemap !== 'default') {
    settings.use_sitemap = values.use_sitemap === 'yes';
  }
  if (values.render_javascript !== 'default') {
    settings.render_javascript = values.render_javascript;
  }
  for (const key of ['allowed_domains', 'include_patterns', 'exclude_patterns'] as const) {
    const list = values[key];
    if (mode === 'update' || list.length > 0) {
      settings[key] = list;
    }
  }
  return Object.keys(settings).length > 0 ? settings : null;
}

/** Form field names of the crawl settings, for mapping backend validation errors. */
export const CRAWL_FIELD_NAMES = [
  'crawl.max_pages',
  'crawl.max_depth',
  'crawl.request_delay_ms',
  'crawl.use_sitemap',
  'crawl.render_javascript',
  'crawl.allowed_domains',
  'crawl.include_patterns',
  'crawl.exclude_patterns',
] as const;
