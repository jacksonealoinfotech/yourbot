# Premium UI + performance prompt

Paste everything below the line into Claude Code at the root of a React panel
(user panel, admin panel, …). It assumes the same stack as this repo: React 19, Vite
(rolldown), TypeScript, Ant Design 6, Tailwind 4, TanStack Query, Zustand,
lucide-react. Adjust the stack line if a project differs.

---

Make this app feel like a premium, polished SaaS product (the quality bar of Linear,
Vercel or Stripe dashboards) and improve its load and runtime performance. Do not
change behaviour, API calls, routes, copy that tests assert on, or business logic.
Leave files I have uncommitted changes in alone unless the change is needed.

## Before you start

1. Read `package.json`, `vite.config.ts`, `src/styles/*`, the theme provider, the
   layouts, and the shared components in `src/components/**`.
2. Run `npx vite build` and note the size of every chunk that `dist/index.html`
   preloads (the initial JS). That is the baseline you must beat.
3. Run the unit/integration tests once so you know what passed before.

## Performance

- **Don't force big vendors into one chunk.** Remove `codeSplitting` groups that
  bundle all of `antd`/`@ant-design` or all of `recharts` into a single chunk; they
  defeat tree shaking and make every route (even login) download the whole library.
  Keep a small `react`/`react-dom`/`react-router` group if it helps caching.
- **Load the font properly.** Self-host Inter Variable (`@fontsource-variable/inter`),
  imported once in the entry file. Never declare a font family that is never loaded.
- **No theme flash.** Add a tiny inline script in `index.html` that reads the
  persisted theme from localStorage (falling back to `prefers-color-scheme`) and sets
  `data-theme` / `.dark` / `color-scheme` on `<html>` before React mounts.
- **Prefetch routes on intent.** Expose a `preload()` on each lazy route and call it on
  hover/focus of sidebar links, so pages open instantly.
- **Skeletons, not spinners.** Route- and tab-level `Suspense` fallbacks render a
  layout-shaped skeleton (header + cards/table rows), not a full-screen spinner, so
  the shell never blanks out.
- **Cut animation weight.** If an animation library is only used for simple
  fade/slide-in, replace it with CSS keyframes and remove the dependency. Respect
  `prefers-reduced-motion`.
- **Ant Design:** set `theme.hashed: false` (single antd version) and keep the theme
  object memoised.
- **antd vs Tailwind cascade:** wrap the app in `<StyleProvider layer>` from
  `@ant-design/cssinjs` (install the exact version antd itself depends on, check
  `npm ls @ant-design/cssinjs` shows it deduped) and start `globals.css` with
  `@layer theme, base, antd, components, utilities;`. Otherwise antd's unlayered styles
  beat Tailwind utilities, so classes like `lg:hidden` on an antd `Button` silently do
  nothing.
- Re-run the build and report initial JS before → after (raw and gzip).

## Visual design system

Put every decision in tokens (CSS variables in `src/styles/variables.css` +
`theme.css`) and mirror them in one TypeScript token module that the antd
`ConfigProvider` reads, so Tailwind classes and antd components never disagree.

- **Palette:** a refined indigo/violet brand (light primary ≈ `#5b5bd6`, dark ≈
  `#7c7cf0` for text and `#6363dc` for solid fills so white labels keep 4.5:1), neutral
  zinc greys, and status colours that pass WCAG AA on their surface. Set antd's
  `colorSuccessBg/Border`, `colorWarningBg/Border`, `colorErrorBg/Border`,
  `colorInfoBg/Border` explicitly; the derived tints go muddy for deeper status colours. Dark mode is near-black (`#09090b` canvas, `#111113` surface) with
  hairline borders (`rgb(255 255 255 / 0.08)`), not navy.
- **Depth:** soft layered shadows (two or three stacked low-opacity shadows), a 1px
  inner top highlight on dark surfaces, and a subtle brand glow on focus rings and
  primary buttons. No heavy drop shadows.
- **Shape:** radius 8 (inputs, buttons), 12 (cards, tables), 16 (modals, hero panels).
- **Type:** Inter Variable with `cv11`, `ss01` features; tight tracking on headings
  (`-0.02em`); tabular numerals for stats, tables and money; a clear scale
  (page title 24–28/600, section 16/600, body 14, meta 12).
- **Antd component tokens:** tune Button (height 36, gradient primary with inner
  highlight), Input/Select (height 36, soft focus ring), Card, Table (muted uppercase
  12px header, row hover, roomy padding), Tabs (pill or underline with brand ink),
  Modal (radius 16, blur backdrop), Menu, Tag, Tooltip, Dropdown, Segmented.

## Layout polish

- **Sidebar:** brand lockup at the top, grouped nav with a clear active state (tinted
  background + 2px brand indicator), smooth collapse, user card at the bottom.
- **Top bar:** sticky, translucent with `backdrop-blur`, hairline bottom border.
- **Auth pages:** split screen. Left: brand panel with a soft gradient mesh/grid
  pattern, product promise and 3 short value points. Right: the form in a clean card.
  On mobile only the form shows.
- **Page header:** title, optional subtitle and actions, consistent spacing.
- **Cards and stat tiles:** icon in a tinted rounded square, large tabular value,
  muted label, gentle hover lift only on clickable cards.
- **Empty, error and 404/403 states:** illustrated with an icon in a layered circle,
  a helpful sentence and a primary action.
- **Micro-interactions:** 150–200 ms ease-out transitions on hover/press, fade-up on
  page enter, and nothing that moves layout.

## Constraints

- Accessibility stays at WCAG 2.2 AA: visible focus rings, contrast, the skip link,
  aria labels, keyboard navigation.
- Light and dark mode both look intentional; check every change in both.
- Prefer changing tokens and shared components over editing individual pages.
- No new UI libraries; antd + Tailwind + lucide only (a font package is fine).

## Finish

Run type-check, lint and tests; fix anything you broke. Report what changed, the
bundle numbers before → after, and anything you left for later.
