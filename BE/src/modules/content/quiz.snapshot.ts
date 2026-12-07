/**
 * Immutable Snapshot pattern for quiz attempts.
 *
 * When a learner submits a quiz, a lightweight copy of the quiz content is frozen
 * into `Attempt.snapshotData`. Later edits to the quiz (reworded questions, swapped
 * answer keys, deleted options) therefore never corrupt historical results, and the
 * AI Learning Advisor always analyses exactly what the learner saw.
 */

/** Current snapshot schema version, bumped whenever the snapshot shape changes. */
export const QUIZ_SNAPSHOT_VERSION = 1;

/** Minimal option shape required to build a snapshot. */
interface SnapshotSourceOption {
  id: string;
  content: string;
  isAnswer: boolean;
  orderIndex: number;
}

/** Minimal question shape required to build a snapshot. */
interface SnapshotSourceQuestion {
  id: string;
  content: string;
  questionType: string;
  difficulty: string;
  explanation: string | null;
  evidenceQuote: string | null;
  orderIndex: number;
  options: SnapshotSourceOption[];
}

/** Minimal quiz shape (as returned by `QuizRepository.findQuizById`). */
export interface SnapshotSourceQuiz {
  id: string;
  title: string;
  passingScore: number;
  questions: SnapshotSourceQuestion[];
}

/** Frozen option inside a quiz snapshot. */
export interface QuizSnapshotOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

/** Frozen question inside a quiz snapshot. */
export interface QuizSnapshotQuestion {
  id: string;
  text: string;
  questionType: string;
  difficulty: string;
  explanation: string | null;
  evidenceQuote: string | null;
  options: QuizSnapshotOption[];
}

/** The learner's graded choice for one question, frozen with the snapshot. */
export interface QuizSnapshotResponse {
  questionId: string;
  selectedOptionId: string | null;
  isCorrect: boolean;
}

/** Lightweight, immutable representation of a quiz at submission time. */
export interface QuizSnapshot {
  version: number;
  quizId: string;
  title: string;
  passingScore: number;
  questions: QuizSnapshotQuestion[];
  /**
   * Graded choices of the attempt. Optional for backward compatibility: older snapshots
   * only have `Result` rows, which are lost when the instructor later deletes a question.
   */
  responses?: QuizSnapshotResponse[];
}

/**
 * Builds a lightweight JSON snapshot of a quiz for persisting alongside an attempt.
 * Creator IDs, course links, timestamps and other metadata are stripped; question and
 * option IDs are kept so that `Result` rows can be mapped back onto the snapshot.
 * @param quiz - Full quiz with questions and options.
 * @param responses - Optional graded choices of the learner, frozen alongside the questions.
 * @returns A plain, JSON-serializable snapshot ordered by display order.
 */
export function buildQuizSnapshot(quiz: SnapshotSourceQuiz, responses?: QuizSnapshotResponse[]): QuizSnapshot {
  const byOrder = <T extends { orderIndex: number }>(a: T, b: T) => a.orderIndex - b.orderIndex;

  return {
    version: QUIZ_SNAPSHOT_VERSION,
    quizId: quiz.id,
    title: quiz.title,
    passingScore: quiz.passingScore,
    questions: [...quiz.questions].sort(byOrder).map(question => ({
      id: question.id,
      text: question.content,
      questionType: question.questionType,
      difficulty: question.difficulty,
      explanation: question.explanation ?? null,
      evidenceQuote: question.evidenceQuote ?? null,
      options: [...question.options].sort(byOrder).map(option => ({
        id: option.id,
        text: option.content,
        isCorrect: option.isAnswer,
      })),
    })),
    ...(responses ? { responses: responses.map(r => ({ ...r })) } : {}),
  };
}

/**
 * Safely reads a persisted `Attempt.snapshotData` value back into a typed snapshot.
 * Legacy attempts (no snapshot) or payloads of an unknown shape yield null so callers
 * can fall back to the live quiz.
 * @param value - Raw JSON column value.
 * @returns The snapshot, or null when absent or malformed.
 */
export function parseQuizSnapshot(value: unknown): QuizSnapshot | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const snapshot = value as Partial<QuizSnapshot>;
  if (typeof snapshot.version !== 'number' || typeof snapshot.title !== 'string' || !Array.isArray(snapshot.questions)) {
    return null;
  }
  const questionsValid = snapshot.questions.every(q =>
    q && typeof q.id === 'string' && typeof q.text === 'string' && Array.isArray(q.options)
      && q.options.every(o => o && typeof o.id === 'string' && typeof o.text === 'string' && typeof o.isCorrect === 'boolean'),
  );
  return questionsValid ? (snapshot as QuizSnapshot) : null;
}
