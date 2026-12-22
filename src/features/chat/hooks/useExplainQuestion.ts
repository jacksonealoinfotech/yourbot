import { useMutation } from '@tanstack/react-query';

import { chatTestApi } from '@/features/chat/api/chat-test.api';

/**
 * Explain mode: one question, answered with how the answer was built. It has no conversation
 * and adds nothing to the history. Errors are shown in place of the result.
 */
export function useExplainQuestion(websiteId: string) {
  return useMutation({
    mutationFn: (message: string) => chatTestApi.explain(websiteId, message),
    meta: { suppressErrorToast: true },
  });
}
