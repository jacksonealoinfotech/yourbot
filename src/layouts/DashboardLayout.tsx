import type { MenuProps } from 'antd';
import {
  ChevronDown,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  User as UserIcon,
} from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';

import { preloadRoute } from '@/app/router/routes';
import { BrandMark } from '@/assets/icons/BrandMark';
import { RealtimeStatusIndicator } from '@/components/common/RealtimeStatusIndicator';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Button } from '@/components/ui/Button';
import { Avatar, Drawer, Dropdown, Tooltip } from '@/components/ui/OverlayAndDisplay';
import { appConfig } from '@/config/app.config';
import { DASHBOARD_NAV_ITEMS, type NavItem } from '@/config/navigation.config';
import { DEFAULT_AUTHENTICATED_ROUTE, ROUTES } from '@/constants/route.constants';
import { cn } from '@/lib/utils';
import { hasRequiredRole, useAuthUser } from '@/stores/auth.store';
import { useMobileNavOpen, useSidebarCollapsed, useUiStore } from '@/stores/ui.store';
import type { AuthUser } from '@/types';

const CURRENT_YEAR = new Date().getFullYear();

export interface DashboardLayoutProps {
  navItems?: NavItem[];
  onLogout?: () => void | Promise<void>;
}

function SidebarContent({
  items,
  collapsed,
  user,
  onNavigate,
}: {
  items: NavItem[];
  collapsed: boolean;
  user: AuthUser | null;
  onNavigate?: () => void;
}) {
  const visibleItems = items.filter((item) => hasRequiredRole(user, item.roles));

  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center px-4',
          collapsed ? 'justify-center' : 'gap-3 px-5',
        )}
      >
        <BrandMark size={30} className="shrink-0 drop-shadow-sm" />
        {!collapsed ? (
          <div className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold tracking-tight text-[var(--color-text-primary)]">
              {appConfig.name}
            </span>
          </div>
        ) : null}
      </div>

      <nav aria-label="Sidebar navigation" className="flex-1 overflow-y-auto px-3 pt-3">
        <div className="space-y-0.5">
          {visibleItems.map((item) => {
            const prefetch = () => {
              preloadRoute(item.path);
            };
            const link = (
              <NavLink
                key={item.key}
                to={item.path}
                end={item.end ?? false}
                onClick={onNavigate}
                onMouseEnter={prefetch}
                onFocus={prefetch}
                className={({ isActive }) =>
                  cn(
                    'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium no-underline transition-colors duration-150',
                    collapsed ? 'justify-center px-2 py-2.5' : '',
                    isActive
                      ? 'bg-[var(--color-primary-subtle)] text-[var(--color-text-primary)]'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-muted)] hover:text-[var(--color-text-primary)]',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-1/2 left-0 h-5 w-[3px] -translate-x-3 -translate-y-1/2 rounded-r-full bg-[var(--color-primary)]"
                      />
                    ) : null}
                    <span
                      className={cn(
                        'shrink-0 transition-colors',
                        isActive
                          ? 'text-[var(--color-primary)]'
                          : 'text-[var(--color-text-muted)] group-hover:text-[var(--color-text-primary)]',
                      )}
                    >
                      {item.icon}
                    </span>
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                  </>
                )}
              </NavLink>
            );

            return collapsed ? (
              <Tooltip key={item.key} title={item.label} placement="right">
                {link}
              </Tooltip>
            ) : (
              link
            );
          })}
        </div>
      </nav>

      {/* Build details help while developing; customers never need them. */}
      {!collapsed && !appConfig.isProd ? (
        <p className="px-6 py-4 text-xs text-[var(--color-text-muted)]">
          <span className="capitalize">{appConfig.environment}</span> · v{appConfig.version}
        </p>
      ) : null}
    </div>
  );
}

