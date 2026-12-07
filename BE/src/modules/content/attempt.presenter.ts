import { HttpError } from '../../utils/http.util';
import { AttemptAnswer } from './content.types';
import { QuizSnapshot, QuizSnapshotQuestion, QuizSnapshotResponse, parseQuizSnapshot } from './quiz.snapshot';

/** Result row of an attempt, optionally joined with the live question (legacy path). */
interface AttemptResultRecord {
  id: string;
  questionId: string;
  selectedOptionId: string | null;
  isCorrect: boolean;
  questionOrder: number;
  [key: string]: unknown;
}

/** Attempt record as loaded by `SubmissionRepository.findAttemptById`. */
export interface AttemptDetailRecord {
  id: string;
  userId: string;
  snapshotData: unknown;
  aiAnalysisJson: string | null;
  quiz: { id: string; title: string; passingScore: number; [key: string]: unknown };
  results: AttemptResultRecord[];
  [key: string]: unknown;
}

/** History row as loaded by `SubmissionRepository.findAttemptsByUser`. */
export interface AttemptSummaryRecord {
  snapshotData: unknown;
  quiz: { title: string; passingScore: number; _count: { questions: number } };
  [key: string]: unknown;
}

/**
 * Rejects malformed answer lists and duplicated question IDs, which would otherwise
 * let a client inflate its score by submitting the same correct answer several times.
 * @param answers - Raw `answers` body of POST /content/:id/attempt.
 * @returns The validated answers.
 * @throws HttpError(400) for a non-array body, a missing question ID or a duplicate.
 */
export function assertUniqueAnswers(answers: unknown): AttemptAnswer[] {
  if (!Array.isArray(answers)) throw HttpError.badRequest('Answers must be an array of { questionId, selectedOptionId }.');
  const seen = new Set<string>();
  answers.forEach((answer, index) => {
    const questionId = answer?.questionId;
    if (typeof questionId !== 'string' || !questionId) throw HttpError.badRequest(`Answer #${index + 1} needs a "questionId".`);
    if (seen.has(questionId)) throw HttpError.badRequest(`Question ${questionId} is answered more than once.`);
    seen.add(questionId);
  });
  return answers as AttemptAnswer[];
}

/**
 * Converts a snapshot question into the QuestionDto shape the frontend already renders.
 * @param question - Frozen question.
 * @param quizId - Quiz ID of the snapshot.
 * @param orderIndex - Display position.
 */
function toQuestionView(question: QuizSnapshotQuestion, quizId: string, orderIndex: number) {
  return {
    id: question.id,
    quizId,
    content: question.text,
    questionType: question.questionType,
    difficulty: question.difficulty,
    explanation: question.explanation,
    evidenceQuote: question.evidenceQuote,
    defaultPoints: 1,
    orderIndex,
    options: question.options.map((option, index) => ({
      id: option.id,
      questionId: question.id,
      content: option.text,
      isAnswer: option.isCorrect,
      orderIndex: index,
    })),
  };
}

/**
 * Rebuilds the per-question results of an attempt from its Immutable Snapshot, so that
 * later edits (changed answer keys, deleted questions) never alter a past result.
 * The learner's choice comes from the frozen `responses`, then from the stored Result row.
 * @param attemptId - Attempt ID (used to derive IDs of rows that no longer exist).
 * @param snapshot - Parsed snapshot.
 * @param rows - Stored Result rows (may miss questions deleted after the submission).
 */
function resultsFromSnapshot(attemptId: string, snapshot: QuizSnapshot, rows: AttemptResultRecord[]) {
  const rowById = new Map(rows.map(row => [row.questionId, row]));
  const responseById = new Map<string, QuizSnapshotResponse>((snapshot.responses ?? []).map(r => [r.questionId, r]));
  return snapshot.questions.map((question, index) => {
    const row = rowById.get(question.id);
    const response = responseById.get(question.id);
    return {
      id: row?.id ?? `${attemptId}:${question.id}`,
      attemptId,
      questionId: question.id,
      selectedOptionId: response?.selectedOptionId ?? row?.selectedOptionId ?? null,
      isCorrect: response?.isCorrect ?? row?.isCorrect ?? false,
      questionOrder: index,
      question: toQuestionView(question, snapshot.quizId, index),
    };
  });
}

/**
 * Shapes GET /content/attempts/:id. Snapshot-backed attempts are rendered entirely from
 * the snapshot (questions, options, answer key, title and passing score); legacy attempts
 * without a snapshot keep reading the live question rows.
 * @param attempt - Attempt record with results and quiz header.
 * @returns The attempt detail DTO with `totalQuestions` and the parsed `aiAnalysis`.
 */
export function presentAttemptDetail(attempt: AttemptDetailRecord) {
  const { aiAnalysisJson, snapshotData, results, quiz, ...rest } = attempt;
  let aiAnalysis: unknown = null;
  if (aiAnalysisJson) {
    try {
      aiAnalysis = JSON.parse(aiAnalysisJson);
    } catch {
      console.warn(`[Content] Attempt ${attempt.id} has malformed aiAnalysisJson; ignoring it.`);
    }
  }

  const snapshot = parseQuizSnapshot(snapshotData);
  if (!snapshot) return { ...rest, quiz, results, totalQuestions: results.length, aiAnalysis, fromSnapshot: false };

  const snapshotResults = resultsFromSnapshot(attempt.id, snapshot, results);
  return {
    ...rest,
    quiz: { ...quiz, title: snapshot.title, passingScore: snapshot.passingScore },
    results: snapshotResults,
    totalQuestions: snapshot.questions.length,
    aiAnalysis,
    fromSnapshot: true,
  };
}

/**
 * Shapes one history row of GET /content/attempts/my. The question count and passing score
 * come from the snapshot when present, so Passed/Not passed and the Pass Rate stay stable
 * after the quiz is edited.
 * @param attempt - History row including the raw snapshot column.
 */
export function presentAttemptSummary(attempt: AttemptSummaryRecord) {
  const { quiz, snapshotData, ...rest } = attempt;
  const snapshot = parseQuizSnapshot(snapshotData);
  return {
    ...rest,
    quizTitle: quiz.title,
    totalQuestions: snapshot ? snapshot.questions.length : quiz._count.questions,
    passingScore: snapshot ? snapshot.passingScore : quiz.passingScore,
  };
}
