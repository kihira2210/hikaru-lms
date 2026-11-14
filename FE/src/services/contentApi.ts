/**
 * Content Service API client (/api/v1/content): quizzes, flashcard decks,
 * documents, videos, catalog listing/search and quiz attempts.
 */
import { apiRequest, toQueryString } from './httpClient';
import type {
  AttemptAnswer,
  AttemptDetailDto,
  AttemptSummaryDto,
  ContentListParams,
  ContentTypeDto,
  DocumentPayloadDto,
  FlashcardDto,
  FlashcardPayloadDto,
  MaterialDto,
  MaterialUpdatePayloadDto,
  PaginatedContentResponse,
  PaginatedResponse,
  QuizDto,
  QuizPayloadDto,
  SubmittedAttemptDto,
  VideoPayloadDto,
} from '../types/content';

const BASE = '/content';

/** Encodes a resource ID for safe use in a URL path segment. */
const seg = (id: string) => encodeURIComponent(id);

/**
 * Sends a JSON body with the given HTTP method.
 * @param endpoint - Path relative to the API base URL.
 * @param method - HTTP method (POST or PUT).
 * @param body - Serializable request body.
 */
const send = <T>(endpoint: string, method: 'POST' | 'PUT', body: unknown) =>
  apiRequest<T>(endpoint, { method, body: JSON.stringify(body) });

export const contentApi = {
  // ===== Quiz =====

  /** Creates a quiz with nested questions/options. @returns The persisted quiz. */
  createQuiz: (payload: QuizPayloadDto) => send<QuizDto>(`${BASE}/quiz`, 'POST', payload),

  /**
   * Fetches a quiz. Answer keys and explanations are stripped for non-owners.
   * @param id - Quiz ID.
   */
  getQuizById: (id: string) => apiRequest<QuizDto>(`${BASE}/quiz/${seg(id)}`),

  /**
   * Replaces quiz metadata and questions (questions/options carrying a DB `id` are edited in place).
   * @param id - Quiz ID.
   * @param payload - Full quiz payload built by `mapQuestionsToQuizPayload`.
   */
  updateQuiz: (id: string, payload: QuizPayloadDto) => send<QuizDto>(`${BASE}/quiz/${seg(id)}`, 'PUT', payload),

  // ===== Flashcard =====

  /** Creates a flashcard deck. @returns The persisted deck with cards. */
  createFlashcard: (payload: FlashcardPayloadDto) => send<FlashcardDto>(`${BASE}/flashcard`, 'POST', payload),

  /** Fetches a flashcard deck with its cards. @param id - Deck ID. */
  getFlashcardById: (id: string) => apiRequest<FlashcardDto>(`${BASE}/flashcard/${seg(id)}`),

  /**
   * Replaces a deck's metadata and cards.
   * @param id - Deck ID.
   * @param payload - Deck metadata and the full card list.
   */
  updateFlashcard: (id: string, payload: FlashcardPayloadDto) =>
    send<FlashcardDto>(`${BASE}/flashcard/${seg(id)}`, 'PUT', payload),

  // ===== Learning materials =====

  /** Creates a document from pasted text (`content`) or an external `fileUrl`. */
  createDocument: (payload: DocumentPayloadDto) => send<MaterialDto>(`${BASE}/document`, 'POST', payload),

  /** Creates a YouTube-backed video. */
  createVideo: (payload: VideoPayloadDto) => send<MaterialDto>(`${BASE}/video`, 'POST', payload),

  /** Fetches a document or video (discriminated by `type`). @param id - Material ID. */
  getMaterialById: (id: string) => apiRequest<MaterialDto>(`${BASE}/material/${seg(id)}`),

  /**
   * Partially updates a document or video.
   * @param id - Material ID.
   * @param payload - Fields to change (unknown fields are ignored by the backend).
   */
  updateMaterial: (id: string, payload: MaterialUpdatePayloadDto) =>
    send<MaterialDto>(`${BASE}/material/${seg(id)}`, 'PUT', payload),

  // ===== Common =====

  /**
   * Deletes any content item owned by the caller (or any item for a system admin).
   * @param id - Content ID.
   * @returns The deleted ID and its type.
   */
  deleteContent: (id: string) =>
    apiRequest<{ id: string; type: ContentTypeDto }>(`${BASE}/${seg(id)}`, { method: 'DELETE' }),

  /**
   * Lists visible content filtered by type/course/collection with pagination.
   * @param params - Catalog filters (`q` is ignored by this endpoint).
   */
  listContent: (params: ContentListParams = {}) =>
    apiRequest<PaginatedContentResponse>(`${BASE}/list${toQueryString(params)}`),

  /**
   * Searches visible content by keyword. The backend requires a non-empty `q`.
   * @param params - Keyword plus optional filters.
   */
  searchContent: (params: ContentListParams & { q: string }) =>
    apiRequest<PaginatedContentResponse>(`${BASE}/search${toQueryString(params)}`),

  // ===== Attempts =====

  /**
   * Submits quiz answers so the backend grades and persists an Attempt.
   * @param quizId - Quiz ID in the database.
   * @param answers - One `{ questionId, selectedOptionId }` pair per question.
   * @returns The persisted attempt (its `id` is required for AI analysis).
   */
  submitAttempt: (quizId: string, answers: AttemptAnswer[]) =>
    send<SubmittedAttemptDto>(`${BASE}/${seg(quizId)}/attempt`, 'POST', answers),

  /**
   * Returns the current user's attempt history (newest first).
   * @param params - Optional `page` / `limit`.
   */
  getMyAttempts: (params: { page?: number; limit?: number } = {}) =>
    apiRequest<PaginatedResponse<AttemptSummaryDto>>(`${BASE}/attempts/my${toQueryString(params)}`),

  /**
   * Returns a detailed attempt (results, explanations, cached AI diagnosis).
   * @param id - Attempt ID.
   */
  getAttemptById: (id: string) => apiRequest<AttemptDetailDto>(`${BASE}/attempts/${seg(id)}`),
};
