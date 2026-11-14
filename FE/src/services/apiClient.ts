/**
 * Centralized HTTP API Client for Hikaru LMS Frontend.
 * Handles Bearer JWT token injection, error normalization, and domain API calls.
 */

const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env;
const API_BASE_URL =
  metaEnv?.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

const ACCESS_TOKEN_KEY = 'hikaru_access_token';
const REFRESH_TOKEN_KEY = 'hikaru_refresh_token';
const USER_PROFILE_KEY = 'hikaru_user';

export interface HikaruUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: 'STUDENT' | 'TEACHER' | 'ORG_ADMIN' | 'SYS_ADMIN' | string;
  isSystemAdmin?: boolean;
  avatarUrl?: string;
}

export const tokenStorage = {
  getAccessToken: (): string | null => localStorage.getItem(ACCESS_TOKEN_KEY),
  getRefreshToken: (): string | null => localStorage.getItem(REFRESH_TOKEN_KEY),
  getStoredUser: (): HikaruUser | null => {
    const raw = localStorage.getItem(USER_PROFILE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  setSession: (accessToken: string, refreshToken: string, user: HikaruUser) => {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(user));
  },
  clearSession: () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_PROFILE_KEY);
  },
};

/**
 * Error thrown by apiRequest, carrying the HTTP status so callers can
 * distinguish cases such as 408 (AI timeout) from generic failures.
 */
export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Generic HTTP request wrapper with automatic Bearer token header injection.
 * Supports cancellation through `options.signal` (AbortController).
 * @throws ApiError on non-2xx responses or `success: false` payloads.
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = tokenStorage.getAccessToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok || (payload && payload.success === false)) {
    const errorMessage =
      payload?.message || `HTTP Error ${response.status}: ${response.statusText}`;
    throw new ApiError(errorMessage, response.status);
  }

  return payload.data as T;
}

/** Bloom's Taxonomy levels accepted by the AI quiz generator. */
export type BloomLevel = 'EASY' | 'NORMAL' | 'HARD';

/** Resilience tier that produced a generated question. */
export type GenerationSource = 'LLM_PRIMARY' | 'LLM_RETRY' | 'FALLBACK_CACHE';

/** Request body (inside the `payload` wrapper) for POST /ai/quiz-gen. */
export interface QuizGenRequest {
  sourceText: string;
  numberOfQuestions: number;
  difficulty: BloomLevel;
  courseId?: string;
}

/** A single AI-generated multiple-choice question. */
export interface GeneratedQuestion {
  content: string;
  difficulty: BloomLevel;
  options: { content: string; isAnswer: boolean }[];
  explanation: string;
  evidence_quote: string;
  source: GenerationSource;
}

/** Aggregated response of POST /ai/quiz-gen. */
export interface QuizGenerationResult {
  questions: GeneratedQuestion[];
  requestedCount: number;
  generatedCount: number;
  usedFallback: boolean;
  latencyMs: number;
}

/** Kind of a recommended course material. */
export type MaterialKind = 'DOCUMENT' | 'FLASHCARD_DECK';

/** A verified course material recommended by the AI advisor. */
export interface RecommendedMaterial {
  id: string;
  kind: MaterialKind;
  title: string;
}

/** A diagnosed knowledge gap with its recommended review materials. */
export interface KnowledgeGap {
  concept: string;
  description: string;
  relatedMaterials: RecommendedMaterial[];
}

/** Response of POST /ai/analyze-attempt. */
export interface AttemptAnalysisResult {
  knowledge_gaps: KnowledgeGap[];
  practiceQuestions: GeneratedQuestion[];
  source: GenerationSource;
  fromCache: boolean;
}

/** One submitted answer for POST /content/:id/attempt. */
export interface AttemptAnswer {
  questionId: string;
  selectedOptionId: string | null;
}

/** Persisted attempt returned by POST /content/:id/attempt. */
export interface SubmittedAttempt {
  id: string;
  quizId: string;
  score: number;
  results: { questionId: string; selectedOptionId: string | null; isCorrect: boolean }[];
}

/**
 * Content (assessment) API endpoints.
 */
export const contentApi = {
  /**
   * Submits quiz answers so the backend grades and persists an Attempt.
   * @param quizId - Quiz ID in the database.
   * @param answers - One `{ questionId, selectedOptionId }` pair per question.
   * @returns The persisted attempt (its `id` is required for AI analysis).
   */
  submitAttempt: async (quizId: string, answers: AttemptAnswer[]) => {
    return apiRequest<SubmittedAttempt>(`/content/${encodeURIComponent(quizId)}/attempt`, {
      method: 'POST',
      body: JSON.stringify(answers),
    });
  },
};

/**
 * AI Service API endpoints.
 */
export const aiApi = {
  /**
   * Requests (or re-reads from cache) the AI diagnosis of a persisted attempt.
   * @param attemptId - Attempt ID returned by contentApi.submitAttempt.
   * @param signal - Optional AbortSignal used for cancel / client-side timeout.
   * @returns Knowledge gaps with enriched materials and 3 practice questions.
   */
  analyzeAttempt: async (attemptId: string, signal?: AbortSignal) => {
    return apiRequest<AttemptAnalysisResult>('/ai/analyze-attempt', {
      method: 'POST',
      body: JSON.stringify({ attemptId }),
      signal,
    });
  },

  /**
   * Generates draft quiz questions from source text.
   * The backend controller expects the body wrapped as `{ payload: {...} }`.
   * @param request - Source text, question count and Bloom difficulty.
   * @param signal - Optional AbortSignal used for cancel / client-side timeout.
   */
  generateQuiz: async (request: QuizGenRequest, signal?: AbortSignal) => {
    return apiRequest<QuizGenerationResult>('/ai/quiz-gen', {
      method: 'POST',
      body: JSON.stringify({ payload: request }),
      signal,
    });
  },
};

/**
 * Identity & Authentication API endpoints.
 */
export const identityApi = {
  login: async (identifier: string, password: string) => {
    const data = await apiRequest<{
      user: HikaruUser;
      accessToken: string;
      refreshToken: string;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    tokenStorage.setSession(data.accessToken, data.refreshToken, data.user);
    return data;
  },

  register: async (payload: {
    email: string;
    username: string;
    password: string;
    fullName: string;
  }) => {
    const data = await apiRequest<{
      user: HikaruUser;
      accessToken: string;
      refreshToken: string;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    tokenStorage.setSession(data.accessToken, data.refreshToken, data.user);
    return data;
  },

  getMe: async () => {
    return apiRequest<HikaruUser>('/user/me', { method: 'GET' });
  },

  logout: () => {
    tokenStorage.clearSession();
  },
};

/**
 * Organization & Course API endpoints.
 */
export const organizationApi = {
  getMyOrganizationsAndCourses: async () => {
    return apiRequest<{
      organizations: Array<{
        id: string;
        name: string;
        slug: string;
        description?: string;
        isVerified?: boolean;
        _count?: { courses: number; members: number };
      }>;
      courses: Array<{
        id: string;
        title: string;
        description?: string;
        category?: string;
        inviteCode?: string;
        organizationId: string;
        organization?: { id: string; name: string };
        _count?: { members: number };
      }>;
    }>('/org/my', { method: 'GET' });
  },

  getCoursesByOrg: async (orgId: string) => {
    return apiRequest<any[]>(`/org/${orgId}/courses`, { method: 'GET' });
  },

  joinCourseByCode: async (inviteCode: string) => {
    return apiRequest<any>('/org/course/join-by-code', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  },
};