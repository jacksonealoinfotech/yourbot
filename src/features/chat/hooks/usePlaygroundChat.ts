import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import { API_ERROR_CODES, HTTP_STATUS } from '@/constants/api.constants';
import { streamChat } from '@/features/chat/api/chat-stream';
import { conversationKeys } from '@/features/chat/hooks/useConversations';
import type { ChatResponse } from '@/features/chat/types/chat.types';
import { getErrorRequestIdLabel, normalizeApiError } from '@/utils/error.utils';

export type PlaygroundTurnStatus = 'streaming' | 'done' | 'error' | 'stopped';

export interface PlaygroundTurn {
  id: string;
  question: string;
  /** Streamed text; replaced by `final.answer` once the answer completes. */
  answer: string;
  status: PlaygroundTurnStatus;
  response?: ChatResponse;
  error?: { message: string; detail?: string };
}

function describeRequestError(error: unknown): { message: string; detail?: string } {
  const apiError = normalizeApiError(error);
  let message = apiError.message;
  if (
    apiError.code === API_ERROR_CODES.RATE_LIMIT_EXCEEDED &&
    apiError.retryAfterSeconds !== undefined
  ) {
    message = `${message} Try again in ${apiError.retryAfterSeconds} seconds.`;
  }
  return { message, detail: getErrorRequestIdLabel(error) ?? undefined };
}

/**
 * State of one playground conversation: sends questions over the streaming endpoint, appends
 * deltas live, then swaps in the server's final answer (which may be redacted).
 */
export function usePlaygroundChat(websiteId: string) {
  const queryClient = useQueryClient();
  const [turns, setTurns] = useState<PlaygroundTurn[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const isStreaming = turns.some((turn) => turn.status === 'streaming');

  const updateTurn = useCallback((id: string, change: (turn: PlaygroundTurn) => PlaygroundTurn) => {
    setTurns((current) => current.map((turn) => (turn.id === id ? change(turn) : turn)));
  }, []);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
    },
    [],
  );

  const send = useCallback(
    async (rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || controllerRef.current) {
        return;
      }
      const id = crypto.randomUUID();
      const controller = new AbortController();
      controllerRef.current = controller;
      setTurns((current) => [...current, { id, question, answer: '', status: 'streaming' }]);

      try {
        const outcome = await streamChat(
          websiteId,
          { message: question, conversation_id: conversationId },
          {
            onMeta: (meta) => {
              if (!controller.signal.aborted) {
                setConversationId(meta.conversation_id);
              }
            },
            onDelta: (text) => {
              if (controller.signal.aborted) {
                return;
              }
              updateTurn(id, (turn) => ({ ...turn, answer: turn.answer + text }));
            },
          },
          controller.signal,
        );
        if (outcome.status === 'final' && !controller.signal.aborted) {
          setConversationId(outcome.response.conversation_id);
          updateTurn(id, (turn) => ({
            ...turn,
            answer: outcome.response.answer,
            response: outcome.response,
            status: 'done',
          }));
        } else if (outcome.status === 'error') {
          updateTurn(id, (turn) => ({
            ...turn,
            status: 'error',
            error: { message: outcome.error.message },
          }));
        } else {
          updateTurn(id, (turn) => ({ ...turn, status: 'stopped' }));
        }
      } catch (error: unknown) {
        const apiError = normalizeApiError(error);
        // The conversation was deleted (for example from the Conversations tab): start over.
        if (apiError.status === HTTP_STATUS.NOT_FOUND) {
          setConversationId(null);
        }
        updateTurn(id, (turn) => ({
          ...turn,
          status: 'error',
          error: describeRequestError(error),
        }));
      } finally {
        // After "New conversation" a newer question may already own the ref.
        if (controllerRef.current === controller) {
          controllerRef.current = null;
        }
        void queryClient.invalidateQueries({ queryKey: conversationKeys.lists(websiteId) });
      }
    },
    [conversationId, queryClient, updateTurn, websiteId],
  );

  const stop = useCallback(() => {
    controllerRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setTurns([]);
    setConversationId(null);
  }, []);

  return { turns, conversationId, isStreaming, send, stop, reset };
}
