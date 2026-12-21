import { useCallback, useEffect, useRef, useState } from 'react';

const COPIED_RESET_MS = 2000;

export type CopyState = 'idle' | 'copied' | 'failed';

/**
 * Copies text with the async Clipboard API. Nothing is logged or kept beyond the call:
 * the copied value may be a secret.
 */
export function useCopyToClipboard() {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  const copy = useCallback(async (text: string): Promise<boolean> => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
    }
    let ok: boolean;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = false;
    }
    setState(ok ? 'copied' : 'failed');
    timer.current = setTimeout(() => {
      setState('idle');
      timer.current = null;
    }, COPIED_RESET_MS);
    return ok;
  }, []);

  return { copy, state };
}
