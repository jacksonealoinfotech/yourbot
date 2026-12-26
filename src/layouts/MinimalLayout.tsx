import { Outlet } from 'react-router-dom';

import { BrandMark } from '@/assets/icons/BrandMark';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { appConfig } from '@/config/app.config';

export function MinimalLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)]">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>

      <header className="relative z-10 flex h-16 items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <BrandMark size={28} />
          <span className="text-sm font-semibold tracking-tight">{appConfig.name}</span>
        </div>
        <ThemeToggle />
      </header>

      <main
        id="main-content"
        className="relative flex flex-1 items-center justify-center overflow-hidden p-6"
      >
        <div
          aria-hidden="true"
          className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_65%)]"
        />
        <div className="animate-fade-up relative">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
