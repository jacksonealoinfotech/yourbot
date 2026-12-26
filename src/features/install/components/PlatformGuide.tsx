import { Tabs } from 'antd';

const PLATFORMS: { key: string; label: string; steps: string[]; note?: string }[] = [
  {
    key: 'html',
    label: 'Any website',
    steps: [
      "Open your website's HTML, or the footer or layout file that every page shares.",
      'Paste the code just before the closing </body> tag.',
      'Save the file and publish your website.',
    ],
  },
  {
    key: 'wordpress',
    label: 'WordPress',
    steps: [
      'In your WordPress admin, install a plugin that adds code to every page, such as WPCode.',
      "Open the plugin's Header & Footer screen and paste the code into the Footer box.",
      'Save, then clear your cache if you use a caching plugin.',
    ],
  },
  {
    key: 'shopify',
    label: 'Shopify',
    steps: [
      'Go to Online Store, then Themes. Open the menu next to your theme and choose Edit code.',
      'Open theme.liquid in the Layout folder.',
      'Paste the code just before </body> and save.',
    ],
  },
  {
    key: 'wix',
    label: 'Wix',
    steps: [
      'In your site dashboard, open Settings, then Custom Code.',
      'Add custom code and paste the code. Choose All pages and Body - end.',
      'Apply, then publish your site.',
    ],
    note: 'Wix allows custom code on paid plans with a connected domain.',
  },
  {
    key: 'squarespace',
    label: 'Squarespace',
    steps: [
      'Search your site settings for Code Injection and open it.',
      'Paste the code into the Footer box.',
      'Save.',
    ],
    note: 'Code Injection is not included in every Squarespace plan.',
  },
  {
    key: 'webflow',
    label: 'Webflow',
    steps: [
      'Open Site settings, then Custom code.',
      'Paste the code into Footer code and save.',
      'Publish your site.',
    ],
    note: 'Webflow needs a paid plan for custom code.',
  },
];

/** Where to paste the install code, per website builder. */
export function PlatformGuide() {
  return (
    <div>
      <Tabs
        size="small"
        items={PLATFORMS.map(({ key, label, steps, note }) => ({
          key,
          label,
          children: (
            <div className="space-y-3">
              <ol className="space-y-3">
                {steps.map((step, index) => (
                  <li key={step} className="flex gap-3 text-sm text-[var(--color-text-secondary)]">
                    <span
                      aria-hidden="true"
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-bg-muted)] text-xs font-semibold text-[var(--color-text-primary)]"
                    >
                      {index + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
              {note ? <p className="text-xs text-[var(--color-text-muted)]">{note}</p> : null}
            </div>
          ),
        }))}
      />
      <p className="mt-4 text-xs text-[var(--color-text-muted)]">
        Avoid Google Tag Manager: it can remove the settings from the code, and the chat then does
        not start.
      </p>
    </div>
  );
}
