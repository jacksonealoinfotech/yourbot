import { BarChart3, Globe, MessageSquareText, ShieldCheck } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';

import { BrandMark } from '@/assets/icons/BrandMark';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { appConfig } from '@/config/app.config';
import { ROUTES } from '@/constants/route.constants';

const CURRENT_YEAR = new Date().getFullYear();

const VALUE_POINTS = [
  {
    icon: Globe,
    title: 'Learns your website',
    text: 'Crawl and index your pages so answers come from your own content.',
  },
  {
    icon: MessageSquareText,
    title: 'Test before you ship',
    text: 'Try the chatbot in the playground and review every conversation.',
  },
  {
    icon: BarChart3,
    title: 'See what visitors ask',
    text: 'Analytics, failure reasons and blocking, updated live.',
  },
];

function BrandPanel() {
  return (
    <aside
      aria-hidden="true"
      className="relative hidden overflow-hidden border-r border-[var(--color-border)] bg-[var(--color-bg-sidebar)] lg:flex lg:flex-col lg:justify-between lg:p-12"
    >
      {/* Soft gradient glows over a dotted grid */}
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_30%_20%,black,transparent_70%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_15%_8%,color-mix(in_srgb,var(--color-primary)_16%,transparent),transparent),radial-gradient(50%_45%_at_95%_95%,color-mix(in_srgb,var(--color-accent)_12%,transparent),transparent)]" />

      <Link
        to={ROUTES.HOME}
        tabIndex={-1}
        className="relative flex items-center gap-3 no-underline"
      >
        <BrandMark size={34} className="drop-shadow-md" />
        <span className="text-base font-semibold tracking-tight text-[var(--color-text-primary)]">
          {appConfig.name}
        </span>
      </Link>

      <div className="relative max-w-md">
        <h2 className="text-4xl leading-[1.1] font-semibold tracking-[-0.03em] text-[var(--color-text-primary)]">
          An AI assistant that <span className="text-gradient">knows your website</span>.
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-[var(--color-text-secondary)]">
          Set up, test and monitor chatbots for every site you run, from one workspace.
        </p>

        <ul className="stagger mt-10 space-y-5">
          {VALUE_POINTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] text-[var(--color-primary)] shadow-[var(--shadow-sm)]">
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-[var(--color-text-primary)]">
                  {title}
                </span>
                <span className="mt-0.5 block text-sm text-[var(--color-text-muted)]">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-xs text-[var(--color-text-muted)]">
        &copy; {CURRENT_YEAR} {appConfig.name}. All rights reserved.
      </p>
    </aside>
  );
}

export function AuthLayout() {
  return (
    <div className="grid min-h-screen bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>

      <BrandPanel />

      <div className="relative flex min-h-screen flex-col">
        <header className="flex h-16 items-center justify-between px-4 sm:px-8">
          <Link to={ROUTES.HOME} className="flex items-center gap-2.5 no-underline lg:invisible">
            <BrandMark size={30} />
            <span className="text-base font-semibold tracking-tight text-[var(--color-text-primary)]">
              {appConfig.name}
            </span>
          </Link>
          <ThemeToggle />
        </header>

        <main
          id="main-content"
          className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6"
        >
          <div className="animate-fade-up w-full max-w-[400px]">
            <div className="surface p-6 shadow-[var(--shadow-lg)] sm:p-8">
              <Outlet />
            </div>

            <div className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-[var(--color-text-muted)]">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[var(--color-success)]"
                aria-hidden="true"
              />
              <span>Your session is kept in memory only and ends when you close the tab</span>
            </div>
          </div>
        </main>

        <footer className="py-4 text-center text-xs text-[var(--color-text-muted)] lg:hidden">
          &copy; {CURRENT_YEAR} {appConfig.name}. All rights reserved.
        </footer>
      </div>
    </div>
  );
}
