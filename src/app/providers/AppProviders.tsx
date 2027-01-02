import { type ReactNode, useEffect } from 'react';
import { toast, Toaster } from 'sonner';

import { QueryProvider } from '@/app/providers/QueryProvider';
import { RealtimeProvider } from '@/app/providers/RealtimeProvider';
import { ThemeProvider } from '@/app/providers/ThemeProvider';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { authApi } from '@/features/auth/api/auth.api';
import { reportLogoutFailure } from '@/features/auth/hooks/useAuth';
import { endSession, registerSessionExpiredHandler, retryRefresh } from '@/lib/axios';
import { queryClient } from '@/lib/query-client';
import { logoutKey, logoutPending } from '@/lib/session';
import { notify } from '@/services/notification.service';
import { tokenService } from '@/services/token.service';
import { useAuthStore } from '@/stores/auth.store';
import { resolveThemeMode, useThemeMode } from '@/stores/theme.store';
import { normalizeApiError } from '@/utils/error.utils';

export interface AppProvidersProps {
  children: ReactNode;
}

function offerRetry(error: unknown, retry: () => void) {
  const issue = normalizeApiError(error);
  toast.error(
    issue.status === 403
      ? 'Session blocked. Check the frontend origin and CSRF configuration.'
      : 'Unable to restore your session',
    {
      id: 'session-retry',
      description: issue.message,
      duration: Infinity,
      closeButton: false,
      dismissible: false,
      action: {
        label: 'Retry',
        onClick: (event) => {
          event.preventDefault();
          retry();
        },
      },
    },
  );
}

let restoration: Promise<void> | undefined;
function restore() {
  restoration ??= hydrateSession().finally(() => {
    restoration = undefined;
  });
  return restoration;
}

async function hydrateSession() {
  const store = useAuthStore.getState();
  store.setInitializing();
  const generation = tokenService.generation;
  try {
    if (logoutPending()) {
      await authApi.logout().catch(reportLogoutFailure);
      return;
    }
    await retryRefresh();
    const user = await authApi.getCurrentUser();
    if (generation === tokenService.generation && !logoutPending()) {
      toast.dismiss('session-retry');
      store.restoreUser(user);
    }
  } catch (error) {
    if (generation === tokenService.generation)
      offerRetry(error, () => {
        void restore();
      });
  }
}

function AuthSessionInitializer({ children }: { children: ReactNode }) {
  const clearSession = useAuthStore((state) => state.clearSession);

  useEffect(() => {
    const unregister = registerSessionExpiredHandler((reason) => {
      const wasAuthenticated = useAuthStore.getState().status === 'authenticated';
      clearSession();
      queryClient.clear();
      toast.dismiss('session-retry');
      if (!wasAuthenticated || reason === 'logout') {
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

    const onStorage = (event: StorageEvent) => {
      if (event.key === logoutKey && event.newValue) endSession('logout');
    };
    const onFailure = (event: Event) => {
      if (useAuthStore.getState().status !== 'authenticated') return;
      offerRetry((event as CustomEvent<unknown>).detail, () => {
        void retryRefresh()
          .then(() => {
            toast.dismiss('session-retry');
            return queryClient.invalidateQueries();
          })
          .catch(() => undefined);
      });
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('session-refresh-failed', onFailure);
    // Synchronous idle -> initializing transition also guards StrictMode's second effect.
    if (useAuthStore.getState().status === 'idle') void restore();
    return () => {
      unregister();
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('session-refresh-failed', onFailure);
    };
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
