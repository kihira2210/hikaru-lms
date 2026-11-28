import { AttemptAnalysisResult, GeneratedQuestion, KnowledgeGap, RecommendedMaterial } from '../ai.types';
import { QuizRepository } from '../../content/repositories/QuizRepository';
import { QuizSnapshot } from '../../content/quiz.snapshot';

/** Number of practice questions returned for every analysis. */
export const PRACTICE_QUESTION_COUNT = 3;

type QuizRecord = NonNullable<Awaited<ReturnType<QuizRepository['findQuizById']>>>;

/** Option shape used by the advisor, independent of whether it came from a snapshot or the live quiz. */
export interface AnalysisOption {
  id: string;
  content: string;
  isAnswer: boolean;
}

/** Question shape used by the advisor. */
export interface AnalysisQuestion {
  id: string;
  content: string;
  explanation: string | null;
  evidenceQuote: string | null;
  options: AnalysisOption[];
}

/** Quiz content analyzed by the advisor. */
export interface AnalysisQuiz {
  title: string;
  questions: AnalysisQuestion[];
}

/** Real data loaded from the database for one attempt analysis. */
export interface AttemptContext {
  quiz: AnalysisQuiz;
  wrongQuestions: AnalysisQuestion[];
  mistakesText: string;
  /** Course materials offered to the LLM; already enriched with kind and title. */
  materials: RecommendedMaterial[];
  /** Raw Attempt.aiAnalysisJson value, used as the analysis cache. */
  cachedAnalysisJson: string | null;
}

/**
 * Maps the immutable snapshot frozen at submission time onto the advisor's quiz shape.
 * @param snapshot - Parsed Attempt.snapshotData.
 * @returns The quiz exactly as the learner saw it.
 */
export function quizFromSnapshot(snapshot: QuizSnapshot): AnalysisQuiz {
  return {
    title: snapshot.title,
    questions: snapshot.questions.map(q => ({
      id: q.id,
      content: q.text,
      explanation: q.explanation ?? null,
      evidenceQuote: q.evidenceQuote ?? null,
      options: q.options.map(o => ({ id: o.id, content: o.text, isAnswer: o.isCorrect })),
    })),
  };
}

/**
 * Maps a live quiz record (legacy attempts without a snapshot) onto the advisor's quiz shape.
 * @param quiz - Quiz loaded through QuizRepository.findQuizById.
 * @returns The current quiz content.
 */
export function quizFromRecord(quiz: QuizRecord): AnalysisQuiz {
  return {
    title: quiz.title,
    questions: quiz.questions.map(q => ({
      id: q.id,
      content: q.content,
      explanation: q.explanation ?? null,
      evidenceQuote: q.evidenceQuote ?? null,
      options: q.options.map(o => ({ id: o.id, content: o.content, isAnswer: o.isAnswer })),
    })),
  };
}

/**
 * Builds the mistakes text sent to the LLM and used as the grounding source of practice questions.
 * @param wrongQuestions - Incorrectly answered questions.
 * @param selectedById - Selected option ID per question ID.
 * @returns One block per mistake: question, chosen option, correct option and reference quote.
 */
export function buildMistakesText(wrongQuestions: AnalysisQuestion[], selectedById: Map<string, string | null>): string {
  return wrongQuestions
    .map((q, i) => {
      const chosen = q.options.find(o => o.id === selectedById.get(q.id))?.content ?? '(no answer)';
      const correct = q.options.filter(o => o.isAnswer).map(o => o.content).join('; ');
      const reference = q.evidenceQuote ?? q.explanation ?? '';
      return `${i + 1}. Question: ${q.content}\nStudent answer: ${chosen}\nCorrect answer: ${correct}\nReference: ${reference}`;
    })
    .join('\n\n');
}

/**
 * Builds the tutor prompt requesting a plain JSON object.
 * @param context - Loaded attempt context.
 * @returns The rendered prompt.
 */
export function buildAttemptPrompt(context: AttemptContext): string {
  return `You are an expert tutor. Analyze the student's mistakes in the quiz "${context.quiz.title}" against the available course materials.

Student mistakes:
"""
${context.mistakesText}
"""

Available course materials (JSON): ${JSON.stringify(context.materials)}

Output STRICTLY a single JSON object with exactly two keys:
1. "knowledge_gaps": an array of objects with fields: concept (string), description (string), relatedMaterialIds (array of "id" values chosen ONLY from the available course materials).
2. "practiceQuestions": an array of EXACTLY ${PRACTICE_QUESTION_COUNT} multiple-choice questions, each with fields: content, difficulty (always "NORMAL"), options (array of {content, isAnswer} with exactly one correct answer), explanation, and evidence_quote.
The evidence_quote MUST be copied VERBATIM from the student mistakes text above.

Do not include markdown formatting or any text outside the JSON object.`;
}

/**
 * Builds a fallback analysis from real quiz data, re-serving the missed questions as practice.
 * @param context - Loaded attempt context, or null when the database was unreachable.
 * @returns Up to 3 practice questions and one knowledge gap flagged FALLBACK_CACHE.
 */
export function buildAttemptFallback(context: AttemptContext | null): AttemptAnalysisResult {
  if (!context) return { knowledge_gaps: [], practiceQuestions: [], source: 'FALLBACK_CACHE', fromCache: false };

  // Prefer missed questions, then fill with the remaining quiz questions
  const wrongIds = new Set(context.wrongQuestions.map(q => q.id));
  const pool = [...context.wrongQuestions, ...context.quiz.questions.filter(q => !wrongIds.has(q.id))];

  const practiceQuestions: GeneratedQuestion[] = pool
    .filter(q => q.options.some(o => o.isAnswer))
    .slice(0, PRACTICE_QUESTION_COUNT)
    .map(q => ({
      content: q.content,
      difficulty: 'NORMAL',
      options: q.options.map(o => ({ content: o.content, isAnswer: o.isAnswer })),
      explanation: q.explanation ?? 'Review this question from your previous attempt.',
      evidence_quote: q.evidenceQuote ?? q.content,
      source: 'FALLBACK_CACHE',
    }));

  const gap: KnowledgeGap = {
    concept: context.quiz.title,
    description: `Answered ${context.wrongQuestions.length} of ${context.quiz.questions.length} questions incorrectly.`,
    relatedMaterials: context.materials.slice(0, 2),
  };

  return { knowledge_gaps: [gap], practiceQuestions, source: 'FALLBACK_CACHE', fromCache: false };
}

/**
 * Parses a cached Attempt.aiAnalysisJson value, rejecting malformed or legacy-shaped payloads.
 * @param json - Raw column value.
 * @returns The cached analysis flagged `fromCache: true`, or null when absent or invalid.
 */
export function parseCachedAnalysis(json: string | null): AttemptAnalysisResult | null {
  if (!json) return null;
  try {
    const data = JSON.parse(json) as Partial<AttemptAnalysisResult>;
    const gapsValid =
      Array.isArray(data.knowledge_gaps) &&
      data.knowledge_gaps.every(g => g && typeof g.concept === 'string' && Array.isArray(g.relatedMaterials));
    if (!gapsValid || !Array.isArray(data.practiceQuestions) || typeof data.source !== 'string') return null;
    return { ...(data as AttemptAnalysisResult), fromCache: true };
  } catch {
    return null;
  }
}
