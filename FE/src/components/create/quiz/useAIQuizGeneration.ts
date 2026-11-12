import { useCallback, useEffect, useRef, useState } from "react";
import {
  aiApi,
  ApiError,
  QuizGenerationResult,
  QuizGenRequest,
} from "../../../services/apiClient";
import { BLOOM_LABELS } from "./quiz.types";

/** Lifecycle of one AI quiz generation request. */
export type GenStatus = "idle" | "loading" | "success" | "error" | "timeout";

/** Client-side safety timeout; must stay above the backend REQUEST_BUDGET_MS (30s). */
export const CLIENT_TIMEOUT_MS = 35_000;
const TICK_MS = 1_000;

/**
 * Returns a time-based progress message that mirrors the backend pipeline stages.
 * These are cosmetic estimates, not real server progress events.
 * @param elapsedSeconds - Seconds since the request started.
 * @param difficultyLabel - Human-readable Bloom level of the current request.
 */
export const getProgressMessage = (elapsedSeconds: number, difficultyLabel: string): string => {
  if (elapsedSeconds < 4) return "Analyzing source text…";
  if (elapsedSeconds < 9) return `Generating questions (Bloom: ${difficultyLabel})…`;
  return "Validating answers against source…";
};

/**
 * Manages the AI quiz generation request: status state machine, elapsed timer,
 * progress text, user cancellation and client-side timeout.
 * @returns Request state plus `generate`, `cancel` and `reset` actions.
 */
export function useAIQuizGeneration() {
  const [status, setStatus] = useState<GenStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [lastResult, setLastResult] = useState<QuizGenerationResult | null>(null);
  const [difficultyLabel, setDifficultyLabel] = useState("");

  const controllerRef = useRef<AbortController | null>(null);
  const timedOutRef = useRef(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Clears the elapsed-time interval and the client timeout. */
  const clearTimers = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    intervalRef.current = null;
    timeoutRef.current = null;
  }, []);

  // Abort any in-flight request when the component unmounts.
  useEffect(() => {
    return () => {
      clearTimers();
      controllerRef.current?.abort();
    };
  }, [clearTimers]);

  /**
   * Sends POST /ai/quiz-gen. Ignored while a request is already in flight.
   * @param request - Generation parameters.
   * @returns The generation result, or null on failure / cancellation.
   */
  const generate = useCallback(
    async (request: QuizGenRequest): Promise<QuizGenerationResult | null> => {
      if (controllerRef.current) return null;

      const controller = new AbortController();
      controllerRef.current = controller;
      timedOutRef.current = false;
      setStatus("loading");
      setErrorMessage(null);
      setElapsedSeconds(0);
      setDifficultyLabel(BLOOM_LABELS[request.difficulty]);

      intervalRef.current = setInterval(() => setElapsedSeconds((s) => s + 1), TICK_MS);
      timeoutRef.current = setTimeout(() => {
        timedOutRef.current = true;
        controller.abort();
      }, CLIENT_TIMEOUT_MS);

      try {
        const result = await aiApi.generateQuiz(request, controller.signal);
        setLastResult(result);
        setStatus("success");
        return result;
      } catch (error) {
        if (controller.signal.aborted && !timedOutRef.current) {
          // Cancelled by the user (or unmount): silently return to idle.
          setStatus("idle");
        } else if (timedOutRef.current || (error instanceof ApiError && error.status === 408)) {
          setStatus("timeout");
          setErrorMessage("The AI took too long to respond. Your source text is kept — please retry.");
        } else {
          setStatus("error");
          setErrorMessage(error instanceof Error ? error.message : "AI generation failed.");
        }
        return null;
      } finally {
        clearTimers();
        controllerRef.current = null;
      }
    },
    [clearTimers]
  );

  /** Cancels the in-flight request (no-op when idle). */
  const cancel = useCallback(() => controllerRef.current?.abort(), []);

  /** Returns the hook to its initial idle state. */
  const reset = useCallback(() => {
    cancel();
    setStatus("idle");
    setErrorMessage(null);
    setElapsedSeconds(0);
    setLastResult(null);
  }, [cancel]);

  return {
    status,
    isLoading: status === "loading",
    errorMessage,
    elapsedSeconds,
    progressMessage: getProgressMessage(elapsedSeconds, difficultyLabel),
    lastResult,
    generate,
    cancel,
    reset,
  };
}

export type AIQuizGeneration = ReturnType<typeof useAIQuizGeneration>;
