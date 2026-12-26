import { useMediaQuery } from '@/hooks/useMediaQuery';

/** For motion CSS cannot switch off by itself, such as chart drawing. */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery('(prefers-reduced-motion: reduce)');
}
