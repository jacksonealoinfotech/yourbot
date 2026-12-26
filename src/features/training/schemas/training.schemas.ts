import { z } from 'zod';

/** Limits enforced by the backend schemas. */
export const TRAINING_LIMITS = {
  ANSWER: 2000,
  QUESTION: 1000,
  QUESTIONS: 20,
  RULE: 500,
  RULES: 20,
} as const;

/** One question per line; blank lines and repeats are dropped. */
export function parseQuestions(text: string): string[] {
  return [
    ...new Set(
      text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ];
}

const answerShape = {
  answer: z
    .string()
    .trim()
    .min(1, 'Write an answer')
    .max(TRAINING_LIMITS.ANSWER, `Keep the answer under ${TRAINING_LIMITS.ANSWER} characters`),
  mode: z.enum(['exact', 'guide']),
};

/** `required`: a taught answer needs a question; when answering a visitor, theirs is implied. */
export function trainedAnswerSchema(required: boolean) {
  const max = required ? TRAINING_LIMITS.QUESTIONS : TRAINING_LIMITS.QUESTIONS - 1;
  return z.object({
    ...answerShape,
    questions: z.string().superRefine((text, context) => {
      const questions = parseQuestions(text);
      if (required && questions.length === 0) {
        context.addIssue({ code: 'custom', message: 'Add at least one question' });
      } else if (questions.length > max) {
        context.addIssue({ code: 'custom', message: `Add at most ${String(max)} questions` });
      } else if (questions.some((question) => question.length > TRAINING_LIMITS.QUESTION)) {
        context.addIssue({
          code: 'custom',
          message: `Keep each question under ${String(TRAINING_LIMITS.QUESTION)} characters`,
        });
      }
    }),
  });
}

export type TrainedAnswerFormValues = z.infer<ReturnType<typeof trainedAnswerSchema>>;
