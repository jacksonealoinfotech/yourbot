import { type ReactNode, useEffect } from 'react';

import { appConfig } from '@/config/app.config';
import { registerAnalyticsRealtimeHandlers } from '@/features/analytics/realtime/analytics.realtime';
import { registerApiKeyRealtimeHandlers } from '@/features/api-keys/realtime/api-keys.realtime';
import { registerBlockRealtimeHandlers } from '@/features/blocks/realtime/blocks.realtime';
import { registerConversationRealtimeHandlers } from '@/features/chat/realtime/conversations.realtime';
import { registerChatbotHealthRealtimeHandlers } from '@/features/chatbot-health/realtime/chatbot-health.realtime';
import { registerDataSourceRealtimeHandlers } from '@/features/data-sources/realtime/data-sources.realtime';
import { registerFailureRealtimeHandlers } from '@/features/failures/realtime/failures.realtime';
import { registerTrainingRealtimeHandlers } from '@/features/training/realtime/training.realtime';
import { registerWebsiteRealtimeHandlers } from '@/features/websites/realtime/websites.realtime';
import { endSession, getValidAccessToken, refreshAccessToken } from '@/lib/axios';
import { queryClient } from '@/lib/query-client';
import { RealtimeClient, type RealtimeSocket } from '@/services/realtime/realtime.client';
import { realtimeEvents } from '@/services/realtime/realtime.events';
import { tokenService } from '@/services/token.service';
import { useIsAuthenticated } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';

export interface RealtimeProviderProps {
  children: ReactNode;
  /** Tests inject a fake socket. */
  createSocket?: (url: string) => RealtimeSocket;
}

/**
 * One realtime socket per signed-in session. Events update the query cache; after a reconnect
 * the open screen is refetched, because missed events are not replayed.
 */
export function RealtimeProvider({ children, createSocket }: RealtimeProviderProps) {
  const isAuthenticated = useIsAuthenticated();

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined;
    }
    const setStatus = useRealtimeStore.getState().setStatus;

    const client = new RealtimeClient({
      url: appConfig.api.realtimeUrl,
      getToken: getValidAccessToken,
      refreshToken: refreshAccessToken,
      createSocket,
      onEvent: (message) => {
        realtimeEvents.emit(message);
      },
      // Inactive queries are only marked stale; the open screen refetches now.
      onReconnected: () => {
        void queryClient.invalidateQueries();
      },
      onAccountDisabled: () => {
        endSession('account_disabled');
      },
      onStatusChange: setStatus,
    });

    const unregisterHandlers = [
      registerWebsiteRealtimeHandlers(queryClient),
      registerApiKeyRealtimeHandlers(queryClient),
      registerConversationRealtimeHandlers(queryClient),
      registerAnalyticsRealtimeHandlers(queryClient),
      registerTrainingRealtimeHandlers(queryClient),
      registerFailureRealtimeHandlers(queryClient),
      registerBlockRealtimeHandlers(queryClient),
      registerDataSourceRealtimeHandlers(queryClient),
      registerChatbotHealthRealtimeHandlers(queryClient),
      realtimeEvents.on('account.updated', ({ data }) => {
        if (!data.is_active) {
          endSession('account_disabled');
        }
      }),
    ];

    // Every HTTP refresh hands the new token to the open socket; signing out closes it.
    const unsubscribeTokens = tokenService.subscribe((token) => {
      if (token) {
        client.reauthenticate(token);
      } else {
        client.stop();
      }
    });

    const onOnline = () => {
      client.reconnectNow();
    };
    window.addEventListener('online', onOnline);

    client.start();

    return () => {
      window.removeEventListener('online', onOnline);
      unsubscribeTokens();
      for (const unregister of unregisterHandlers) {
        unregister();
      }
      client.stop();
      setStatus('idle');
    };
  }, [isAuthenticated, createSocket]);

  return <>{children}</>;
}
