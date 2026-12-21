import { MotionConfig } from 'motion/react';
import { type ReactNode, useEffect } from 'react';
import { Toaster } from 'sonner';

import { QueryProvider } from '@/app/providers/QueryProvider';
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
    const unregister = registerSessionExpiredHandler(() => {
      const wasAuthenticated = useAuthStore.getState().status === 'authenticated';
      clearSession();
      queryClient.clear();
      if (wasAuthenticated) {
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

  return <Toaster richColors position="top-right" theme={resolved} closeButton />;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <QueryProvider>
            <AuthSessionInitializer>{children}</AuthSessionInitializer>
            <ThemedToaster />
          </QueryProvider>
        </ThemeProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
