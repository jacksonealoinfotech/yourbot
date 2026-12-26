/** Owner training models. Names match `docs/backend/openapi.json`. */
import type { ConversationChannel } from '@/features/chat/types/chat.types';
import type { ContactType } from '@/features/websites/types/website.types';

/** `UnansweredStatus` */
export type UnansweredStatus = 'open' | 'answered' | 'ignored';

/** `TrainedAnswerMode`: send the text word for word, or let it guide the AI. */
export type TrainedAnswerMode = 'exact' | 'guide';

/** `UnansweredQuestionResponse` */
export interface UnansweredQuestion {
  id: string;
  website_id: string;
  question: string;
  /** The visitor's message before this one, for follow-up questions. */
  previous_question: string | null;
  bot_reply: string;
  status: UnansweredStatus;
  times_asked: number;
  last_asked_at: string;
  channel: ConversationChannel;
  conversation_id: string | null;
  trained_answer_id: string | null;
  created_at: string;
  updated_at: string;
}

/** `AnswerQuestionRequest` */
export interface AnswerQuestionRequest {
  answer: string;
  mode: TrainedAnswerMode;
  similar_questions: string[];
}

/** `TrainedAnswerResponse` */
export interface TrainedAnswer {
  id: string;
  website_id: string;
  questions: string[];
  mode: TrainedAnswerMode;
  answer: string;
  created_at: string;
  updated_at: string;
}

/** `TrainedAnswerCreate`; an update sends the same fields. */
export interface TrainedAnswerInput {
  questions: string[];
  answer: string;
  mode: TrainedAnswerMode;
}

/** `ChatRules`: saving replaces both lists. */
export interface ChatRules {
  rules: string[];
  hidden_contacts: ContactType[];
}
