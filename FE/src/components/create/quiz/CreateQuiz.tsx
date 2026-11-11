import React, { useState, useEffect, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Loader2, PenLine, Sparkles } from "lucide-react";
import QuestionSidebar from "./QuestionSidebar";
import QuestionEditor from "./QuestionEditor";
import AIGeneratePanel, { AIGenerateForm } from "./AIGeneratePanel";
import AIDraftReview from "./AIDraftReview";
import { useAIQuizGeneration } from "./useAIQuizGeneration";
import { useDraftQuestions } from "./useDraftQuestions";
import { createEmptyQuestion, findFirstInvalidQuestion, mergeAcceptedQuestions } from "./quizMappers";
import { Question, QUESTIONS_PER_PAGE, QUIZ_COLOR } from "./quiz.types";

interface QuizProps {
  onBack: () => void;
  onCheckUnsavedDataRef: React.MutableRefObject<(() => boolean) | null> | null;
  onResetDataRef: React.MutableRefObject<(() => void) | null> | null;
  onSuccess?: (contentId: string) => void;
}

type EditorMode = "manual" | "ai";

const DEFAULT_AI_FORM: AIGenerateForm = { sourceText: "", numberOfQuestions: 5, difficulty: "NORMAL" };

/** Returns the 1-based sidebar page that contains the given question index. */
const pageOf = (index: number) => Math.floor(index / QUESTIONS_PER_PAGE) + 1;

/**
 * Quiz creation container. Owns the quiz state and orchestrates manual editing,
 * AI generation and the human-in-the-loop draft merge. Saving still uses localStorage.
 */
