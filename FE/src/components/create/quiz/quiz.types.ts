import type { BloomLevel, GenerationSource } from "../../../services/apiClient";

/** A single answer option rendered as a colored card in the editor. */
export interface AnswerOption {
  id: string;
  text: string;
  isCorrect: boolean;
  color: string;
}

/** A quiz question held in the local React state. */
export interface Question {
  id: string;
  text: string;
  answers: AnswerOption[];
  isMultipleChoice: boolean;
  /** AI metadata, only present on questions merged from the AI draft. */
  difficulty?: BloomLevel;
  explanation?: string;
  evidenceQuote?: string;
}

/** Human-in-the-loop review state of an AI-generated draft question. */
export type DraftReviewStatus = "pending" | "accepted" | "rejected";

/** An AI-generated question awaiting instructor review. */
export interface DraftQuestion extends Question {
  difficulty: BloomLevel;
  explanation: string;
  evidenceQuote: string;
  source: GenerationSource;
  reviewStatus: DraftReviewStatus;
}

/** Palette used for answer option cards (cycled by index). */
export const CARD_COLORS = [
  "#2d70ae", // Blue
  "#2d9da6", // Teal
  "#efa929", // Yellow
  "#d5546d", // Red
  "#8b5cf6", // Purple
  "#ec4899", // Pink
  "#2f327d", // Dark Blue
  "#00c985", // Green
];

/** Hikaru brand color for the quiz flow. */
export const QUIZ_COLOR = "#545ae8";
export const QUESTIONS_PER_PAGE = 6;
export const MAX_ANSWERS = 8;
export const MIN_ANSWERS = 2;

/** Human-readable labels for Bloom's Taxonomy levels. */
export const BLOOM_LABELS: Record<BloomLevel, string> = {
  EASY: "Easy · Recall",
  NORMAL: "Normal · Application",
  HARD: "Hard · Synthesis",
};
