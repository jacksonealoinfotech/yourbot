import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import { FormNumberInput, FormSelect, FormTagsInput } from '@/components/forms';
import {
  CRAWL_LIMITS,
  type CrawlSettingsFormValues,
  type RenderChoice,
  type SitemapChoice,
} from '@/features/websites/schemas/website.schemas';
import type { SelectOption } from '@/types';

/** Any form that nests the crawl settings under `crawl`. */
interface FormWithCrawl extends FieldValues {
  crawl: CrawlSettingsFormValues;
}

export interface CrawlSettingsFieldsProps<TValues extends FormWithCrawl> {
  control: Control<TValues>;
  /** `create`: empty means "server default". `update`: shows the current values. */
  mode: 'create' | 'update';
  disabled?: boolean;
}

const SITEMAP_OPTIONS: SelectOption<SitemapChoice>[] = [
  { label: 'Use the sitemap', value: 'yes' },
  { label: "Don't use the sitemap", value: 'no' },
];

const RENDER_OPTIONS: SelectOption<RenderChoice>[] = [
  { label: 'Auto: only when a page needs it', value: 'auto' },
  { label: 'Never: plain HTML only (fastest)', value: 'never' },
  { label: 'Always: render every page', value: 'always' },
];

const DEFAULT_OPTION = { label: 'Platform default', value: 'default' } as const;

/** The crawl settings of the add-website form and the website settings tab. */
export function CrawlSettingsFields<TValues extends FormWithCrawl>({
  control,
  mode,
  disabled,
}: CrawlSettingsFieldsProps<TValues>) {
  const name = (field: keyof CrawlSettingsFormValues) => `crawl.${field}` as FieldPath<TValues>;
  const emptyHint = mode === 'create' ? 'Leave empty for the platform default.' : undefined;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormNumberInput
          control={control}
          name={name('max_pages')}
          label="Max pages"
          min={1}
          placeholder={mode === 'create' ? 'Default' : undefined}
          hint={emptyHint ?? 'The platform may cap this.'}
          disabled={disabled}
        />
        <FormNumberInput
          control={control}
          name={name('max_depth')}
          label="Max link depth"
          min={0}
          max={CRAWL_LIMITS.MAX_DEPTH}
          placeholder={mode === 'create' ? 'Default' : undefined}
          hint={`0 to ${CRAWL_LIMITS.MAX_DEPTH} clicks from the start page.`}
          disabled={disabled}
        />
        <FormNumberInput
          control={control}
          name={name('request_delay_ms')}
          label="Delay between requests"
          min={0}
          max={CRAWL_LIMITS.MAX_REQUEST_DELAY_MS}
          suffix="ms"
          placeholder={mode === 'create' ? 'Default' : undefined}
          hint="Values below the platform minimum are raised to it."
          disabled={disabled}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormSelect<TValues, FieldPath<TValues>, SitemapChoice>
          control={control}
          name={name('use_sitemap')}
          label="Sitemap"
          options={mode === 'create' ? [DEFAULT_OPTION, ...SITEMAP_OPTIONS] : SITEMAP_OPTIONS}
          disabled={disabled}
        />
        <FormSelect<TValues, FieldPath<TValues>, RenderChoice>
          control={control}
          name={name('render_javascript')}
          label="Render JavaScript"
          options={mode === 'create' ? [DEFAULT_OPTION, ...RENDER_OPTIONS] : RENDER_OPTIONS}
          hint="Needed for sites that build their content in the browser."
          disabled={disabled}
        />
      </div>

      <FormTagsInput
        control={control}
        name={name('allowed_domains')}
        label="Also crawl these domains"
        placeholder="docs.example.com"
        hint={`Up to ${CRAWL_LIMITS.MAX_ALLOWED_DOMAINS} host names. Press Enter after each.`}
        tokenSeparators={[',', ' ']}
        maxCount={CRAWL_LIMITS.MAX_ALLOWED_DOMAINS}
        disabled={disabled}
      />
      <FormTagsInput
        control={control}
        name={name('include_patterns')}
        label="Only crawl URLs matching"
        placeholder="/blog/*"
        hint={`Wildcard patterns matched against the path or full URL, such as /blog/*. Up to ${CRAWL_LIMITS.MAX_PATTERNS}; empty means every page.`}
        tokenSeparators={[',']}
        maxCount={CRAWL_LIMITS.MAX_PATTERNS}
        disabled={disabled}
      />
      <FormTagsInput
        control={control}
        name={name('exclude_patterns')}
        label="Skip URLs matching"
        placeholder="/admin/*"
        hint={`Up to ${CRAWL_LIMITS.MAX_PATTERNS} patterns.`}
        tokenSeparators={[',']}
        maxCount={CRAWL_LIMITS.MAX_PATTERNS}
        disabled={disabled}
      />
    </div>
  );
}