export default function CreateQuiz({ onCheckUnsavedDataRef, onResetDataRef, onSuccess }: QuizProps) {
  const [title, setTitle] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [questions, setQuestions] = useState<Question[]>(() => [createEmptyQuestion()]);
  const [activeQuestionId, setActiveQuestionId] = useState<string>(() => questions[0].id);
  const [sidebarPage, setSidebarPage] = useState(1);
  const [mode, setMode] = useState<EditorMode>("manual");
  const [aiForm, setAiForm] = useState<AIGenerateForm>(DEFAULT_AI_FORM);

  const generation = useAIQuizGeneration();
  const draftState = useDraftQuestions();
  const { addGenerated, takeAccepted, clearDrafts, drafts } = draftState;
  const { reset: resetGeneration } = generation;

  const activeQuestion = questions.find((q) => q.id === activeQuestionId) || questions[0];
  const totalPages = Math.ceil(questions.length / QUESTIONS_PER_PAGE);

  const resetAllData = useCallback(() => {
    const fresh = createEmptyQuestion();
    setQuestions([fresh]);
    setActiveQuestionId(fresh.id);
    setTitle("");
    setShowErrors(false);
    setSidebarPage(1);
    setMode("manual");
    setAiForm(DEFAULT_AI_FORM);
    clearDrafts();
    resetGeneration();
  }, [clearDrafts, resetGeneration]);

  const checkUnsavedData = useCallback(
    () =>
      !!title.trim() ||
      !!aiForm.sourceText.trim() ||
      drafts.length > 0 ||
      questions.some((q) => !!q.text.trim() || q.answers.some((a) => !!a.text.trim())),
    [questions, title, aiForm.sourceText, drafts.length]
  );

  useEffect(() => {
    if (onCheckUnsavedDataRef) onCheckUnsavedDataRef.current = checkUnsavedData;
    if (onResetDataRef) onResetDataRef.current = resetAllData;
    return () => {
      if (onCheckUnsavedDataRef) onCheckUnsavedDataRef.current = null;
      if (onResetDataRef) onResetDataRef.current = null;
    };
  }, [onCheckUnsavedDataRef, onResetDataRef, checkUnsavedData, resetAllData]);

  useEffect(() => {
    if (sidebarPage > totalPages && totalPages > 0) setSidebarPage(totalPages);
  }, [totalPages, sidebarPage]);

  // --- QUESTION LIST HANDLERS ---
  const appendQuestion = (q: Question) => {
    setQuestions((prev) => [...prev, q]);
    setActiveQuestionId(q.id);
    setSidebarPage(pageOf(questions.length));
    setMode("manual");
  };

  const addNewQuestion = () => appendQuestion(createEmptyQuestion());

  const duplicateQuestion = (id: string) => {
    const q = questions.find((x) => x.id === id);
    if (!q) return;
    appendQuestion({ ...q, id: uuidv4(), answers: q.answers.map((a) => ({ ...a, id: uuidv4() })) });
  };

  const deleteQuestion = (id: string) => {
    if (questions.length === 1) return alert("You need at least one question.");
    const remaining = questions.filter((q) => q.id !== id);
    setQuestions(remaining);
    if (activeQuestionId === id) setActiveQuestionId(remaining[0].id);
  };

  const updateActiveQuestion = (updated: Question) =>
    setQuestions((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));

  const selectQuestion = (id: string) => {
    setActiveQuestionId(id);
    setMode("manual");
  };

  // --- AI HANDLERS ---
  /** Calls the AI generator and appends successful results to the draft list. */
  const handleGenerate = async () => {
    const result = await generation.generate({ ...aiForm, sourceText: aiForm.sourceText.trim() });
    if (result) addGenerated(result.questions);
  };

  /** Moves accepted drafts into the quiz, replacing the default blank question if untouched. */
  const handleMergeAccepted = () => {
    const accepted = takeAccepted();
    if (accepted.length === 0) return;
    const { questions: merged, firstMergedIndex } = mergeAcceptedQuestions(questions, accepted);
    setQuestions(merged);
    setActiveQuestionId(merged[firstMergedIndex].id);
    setSidebarPage(pageOf(firstMergedIndex));
    setMode("manual");
  };

  // --- SAVE (localStorage, unchanged behavior) ---
  /** Validates title and questions, then persists the quiz to localStorage. */
  const handleSave = () => {
    setShowErrors(true);
    if (!title.trim()) return alert("Please enter a quiz title.");

    const invalid = findFirstInvalidQuestion(questions);
    if (invalid) {
      setActiveQuestionId(questions[invalid.index].id);
      setSidebarPage(pageOf(invalid.index));
      setMode("manual");
      return alert(invalid.message);
    }

    try {
      const newSet = {
        id: uuidv4(),
        title: title.trim(),
        type: "quiz",
        questionCount: questions.length,
        questions,
        createdAt: new Date().toISOString(),
      };
      const existing = JSON.parse(localStorage.getItem("quiz_sets") || "[]");
      localStorage.setItem("quiz_sets", JSON.stringify([newSet, ...existing]));
      alert("Quiz created successfully!");
      onSuccess?.(newSet.id);
      resetAllData();
    } catch {
      alert("Failed to save quiz.");
    }
  };

  const activeDraftCount = drafts.filter((d) => d.reviewStatus !== "rejected").length;
  const modeBtnClass = (active: boolean) =>
    `flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md transition-all cursor-pointer ${
      active ? "bg-white shadow-sm" : "text-gray-500 hover:text-gray-700"
    }`;

  return (
    <div className="w-full bg-white rounded-[20px] shadow-xl border border-gray-200 flex overflow-hidden min-h-[750px] font-['Poppins',sans-serif]">
      <QuestionSidebar
        questions={questions}
        activeQuestionId={mode === "manual" ? activeQuestionId : ""}
        showErrors={showErrors}
        page={sidebarPage}
        onPageChange={setSidebarPage}
        onSelect={selectQuestion}
        onAdd={addNewQuestion}
        onDuplicate={duplicateQuestion}
        onDelete={deleteQuestion}
      />

      <div className="flex-1 flex flex-col bg-white overflow-y-auto">
        <div className="p-8 flex flex-col items-center w-full">
          <div className="w-full max-w-4xl space-y-8 pb-10">
            <div className="space-y-2">
              <Label className="text-lg font-bold text-gray-800">
                Quiz Title <span style={{ color: "red" }}>*</span>
              </Label>
              <Input
                data-testid="quiz-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter a title for your quiz..."
                className={`h-14 text-lg px-4 rounded-xl border-gray-200 focus:border-[#545ae8] focus:ring-0 ${
                  showErrors && !title.trim() ? "border-red-500 ring-1 ring-red-500" : ""
                }`}
              />
            </div>

            <div className="flex bg-gray-100 p-1 rounded-lg w-fit">
              <button data-testid="quiz-mode-manual-btn" onClick={() => setMode("manual")} className={modeBtnClass(mode === "manual")} style={mode === "manual" ? { color: QUIZ_COLOR } : {}}>
                <PenLine className="w-4 h-4" /> Manual
              </button>
              <button data-testid="quiz-mode-ai-btn" onClick={() => setMode("ai")} className={modeBtnClass(mode === "ai")} style={mode === "ai" ? { color: QUIZ_COLOR } : {}}>
                {generation.isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Generate with AI
                {activeDraftCount > 0 && (
                  <span className="ml-1 rounded-full px-2 text-xs text-white" style={{ backgroundColor: QUIZ_COLOR }}>
                    {activeDraftCount}
                  </span>
                )}
              </button>
            </div>

            {mode === "manual" ? (
              <QuestionEditor question={activeQuestion} onChange={updateActiveQuestion} showErrors={showErrors} />
            ) : (
              <>
                <AIGeneratePanel form={aiForm} onFormChange={setAiForm} generation={generation} onGenerate={handleGenerate} />
                <AIDraftReview draftState={draftState} onMergeAccepted={handleMergeAccepted} disabled={generation.isLoading} />
              </>
            )}

            <div className="pt-10">
              <Button
                data-testid="quiz-save-btn"
                onClick={handleSave}
                disabled={generation.isLoading}
                className="h-[60px] w-[60%] mx-auto block rounded-[12px] cursor-pointer"
                style={{ backgroundColor: QUIZ_COLOR }}
              >
                Create Quiz
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
