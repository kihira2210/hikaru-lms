/**
 * Shared DTOs for the Content Service (aligned with content-service-specs.md).
 * Payload field names follow the REST contract; Modules map them to Prisma columns.
 */

/** Content types handled by the catalog (matches CollectionItem.resourceType). */
export type ContentType = 'QUIZ' | 'FLASHCARD' | 'DOCUMENT' | 'VIDEO';

/** Bloom's Taxonomy difficulty levels stored in Question.difficulty. */
export type QuestionDifficulty = 'EASY' | 'NORMAL' | 'HARD';

/** A single answer option inside a quiz question payload. */
export interface OptionPayload {
  content: string;
  isAnswer: boolean;
}

/** A single question inside a quiz create/update payload. */
export interface QuestionPayload {
  content: string;
  difficulty?: QuestionDifficulty;
  explanation?: string;
  evidenceQuote?: string;
  defaultPoints?: number;
  options: OptionPayload[];
}

/** Payload for POST /content/quiz and PUT /content/quiz/:id. */
export interface QuizPayload {
  title: string;
  description?: string;
  courseId?: string;
  subject?: string;
  timeLimitMinutes?: number;
  passingScore?: number;
  questions: QuestionPayload[];
}

/** One submitted answer for POST /content/:id/attempt. */
export interface AttemptAnswer {
  questionId: string;
  selectedOptionId: string | null;
}

/** Payload for POST /content/flashcard and PUT /content/flashcard/:id. */
export interface FlashcardDeckPayload {
  title: string;
  description?: string;
  courseId?: string;
  topicTag?: string;
  cards: { frontText: string; backText: string }[];
}

/** Payload for POST /content/document. */
export interface DocumentPayload {
  title: string;
  description?: string;
  content?: string;
  fileUrl?: string;
  courseId?: string;
  collectionId?: string;
}

/** Payload for POST /content/video. */
export interface VideoPayload {
  title: string;
  description?: string;
  youtubeUrl: string;
  duration?: number;
  courseId?: string;
}

/** Query filter for GET /content/list and GET /content/search. */
export interface ContentFilter {
  q?: string;
  type?: ContentType;
  courseId?: string;
  collectionId?: string;
  difficulty?: QuestionDifficulty;
  page: number;
  limit: number;
}
