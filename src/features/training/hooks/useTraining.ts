import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { trainingApi, type UnansweredListParams } from '@/features/training/api/training.api';
import type {
  AnswerQuestionRequest,
  ChatRules,
  TrainedAnswerInput,
} from '@/features/training/types/training.types';
import { websiteKeys } from '@/features/websites/hooks/websiteCache';
import { notify } from '@/services/notification.service';
import type { PaginationParams } from '@/types';

export const trainingKeys = {
  all: (websiteId: string) => [...websiteKeys.detail(websiteId), 'training'] as const,
  unansweredLists: (websiteId: string) => [...trainingKeys.all(websiteId), 'unanswered'] as const,
  unanswered: (websiteId: string, params: UnansweredListParams) =>
    [...trainingKeys.unansweredLists(websiteId), params] as const,
  trainedLists: (websiteId: string) => [...trainingKeys.all(websiteId), 'trained'] as const,
  trained: (websiteId: string, params: PaginationParams) =>
    [...trainingKeys.trainedLists(websiteId), params] as const,
  rules: (websiteId: string) => [...websiteKeys.detail(websiteId), 'chat-rules'] as const,
};

export function useUnansweredQuestionsQuery(websiteId: string, params: UnansweredListParams) {
  return useQuery({
    queryKey: trainingKeys.unanswered(websiteId, params),
    queryFn: () => trainingApi.unanswered(websiteId, params),
    placeholderData: keepPreviousData,
    enabled: websiteId !== '',
  });
}

export function useTrainedAnswersQuery(websiteId: string, params: PaginationParams) {
  return useQuery({
    queryKey: trainingKeys.trained(websiteId, params),
    queryFn: () => trainingApi.trained(websiteId, params),
    placeholderData: keepPreviousData,
  });
}

/** Answering, editing and deleting move questions between lists, so both lists refetch. */
function useInvalidateTraining(websiteId: string) {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: trainingKeys.all(websiteId) });
}

/** The form that submits these shows the error itself. */
const INLINE_ERROR = { suppressErrorToast: true } as const;

export function useAnswerQuestionMutation(websiteId: string) {
  const invalidate = useInvalidateTraining(websiteId);
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AnswerQuestionRequest }) =>
      trainingApi.answer(websiteId, id, payload),
    meta: INLINE_ERROR,
    onSuccess: () => {
      void invalidate();
      notify.success('Answer saved', 'Your chatbot uses it from the next message.');
    },
  });
}

export function useIgnoreQuestionMutation(websiteId: string) {
  const invalidate = useInvalidateTraining(websiteId);
  return useMutation({
    mutationFn: ({ id, ignored }: { id: string; ignored: boolean }) =>
      trainingApi.setIgnored(websiteId, id, ignored),
    onSuccess: (_question, { ignored }) => {
      void invalidate();
      notify.success(ignored ? 'Question ignored' : 'Question reopened');
    },
  });
}

/** Creates an answer, or updates the one with `id`. */
export function useSaveTrainedAnswerMutation(websiteId: string) {
  const invalidate = useInvalidateTraining(websiteId);
  return useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: TrainedAnswerInput }) =>
      id
        ? trainingApi.updateTrained(websiteId, id, payload)
        : trainingApi.createTrained(websiteId, payload),
    meta: INLINE_ERROR,
    onSuccess: () => {
      void invalidate();
      notify.success('Answer saved', 'Your chatbot uses it from the next message.');
    },
  });
}

export function useDeleteTrainedAnswerMutation(websiteId: string) {
  const invalidate = useInvalidateTraining(websiteId);
  return useMutation({
    mutationFn: (id: string) => trainingApi.removeTrained(websiteId, id),
    onSuccess: () => {
      void invalidate();
      notify.success('Answer deleted');
    },
  });
}

export function useChatRulesQuery(websiteId: string) {
  return useQuery({
    queryKey: trainingKeys.rules(websiteId),
    queryFn: () => trainingApi.rules(websiteId),
    meta: INLINE_ERROR,
  });
}

export function useUpdateChatRulesMutation(websiteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ChatRules) => trainingApi.updateRules(websiteId, payload),
    meta: INLINE_ERROR,
    onSuccess: (saved) => {
      queryClient.setQueryData(trainingKeys.rules(websiteId), saved);
      notify.success('Rules saved', 'They apply from the next message.');
    },
  });
}
