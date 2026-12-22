import { WEBSITE_TABS, type WebsiteTab } from '@/constants/route.constants';
import type {
  ChatbotHealthStatus,
  HealthCheckStatus,
} from '@/features/chatbot-health/types/chatbot-health.types';

export interface HealthStatusMeta {
  label: string;
  color: string;
}

export function healthStatusMeta(status: ChatbotHealthStatus): HealthStatusMeta {
  switch (status) {
    case 'ok':
      return { label: 'Working', color: 'success' };
    case 'degraded':
      return { label: 'Needs attention', color: 'warning' };
    case 'down':
      return { label: 'Not working', color: 'error' };
    default:
      return { label: status, color: 'default' };
  }
}

export type CheckTone = 'ok' | 'warning' | 'error' | 'unknown';

export function checkTone(status: HealthCheckStatus): CheckTone {
  switch (status) {
    case 'ok':
      return 'ok';
    case 'warning':
      return 'warning';
    case 'error':
      return 'error';
    default:
      return 'unknown';
  }
}

/** Where the owner fixes what a check reports, by check name. */
const CHECK_SCREENS: Record<string, { tab: WebsiteTab; label: string } | undefined> = {
  'API keys': { tab: WEBSITE_TABS.API_KEYS, label: 'Open API keys' },
  Databases: { tab: WEBSITE_TABS.DATABASES, label: 'Open data sources' },
  'Website knowledge': { tab: WEBSITE_TABS.INDEXING, label: 'Open indexing' },
  'Last 24 hours': { tab: WEBSITE_TABS.FAILURES, label: 'Open failures' },
};

export function checkScreen(name: string): { tab: WebsiteTab; label: string } | undefined {
  return CHECK_SCREENS[name];
}
