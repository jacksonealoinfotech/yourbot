import { type ReactNode, useEffect } from 'react';
import { Toaster } from 'sonner';

import { QueryProvider } from '@/app/providers/QueryProvider';
import { RealtimeProvider } from '@/app/providers/RealtimeProvider';
import { ThemeProvider } from '@/app/providers/ThemeProvider';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { registerSessionExpiredHandler } from '@/lib/axios';
import { queryClient } from '@/lib/query-client';
import { notify } from '@/services/notification.service';
import { useAuthStore } from '@/stores/auth.store';
import { resolveThemeMode, useThemeMode } from '@/stores/theme.store';

export interface AppProvidersProps {
  children: ReactNode;
}

/**
 * Tokens live in memory only, so a fresh page load never has a session to restore: the user starts
 * signed out. Also wires session expiry (a rejected refresh token) to a clean sign-out.
 */
function AuthSessionInitializer({ children }: { children: ReactNode }) {
  const clearSession = useAuthStore((state) => state.clearSession);

  useEffect(() => {
    const unregister = registerSessionExpiredHandler((reason) => {
      const wasAuthenticated = useAuthStore.getState().status === 'authenticated';
      clearSession();
      queryClient.clear();
      if (!wasAuthenticated) {
        return;
      }
      if (reason === 'account_disabled') {
        notify.error(
          'Your account has been disabled',
          'You have been signed out. Contact support if you think this is a mistake.',
        );
      } else {
        notify.error('Your session has expired. Please sign in again.');
      }
    });

    if (useAuthStore.getState().status === 'idle') {
      clearSession();
    }

    return unregister;
  }, [clearSession]);

  return <>{children}</>;
}

function ThemedToaster() {
  const mode = useThemeMode();
  const resolved = resolveThemeMode(mode);

  return (
    <Toaster
      position="bottom-right"
      theme={resolved}
      closeButton
      toastOptions={{
        style: {
          background: 'var(--color-bg-elevated)',
          borderColor: 'var(--color-border)',
          color: 'var(--color-text-primary)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-lg)',
          fontFamily: 'var(--font-sans)',
        },
        classNames: {
          description: '!text-[var(--color-text-secondary)]',
          success: '[&_[data-icon]]:text-[var(--color-success)]',
          error: '[&_[data-icon]]:text-[var(--color-error)]',
          warning: '[&_[data-icon]]:text-[var(--color-warning)]',
          info: '[&_[data-icon]]:text-[var(--color-primary)]',
        },
      }}
    />
  );
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <QueryProvider>
          <AuthSessionInitializer>
            <RealtimeProvider>{children}</RealtimeProvider>
          </AuthSessionInitializer>
          <ThemedToaster />
        </QueryProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
