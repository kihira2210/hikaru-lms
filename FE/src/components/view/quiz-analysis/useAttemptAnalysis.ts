import { useCallback, useEffect, useRef, useState } from "react";
import { aiApi, ApiError, AttemptAnalysisResult } from "../../../services/apiClient";

/** Lifecycle of one attempt-analysis request. */
export type AnalysisStatus = "idle" | "loading" | "success" | "error" | "timeout";

/** Client-side safety timeout; stays above the backend PER_CALL_TIMEOUT_MS (20s) plus DB work. */
export const ANALYSIS_CLIENT_TIMEOUT_MS = 30_000;
const TICK_MS = 1_000;

/**
 * Returns a time-based progress message mirroring the backend analysis stages.
 * These are cosmetic estimates, not real server progress events.
 * @param elapsedSeconds - Seconds since the request started.
 */
export const getAnalysisProgressMessage = (elapsedSeconds: number): string => {
  if (elapsedSeconds < 4) return "Reviewing your incorrect answers…";
  if (elapsedSeconds < 10) return "Mapping knowledge gaps to course materials…";
  return "Generating targeted practice questions…";
};

/**
 * Manages POST /ai/analyze-attempt for one persisted attempt: status machine,
 * elapsed timer, cancellation, client timeout and automatic reset when the attempt changes.
 * @param attemptId - Persisted attempt ID, or null when the attempt was not saved.
 * @returns Request state plus `analyze`, `cancel` and `reset` actions.
 */
export function useAttemptAnalysis(attemptId: string | null) {
  const [status, setStatus] = useState<AnalysisStatus>("idle");
  const [result, setResult] = useState<AttemptAnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const controllerRef = useRef<AbortController | null>(null);
  const timedOutRef = useRef(false);
  const timersRef = useRef<{ interval?: ReturnType<typeof setInterval>; timeout?: ReturnType<typeof setTimeout> }>({});

  /** Clears the elapsed-time interval and the client timeout. */
  const clearTimers = useCallback(() => {
    clearInterval(timersRef.current.interval);
    clearTimeout(timersRef.current.timeout);
    timersRef.current = {};
  }, []);

  /** Aborts any in-flight request and returns to the idle state. */
  const reset = useCallback(() => {
    controllerRef.current?.abort();
    clearTimers();
    setStatus("idle");
    setResult(null);
    setErrorMessage(null);
    setElapsedSeconds(0);
  }, [clearTimers]);

  // A new (or cleared) attempt invalidates the previous diagnosis; also aborts on unmount.
  useEffect(() => {
    reset();
    return () => {
      controllerRef.current?.abort();
      clearTimers();
    };
  }, [attemptId, reset, clearTimers]);

  /**
   * Sends POST /ai/analyze-attempt. Ignored without an attempt or while a request is in flight.
   * @returns The analysis result, or null on failure / cancellation.
   */
  const analyze = useCallback(async (): Promise<AttemptAnalysisResult | null> => {
    if (!attemptId || controllerRef.current) return null;

    const controller = new AbortController();
    controllerRef.current = controller;
    timedOutRef.current = false;
    setStatus("loading");
    setErrorMessage(null);
    setElapsedSeconds(0);

    timersRef.current.interval = setInterval(() => setElapsedSeconds((s) => s + 1), TICK_MS);
    timersRef.current.timeout = setTimeout(() => {
      timedOutRef.current = true;
      controller.abort();
    }, ANALYSIS_CLIENT_TIMEOUT_MS);

    try {
      const data = await aiApi.analyzeAttempt(attemptId, controller.signal);
      setResult(data);
      setStatus("success");
      return data;
    } catch (error) {
      if (controller.signal.aborted && !timedOutRef.current) {
        setStatus("idle");
      } else if (timedOutRef.current || (error instanceof ApiError && error.status === 408)) {
        setStatus("timeout");
        setErrorMessage("The AI advisor took too long to respond. Please try again.");
      } else if (error instanceof ApiError && error.status === 404) {
        setStatus("error");
        setErrorMessage("This attempt could not be found. Please submit the quiz again.");
      } else {
        setStatus("error");
        setErrorMessage(error instanceof Error ? error.message : "AI analysis failed.");
      }
      return null;
    } finally {
      clearTimers();
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }, [attemptId, clearTimers]);

  /** Cancels the in-flight request (no-op when idle). */
  const cancel = useCallback(() => controllerRef.current?.abort(), []);

  return {
    status,
    isLoading: status === "loading",
    result,
    errorMessage,
    elapsedSeconds,
    progressMessage: getAnalysisProgressMessage(elapsedSeconds),
    analyze,
    cancel,
    reset,
  };
}

export type AttemptAnalysis = ReturnType<typeof useAttemptAnalysis>;
