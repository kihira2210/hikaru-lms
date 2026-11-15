import { v4 as uuidv4 } from "uuid";
import type { GeneratedQuestion } from "../../../services/apiClient";
import {
  AnswerOption,
  CARD_COLORS,
  DraftQuestion,
  Question,
} from "./quiz.types";

/**
 * Creates the four empty answer options used by a fresh question.
 * @returns A new array of blank answer options with distinct colors.
 */
export const createDefaultAnswers = (): AnswerOption[] =>
  CARD_COLORS.slice(0, 4).map((color) => ({
    id: uuidv4(),
    text: "",
    isCorrect: false,
    color,
  }));

/**
 * Creates a blank single-choice question.
 * @returns A new empty question with default answers.
 */
export const createEmptyQuestion = (): Question => ({
  id: uuidv4(),
  text: "",
  answers: createDefaultAnswers(),
  isMultipleChoice: false,
});

/**
 * Checks whether a question is structurally complete and savable.
 * @param q - The question to validate.
 * @returns True when text and answers are filled and exactly one answer is correct.
 */
export const validateQuestion = (q: Question): boolean => {
  if (!q.text.trim()) return false;
  if (q.answers.length < 2) return false;
  if (q.answers.some((a) => !a.text.trim())) return false;
  // Single-choice MCQ: exactly one correct option (matches backend grading and AI schema)
  return q.answers.filter((a) => a.isCorrect).length === 1;
};

/**
 * Finds the first invalid question and a user-facing reason (used before saving).
 * @param questions - All quiz questions in order.
 * @returns The offending index and message, or null when every question is valid.
 */
export const findFirstInvalidQuestion = (
  questions: Question[]
): { index: number; message: string } | null => {
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const n = i + 1;
    const correctCount = q.answers.filter((a) => a.isCorrect).length;
    if (!q.text.trim()) return { index: i, message: `Question ${n} is empty.` };
    if (q.answers.some((a) => !a.text.trim()))
      return { index: i, message: `Question ${n} has empty answer options.` };
    if (q.answers.length < 2)
      return { index: i, message: `Question ${n} needs at least 2 filled answers.` };
    if (correctCount === 0) return { index: i, message: `Question ${n} needs a correct answer.` };
    if (correctCount > 1) return { index: i, message: `Question ${n} must have exactly one correct answer.` };
  }
  return null;
};

/**
 * Checks whether a question is untouched (no question text, no answer text).
 * @param q - The question to inspect.
 */
export const isBlankQuestion = (q: Question): boolean =>
  !q.text.trim() && q.answers.every((a) => !a.text.trim());

/**
 * Maps a backend GeneratedQuestion into a reviewable DraftQuestion.
 * @param generated - Raw question returned by POST /ai/quiz-gen.
 * @returns A draft question in "pending" review state.
 */
export const mapGeneratedToDraft = (
  generated: GeneratedQuestion
): DraftQuestion => {
  // Single-choice MCQ: keep only the first option flagged as correct
  const firstCorrect = generated.options.findIndex((opt) => opt.isAnswer);
  const answers: AnswerOption[] = generated.options.map((opt, i) => ({
    id: uuidv4(),
    text: opt.content,
    isCorrect: i === firstCorrect,
    color: CARD_COLORS[i % CARD_COLORS.length],
  }));
  return {
    id: uuidv4(),
    text: generated.content,
    answers,
    isMultipleChoice: false,
    difficulty: generated.difficulty,
    explanation: generated.explanation,
    evidenceQuote: generated.evidence_quote,
    source: generated.source,
    reviewStatus: "pending",
  };
};

/**
 * Strips review-only fields so a draft can live in the main quiz state.
 * @param draft - An accepted draft question.
 * @returns A plain Question that keeps the AI metadata.
 */
export const mapDraftToQuestion = (draft: DraftQuestion): Question => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { source, reviewStatus, ...question } = draft;
  return question;
};

/**
 * Merges accepted AI questions into the current quiz.
 * If the quiz only contains the default blank question, it is replaced;
 * otherwise accepted questions are appended after the existing ones.
 * @param current - Current questions in the main state.
 * @param accepted - Accepted questions to merge.
 * @returns The new question list and the index of the first merged question.
 */
export const mergeAcceptedQuestions = (
  current: Question[],
  accepted: Question[]
): { questions: Question[]; firstMergedIndex: number } => {
  const replaceDefault = current.length === 1 && isBlankQuestion(current[0]);
  const base = replaceDefault ? [] : current;
  return { questions: [...base, ...accepted], firstMergedIndex: base.length };
};
