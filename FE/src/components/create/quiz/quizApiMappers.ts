import type {
  OptionPayloadDto,
  QuestionPayloadDto,
  QuizDto,
  QuizMetaPayload,
  QuizPayloadDto,
} from "../../../types/content";
import { AnswerOption, CARD_COLORS, Question } from "./quiz.types";

/**
 * Pure mappers between the Content Service quiz DTOs and the quiz editor state.
 * Kept separate from quizMappers.ts (editor/AI-draft helpers) to stay under the size limit.
 */

/**
 * Collects every question and option ID that already exists in the database.
 * Pass the result to `mapQuestionsToQuizPayload` when saving an edited quiz.
 * @param dto - Quiz as loaded from GET /content/quiz/:id.
 * @returns A set containing all persisted question and option IDs.
 */
export const collectPersistedIds = (dto: QuizDto): Set<string> => {
  const ids = new Set<string>();
  for (const question of dto.questions) {
    ids.add(question.id);
    question.options.forEach((option) => ids.add(option.id));
  }
  return ids;
};

/**
 * Maps a backend quiz into editor/view questions.
 * Options are re-colored by position, and a missing `isAnswer` (student view,
 * where the backend hides answer keys) is treated as `false`.
 * @param dto - Quiz returned by the Content Service.
 * @returns Questions in display order, locked to single-choice.
 */
export const mapQuizDtoToQuestions = (dto: QuizDto): Question[] =>
  [...dto.questions]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((question) => {
      const answers: AnswerOption[] = [...question.options]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((option, idx) => ({
          id: option.id,
          text: option.content,
          isCorrect: option.isAnswer ?? false,
          color: CARD_COLORS[idx % CARD_COLORS.length],
        }));
      return {
        id: question.id,
        text: question.content,
        answers,
        // Backend grading is single-choice (one selectedOptionId per question)
        isMultipleChoice: false,
        difficulty: question.difficulty,
        explanation: question.explanation ?? undefined,
        evidenceQuote: question.evidenceQuote ?? undefined,
      };
    });

/**
 * Keeps an ID only when it refers to an existing database row.
 * @param id - Client-side ID (temporary UUID or real DB ID).
 * @param persistedIds - IDs known to exist in the database.
 * @returns The ID wrapped in an object for spreading, or an empty object.
 */
const keepPersistedId = (id: string, persistedIds: ReadonlySet<string>) =>
  persistedIds.has(id) ? { id } : {};

/**
 * Builds the body of POST /content/quiz or PUT /content/quiz/:id.
 * Client-generated UUIDs are stripped so the backend inserts new rows, while
 * real DB IDs (listed in `persistedIds`) are preserved for in-place updates
 * (which keeps historical attempt results linked to their questions).
 * @param meta - Quiz-level metadata (title, description, courseId, ...).
 * @param questions - Editor questions in display order.
 * @param persistedIds - IDs from `collectPersistedIds`; omit (empty) when creating.
 * @returns A payload ready to send through contentApi.createQuiz / updateQuiz.
 */
export const mapQuestionsToQuizPayload = (
  meta: QuizMetaPayload,
  questions: Question[],
  persistedIds: ReadonlySet<string> = new Set()
): QuizPayloadDto => ({
  ...meta,
  title: meta.title.trim(),
  questions: questions.map(
    (question): QuestionPayloadDto => ({
      ...keepPersistedId(question.id, persistedIds),
      content: question.text.trim(),
      ...(question.difficulty && { difficulty: question.difficulty }),
      ...(question.explanation && { explanation: question.explanation }),
      ...(question.evidenceQuote && { evidenceQuote: question.evidenceQuote }),
      options: question.answers.map(
        (answer): OptionPayloadDto => ({
          ...keepPersistedId(answer.id, persistedIds),
          content: answer.text.trim(),
          isAnswer: answer.isCorrect,
        })
      ),
    })
  ),
});

/**
 * Extracts a user-facing message from a failed API call.
 * @param err - Error thrown by `apiRequest` (usually an ApiError) or any unknown value.
 * @param fallback - Message used when the error carries no readable text.
 * @returns A non-empty, displayable error message.
 */
export const toErrorMessage = (err: unknown, fallback: string): string =>
  err instanceof Error && err.message.trim() ? err.message : fallback;