export function DashboardLayout({
  navItems = DASHBOARD_NAV_ITEMS,
  onLogout,
}: DashboardLayoutProps) {
  const navigate = useNavigate();
  const user = useAuthUser();
  const collapsed = useSidebarCollapsed();
  const mobileNavOpen = useMobileNavOpen();
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen);

  const initials =
    user?.full_name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() ?? 'U';

  const profileMenuItems: MenuProps['items'] = [
    {
      key: 'user-info',
      label: (
        <div className="px-1 py-0.5">
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            {user?.full_name ?? 'Guest'}
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">{user?.email ?? ''}</p>
        </div>
      ),
      disabled: true,
    },
    { type: 'divider' },
    {
      key: 'account',
      icon: <Settings className="h-4 w-4" aria-hidden="true" />,
      label: 'Account settings',
      onClick: () => {
        void navigate(ROUTES.ACCOUNT);
      },
    },
    {
      key: 'logout',
      icon: <LogOut className="h-4 w-4" aria-hidden="true" />,
      label: 'Sign out',
      danger: true,
      onClick: () => {
        void onLogout?.();
      },
    },
  ];

  return (
    <div className="flex min-h-screen bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)]">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>

      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Primary sidebar"
        className={cn(
          'hidden shrink-0 border-r border-[var(--color-border)] bg-[var(--color-bg-sidebar)] transition-[width] duration-200 ease-[var(--ease-out)] lg:block',
          collapsed ? 'w-[var(--sidebar-collapsed-width)]' : 'w-[var(--sidebar-width)]',
        )}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent items={navItems} collapsed={collapsed} user={user} />
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      <Drawer
        placement="left"
        open={mobileNavOpen}
        onClose={() => {
          setMobileNavOpen(false);
        }}
        size={272}
        styles={{ body: { padding: 0 }, header: { display: 'none' } }}
      >
        <SidebarContent
          items={navItems}
          collapsed={false}
          user={user}
          onNavigate={() => {
            setMobileNavOpen(false);
          }}
        />
      </Drawer>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-[var(--z-sticky)] flex h-16 items-center justify-between border-b border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-bg-canvas)_78%,transparent)] px-4 backdrop-blur-xl backdrop-saturate-150 sm:px-6">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              className="lg:hidden"
              aria-label="Open navigation menu"
              icon={<Menu className="h-5 w-5" aria-hidden="true" />}
              onClick={() => {
                setMobileNavOpen(true);
              }}
            />
            <Button
              variant="ghost"
              className="hidden lg:inline-flex"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              icon={
                collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                )
              }
              onClick={toggleSidebar}
            />
            <Link
              to={DEFAULT_AUTHENTICATED_ROUTE}
              className="text-sm font-medium text-[var(--color-text-secondary)] no-underline hover:text-[var(--color-text-primary)] lg:hidden"
            >
              {appConfig.name}
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <RealtimeStatusIndicator />
            <ThemeToggle />

            <Dropdown
              menu={{ items: profileMenuItems }}
              trigger={['click']}
              placement="bottomRight"
            >
              <button
                type="button"
                aria-label="Open user account menu"
                className="flex cursor-pointer items-center gap-2.5 rounded-full border border-transparent py-1 pr-2.5 pl-1 text-left transition-colors hover:border-[var(--color-border)] hover:bg-[var(--color-bg-surface)] hover:shadow-[var(--shadow-xs)]"
              >
                <Avatar
                  size={32}
                  icon={!user ? <UserIcon className="h-4 w-4" /> : undefined}
                  className="bg-gradient-to-br from-[#7474ec] to-[#4f46c8] text-xs font-semibold text-white shadow-[var(--shadow-brand)]"
                >
                  {initials}
                </Avatar>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-semibold leading-tight text-[var(--color-text-primary)]">
                    {user?.full_name ?? 'Guest User'}
                  </p>
                  <p className="max-w-[12rem] truncate text-[11px] leading-tight text-[var(--color-text-muted)]">
                    {user?.email ?? ''}
                  </p>
                </div>
                <ChevronDown
                  className="h-3.5 w-3.5 text-[var(--color-text-muted)]"
                  aria-hidden="true"
                />
              </button>
            </Dropdown>
          </div>
        </header>

        <main id="main-content" className="flex-1">
          <Outlet />
        </main>

        <footer className="px-6 py-4 text-center text-xs text-[var(--color-text-muted)]">
          &copy; {CURRENT_YEAR} {appConfig.name}
        </footer>
      </div>
    </div>
  );
}
