/**
 * Shared Content Service DTOs (mirroring /BE/src/modules/content) and the
 * Frontend domain models they are mapped to.
 */

// ===== Enumerations =====

/** Content type as stored and returned by the backend. */
export type ContentTypeDto = "QUIZ" | "FLASHCARD" | "DOCUMENT" | "VIDEO";

/** Content type as used across Frontend routes and components. */
export type ContentKind = "quiz" | "flashcard" | "document" | "video";

/** Bloom's Taxonomy difficulty stored on each question. */
export type QuestionDifficultyDto = "EASY" | "NORMAL" | "HARD";

// ===== Quiz =====

/** Answer option; `isAnswer` is omitted when a non-owner student views the quiz. */
export interface OptionDto {
  id: string;
  questionId: string;
  content: string;
  isAnswer?: boolean;
  orderIndex: number;
}

/** Quiz question; `explanation`/`evidenceQuote` are omitted for non-owners. */
export interface QuestionDto {
  id: string;
  quizId: string;
  content: string;
  questionType: string;
  difficulty: QuestionDifficultyDto;
  explanation?: string | null;
  evidenceQuote?: string | null;
  defaultPoints: number;
  orderIndex: number;
  options: OptionDto[];
}

/** Full quiz returned by GET/POST/PUT /content/quiz. */
export interface QuizDto {
  /** True when the caller may edit/delete this item (creator, course Owner/Co-Instructor or admin). */
  canEdit?: boolean;
  id: string;
  courseId: string | null;
  creatorId: string;
  title: string;
  description: string | null;
  subject: string | null;
  timeLimitMinutes: number;
  passingScore: number;
  isPublic: boolean;
  createdAt: string;
  questions: QuestionDto[];
}

/** Option inside a quiz create/update payload (`id` only for persisted options). */
export interface OptionPayloadDto {
  id?: string;
  content: string;
  isAnswer: boolean;
}

/** Question inside a quiz create/update payload (`id` only for persisted questions). */
export interface QuestionPayloadDto {
  id?: string;
  content: string;
  difficulty?: QuestionDifficultyDto;
  explanation?: string;
  evidenceQuote?: string;
  defaultPoints?: number;
  options: OptionPayloadDto[];
}

/** Quiz-level metadata shared by create and update payloads. */
export interface QuizMetaPayload {
  title: string;
  description?: string;
  courseId?: string;
  /** Visible in the public Library (create defaults to false; omitted on update keeps the value). */
  isPublic?: boolean;
  subject?: string;
  timeLimitMinutes?: number;
  passingScore?: number;
}

/** Body of POST /content/quiz and PUT /content/quiz/:id. */
export interface QuizPayloadDto extends QuizMetaPayload {
  questions: QuestionPayloadDto[];
}

// ===== Flashcards =====

/** A persisted flashcard (Prisma column names). */
export interface FlashcardCardDto {
  id: string;
  deckId: string;
  frontContent: string;
  backContent: string;
  orderIndex: number;
}

/** Flashcard deck returned by GET/POST/PUT /content/flashcard. */
export interface FlashcardDto {
  /** True when the caller may edit/delete this item (creator, course Owner/Co-Instructor or admin). */
  canEdit?: boolean;
  id: string;
  courseId: string | null;
  creatorId: string;
  title: string;
  description: string | null;
  topicTag: string | null;
  isPublic: boolean;
  createdAt: string;
  cards: FlashcardCardDto[];
}

/** Body of POST /content/flashcard and PUT /content/flashcard/:id. */
export interface FlashcardPayloadDto {
  title: string;
  description?: string;
  courseId?: string;
  /** Visible in the public Library (create defaults to false; omitted on update keeps the value). */
  isPublic?: boolean;
  topicTag?: string;
  cards: { frontText: string; backText: string }[];
}

/** Frontend flashcard model used by the editor and the study view. */
export interface FlashcardCard {
  front: string;
  back: string;
}

// ===== Learning materials (Document / Video) =====

/** Document or Video returned by GET/PUT /content/material/:id. */
export interface MaterialDto {
  /** True when the caller may edit/delete this item (creator, course Owner/Co-Instructor or admin). */
  canEdit?: boolean;
  type: "DOCUMENT" | "VIDEO";
  id: string;
  courseId: string | null;
  creatorId: string;
  title: string;
  description: string | null;
  /** Document file location or YouTube link (videos). */
  fileUrl: string;
  isPublic: boolean;
  createdAt: string;
  /** Document only. */
  fileType?: string;
  extractedText?: string | null;
  /** Video only. */
  durationSeconds?: number;
  thumbnailUrl?: string | null;
}

/** Body of POST /content/document. */
export interface DocumentPayloadDto {
  title: string;
  description?: string;
  content?: string;
  fileUrl?: string;
  courseId?: string;
  /** Visible in the public Library (defaults to false). */
  isPublic?: boolean;
  collectionId?: string;
}

/** Body of POST /content/video. */
export interface VideoPayloadDto {
  title: string;
  description?: string;
  youtubeUrl: string;
  duration?: number;
  courseId?: string;
  /** Visible in the public Library (defaults to false). */
  isPublic?: boolean;
}

/** Body of PUT /content/material/:id (all fields optional). */
export interface MaterialUpdatePayloadDto {
  title?: string;
  description?: string;
  courseId?: string | null;
  content?: string;
  fileUrl?: string;
  youtubeUrl?: string;
  duration?: number;
  isPublic?: boolean;
}

// ===== Catalog (list / search) =====

/** Catalog row returned by GET /content/list and /content/search. */
export interface ContentSummaryDto {
  /** True when the caller may edit/delete this item (creator, course Owner/Co-Instructor or admin). */
  canEdit?: boolean;
  id: string;
  type: ContentTypeDto;
  title: string;
  description: string | null;
  courseId: string | null;
  creatorId: string;
  isPublic: boolean;
  createdAt: string;
  /** Question count (QUIZ) or card count (FLASHCARD); null otherwise. */
  questionCount: number | null;
  courseTitle: string | null;
  creatorName: string | null;
}

/** Standard pagination envelope produced by the backend `paginated()` helper. */
export interface PaginatedResponse<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

/** Paginated catalog response. */
export type PaginatedContentResponse = PaginatedResponse<ContentSummaryDto>;

/** Query parameters of GET /content/list (and /content/search with `q`). */
export interface ContentListParams {
  q?: string;
  type?: ContentTypeDto;
  courseId?: string;
  collectionId?: string;
  difficulty?: QuestionDifficultyDto;
  page?: number;
  limit?: number;
}

// ===== Attempts (kept in a sibling file for size; re-exported here) =====
export * from "./attempt";
