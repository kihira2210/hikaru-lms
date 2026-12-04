import { randomUUID } from 'node:crypto';
import { OptionPayload, QuestionPayload } from '../content.types';

/** Persisted option columns compared by the diff. */
export interface ExistingOption {
  id: string;
  content: string;
  isAnswer: boolean;
  orderIndex: number;
}

/** Persisted question columns (with options) compared by the diff. */
export interface ExistingQuestion {
  id: string;
  content: string;
  difficulty: string;
  explanation: string | null;
  evidenceQuote: string | null;
  defaultPoints: number;
  orderIndex: number;
  options: ExistingOption[];
}

/** Question scalar columns written to the database. */
export type QuestionColumns = ReturnType<typeof toQuestionColumns>;

/** Option scalar columns written to the database. */
export type OptionColumns = ReturnType<typeof toOptionRows>[number];

/** Minimal set of write operations needed to turn the stored quiz into the payload. */
export interface QuizUpdatePlan {
  deleteQuestionIds: string[];
  deleteOptionIds: string[];
  updateQuestions: { id: string; data: QuestionColumns }[];
  updateOptions: { id: string; data: OptionColumns }[];
  createQuestions: (QuestionColumns & { id: string })[];
  createOptions: (OptionColumns & { id: string; questionId: string })[];
}

/**
 * Maps a question payload to Prisma scalar columns.
 * @param q - Question payload.
 * @param index - Display order inside the quiz.
 * @returns Question columns.
 */
export function toQuestionColumns(q: QuestionPayload, index: number) {
  return {
    content: q.content,
    difficulty: q.difficulty ?? 'NORMAL',
    explanation: q.explanation ?? null,
    evidenceQuote: q.evidenceQuote ?? null,
    defaultPoints: q.defaultPoints ?? 1,
    orderIndex: index,
  };
}

/**
 * Maps option payloads to Prisma rows, using the array position as display order.
 * @param options - Option payloads.
 * @returns Option columns in payload order.
 */
export function toOptionRows(options: OptionPayload[]) {
  return options.map((opt, index) => ({ content: opt.content, isAnswer: !!opt.isAnswer, orderIndex: index }));
}

/**
 * Returns true when every listed column of `next` equals the stored value.
 * @param stored - Persisted row.
 * @param next - Desired columns.
 */
function sameColumns<T extends object>(stored: Record<string, unknown>, next: T): boolean {
  return Object.entries(next).every(([key, value]) => stored[key] === value);
}

/**
 * Diffs the desired quiz content against the stored questions and options, so a save only
 * issues writes for rows that actually changed. A payload `id` is honoured only when it belongs
 * to this quiz (questions) or to the same stored question (options), and only once; any other
 * row is created with a fresh ID so options can be linked in a single createMany.
 * @param existing - Stored questions with their options.
 * @param questions - Desired questions in display order.
 * @param newId - ID factory for created rows (injectable for testing).
 * @returns The minimal write plan.
 */
export function planQuizUpdate(
  existing: ExistingQuestion[],
  questions: QuestionPayload[],
  newId: () => string = randomUUID,
): QuizUpdatePlan {
  const plan: QuizUpdatePlan = {
    deleteQuestionIds: [], deleteOptionIds: [], updateQuestions: [], updateOptions: [], createQuestions: [], createOptions: [],
  };
  const storedById = new Map(existing.map((q) => [q.id, q]));
  const keptQuestionIds = new Set<string>();

  questions.forEach((q, index) => {
    const columns = toQuestionColumns(q, index);
    const optionRows = toOptionRows(q.options);
    const stored = q.id && !keptQuestionIds.has(q.id) ? storedById.get(q.id) : undefined;

    // 1. New question: create it together with all of its options
    if (!stored) {
      const id = newId();
      plan.createQuestions.push({ id, ...columns });
      optionRows.forEach((row) => plan.createOptions.push({ id: newId(), questionId: id, ...row }));
      return;
    }

    // 2. Kept question: update only when a column changed
    keptQuestionIds.add(stored.id);
    if (!sameColumns(stored as unknown as Record<string, unknown>, columns)) {
      plan.updateQuestions.push({ id: stored.id, data: columns });
    }

    // 3. Options of a kept question: update changed ones, create unknown ones, delete omitted ones
    const storedOptions = new Map(stored.options.map((o) => [o.id, o]));
    const keptOptionIds = new Set<string>();
    q.options.forEach((opt, optIndex) => {
      const row = optionRows[optIndex];
      const storedOpt = opt.id && !keptOptionIds.has(opt.id) ? storedOptions.get(opt.id) : undefined;
      if (!storedOpt) {
        plan.createOptions.push({ id: newId(), questionId: stored.id, ...row });
        return;
      }
      keptOptionIds.add(storedOpt.id);
      if (!sameColumns(storedOpt as unknown as Record<string, unknown>, row)) {
        plan.updateOptions.push({ id: storedOpt.id, data: row });
      }
    });
    stored.options.filter((o) => !keptOptionIds.has(o.id)).forEach((o) => plan.deleteOptionIds.push(o.id));
  });

  // 4. Stored questions missing from the payload are deleted (their options cascade)
  existing.filter((q) => !keptQuestionIds.has(q.id)).forEach((q) => plan.deleteQuestionIds.push(q.id));
  return plan;
}
