import React from "react";
import { Loader2, PenLine, Sparkles } from "lucide-react";
import { QUIZ_COLOR } from "./quiz.types";

export type EditorMode = "manual" | "ai";

interface EditorModeToggleProps {
  mode: EditorMode;
  onChange: (mode: EditorMode) => void;
  isGenerating: boolean;
  /** Number of AI drafts still awaiting review (shown as a badge). */
  draftCount: number;
}

/** Tailwind classes of a mode button depending on its active state. */
const modeBtnClass = (active: boolean) =>
  `flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md transition-all cursor-pointer ${
    active ? "bg-white shadow-sm" : "text-gray-500 hover:text-gray-700"
  }`;

/**
 * Segmented control switching the quiz creator between manual editing and AI generation.
 * @param props - Active mode, change handler, AI loading flag and pending draft count.
 */
export default function EditorModeToggle({ mode, onChange, isGenerating, draftCount }: EditorModeToggleProps) {
  return (
    <div className="flex bg-gray-100 p-1 rounded-lg w-fit">
      <button data-testid="quiz-mode-manual-btn" onClick={() => onChange("manual")} className={modeBtnClass(mode === "manual")} style={mode === "manual" ? { color: QUIZ_COLOR } : {}}>
        <PenLine className="w-4 h-4" /> Manual
      </button>
      <button data-testid="quiz-mode-ai-btn" onClick={() => onChange("ai")} className={modeBtnClass(mode === "ai")} style={mode === "ai" ? { color: QUIZ_COLOR } : {}}>
        {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
        Generate with AI
        {draftCount > 0 && (
          <span className="ml-1 rounded-full px-2 text-xs text-white" style={{ backgroundColor: QUIZ_COLOR }}>
            {draftCount}
          </span>
        )}
      </button>
    </div>
  );
}
