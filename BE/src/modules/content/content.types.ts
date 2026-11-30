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
  /** Existing option ID; when present on update the option is edited in place. */
  id?: string;
  content: string;
  isAnswer: boolean;
}

/** A single question inside a quiz create/update payload. */
export interface QuestionPayload {
  /** Existing question ID; when present on update the question is edited in place. */
  id?: string;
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
  /** Visible in the public Library; defaults to false on create, unchanged on update when omitted. */
  isPublic?: boolean;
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
  /** Visible in the public Library; defaults to false on create, unchanged on update when omitted. */
  isPublic?: boolean;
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
  /** Visible in the public Library; defaults to false. */
  isPublic?: boolean;
  collectionId?: string;
}

/** Payload for POST /content/video. */
export interface VideoPayload {
  title: string;
  description?: string;
  youtubeUrl: string;
  duration?: number;
  courseId?: string;
  /** Visible in the public Library; defaults to false. */
  isPublic?: boolean;
}

/** Payload for PUT /content/material/:id (all fields optional; unknown fields are ignored). */
export interface MaterialUpdatePayload {
  title?: string;
  description?: string;
  courseId?: string | null;
  /** Document only: inline text content. */
  content?: string;
  /** Document only: file location. */
  fileUrl?: string;
  /** Video only: YouTube link. */
  youtubeUrl?: string;
  /** Video only: duration in seconds. */
  duration?: number;
  isPublic?: boolean;
}

/** Lightweight catalog row returned by GET /content/list and /content/search. */
export interface ContentSummary {
  id: string;
  type: ContentType;
  title: string;
  description: string | null;
  courseId: string | null;
  creatorId: string;
  isPublic: boolean;
  createdAt: Date;
  /** Number of questions (QUIZ) or cards (FLASHCARD); null for documents and videos. */
  questionCount: number | null;
  /** Title of the linked course, or null when the item is not part of a course. */
  courseTitle: string | null;
  /** Display name of the creator. */
  creatorName: string | null;
  /** True when the viewer may edit/delete the item (creator, course Owner/Co-Instructor or admin). */
  canEdit?: boolean;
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
