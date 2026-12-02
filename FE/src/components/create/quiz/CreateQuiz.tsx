import React, { useState, useEffect, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";
import { Button } from "../../ui/button";
import { AlertCircle, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "../../ui/alert";
import { contentApi } from "../../../services/contentApi";
import QuestionSidebar from "./QuestionSidebar";
import QuestionEditor from "./QuestionEditor";
import AIGeneratePanel, { AIGenerateForm } from "./AIGeneratePanel";
import AIDraftReview from "./AIDraftReview";
import EditorModeToggle, { EditorMode } from "./EditorModeToggle";
import QuizTitleField from "./QuizTitleField";
import { useAIQuizGeneration } from "./useAIQuizGeneration";
import { useDraftQuestions } from "./useDraftQuestions";
import { createEmptyQuestion, findFirstInvalidQuestion, mergeAcceptedQuestions } from "./quizMappers";
import { mapQuestionsToQuizPayload, toErrorMessage } from "./quizApiMappers";
import VisibilityToggle, { useCreateVisibility } from "../../shared/VisibilityToggle";
import { Question, QUESTIONS_PER_PAGE, QUIZ_COLOR } from "./quiz.types";

interface QuizProps {
  onBack: () => void;
  onCheckUnsavedDataRef: React.MutableRefObject<(() => boolean) | null> | null;
  onResetDataRef: React.MutableRefObject<(() => void) | null> | null;
  onSuccess?: (contentId: string) => void;
  /** Optional course the new quiz is attached to. */
  courseId?: string;
}

const DEFAULT_AI_FORM: AIGenerateForm = { sourceText: "", numberOfQuestions: 5, difficulty: "NORMAL" };

/** Returns the 1-based sidebar page that contains the given question index. */
const pageOf = (index: number) => Math.floor(index / QUESTIONS_PER_PAGE) + 1;

/**
 * Quiz creation container. Owns the quiz state and orchestrates manual editing,
 * AI generation and the human-in-the-loop draft merge, then persists the quiz
 * through POST /content/quiz.
 */
export default function CreateQuiz({ onCheckUnsavedDataRef, onResetDataRef, onSuccess, courseId }: QuizProps) {
  const [isPublic, setIsPublic] = useCreateVisibility(courseId);
  const [title, setTitle] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [questions, setQuestions] = useState<Question[]>(() => [createEmptyQuestion()]);
  const [activeQuestionId, setActiveQuestionId] = useState<string>(() => questions[0].id);
  const [sidebarPage, setSidebarPage] = useState(1);
  const [mode, setMode] = useState<EditorMode>("manual");
  const [aiForm, setAiForm] = useState<AIGenerateForm>(DEFAULT_AI_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const generation = useAIQuizGeneration();
  const draftState = useDraftQuestions();
  const { addGenerated, takeAccepted, clearDrafts, drafts } = draftState;
  const { reset: resetGeneration } = generation;

  const activeQuestion = questions.find((q) => q.id === activeQuestionId) || questions[0];
  const totalPages = Math.ceil(questions.length / QUESTIONS_PER_PAGE);

  const resetAllData = useCallback(() => {
    setIsPublic(false);
    const fresh = createEmptyQuestion();
    setQuestions([fresh]);
    setActiveQuestionId(fresh.id);
    setTitle("");
    setShowErrors(false);
    setSidebarPage(1);
    setMode("manual");
    setAiForm(DEFAULT_AI_FORM);
    setSaveError(null);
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

  // --- SAVE ---
  /**
   * Validates title and questions, then creates the quiz in the backend.
   * Temporary client UUIDs are stripped (no persisted IDs) so every row is inserted.
   * On success the backend-generated quiz ID is passed to `onSuccess`.
   */
  const handleSave = async () => {
    if (isSaving) return;
    setShowErrors(true);
    setSaveError(null);
    if (!title.trim()) return alert("Please enter a quiz title.");

    // 1. Client-side validation: jump to the first invalid question
    const invalid = findFirstInvalidQuestion(questions);
    if (invalid) {
      setActiveQuestionId(questions[invalid.index].id);
      setSidebarPage(pageOf(invalid.index));
      setMode("manual");
      return alert(invalid.message);
    }

    // 2. Persist through the Content Service and hand the real ID to the parent
    setIsSaving(true);
    try {
      const createdQuiz = await contentApi.createQuiz(mapQuestionsToQuizPayload({ title, courseId: courseId || undefined, isPublic }, questions));
      alert("Quiz created successfully!");
      resetAllData();
      onSuccess?.(createdQuiz.id);
    } catch (err) {
      console.error("Failed to create quiz", err);
      setSaveError(toErrorMessage(err, "Failed to save quiz. Please try again."));
    } finally {
      setIsSaving(false);
    }
  };

  const activeDraftCount = drafts.filter((d) => d.reviewStatus !== "rejected").length;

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

      <div className="flex-1 flex flex-col bg-white overflow-y-auto" style={{ minWidth: 0, flex: 1 }}>
        <div className="p-8 flex flex-col items-center w-full">
          <div className="w-full max-w-4xl space-y-8 pb-10">
            <QuizTitleField value={title} onChange={setTitle} showErrors={showErrors} disabled={isSaving} />
            <VisibilityToggle checked={isPublic} onChange={setIsPublic} courseId={courseId} disabled={isSaving} testIdPrefix="quiz" />
            <EditorModeToggle mode={mode} onChange={setMode} isGenerating={generation.isLoading} draftCount={activeDraftCount} />

            {mode === "manual" ? (
              <QuestionEditor question={activeQuestion} onChange={updateActiveQuestion} showErrors={showErrors} />
            ) : (
              <>
                <AIGeneratePanel form={aiForm} onFormChange={setAiForm} generation={generation} onGenerate={handleGenerate} />
                <AIDraftReview draftState={draftState} onMergeAccepted={handleMergeAccepted} disabled={generation.isLoading} />
              </>
            )}

            <div className="pt-10 space-y-4">
              {saveError && (
                <Alert variant="destructive" data-testid="quiz-save-error">
                  <AlertCircle />
                  <AlertDescription>{saveError}</AlertDescription>
                </Alert>
              )}
              <Button
                data-testid="quiz-save-btn"
                onClick={() => void handleSave()}
                disabled={generation.isLoading || isSaving}
                className="h-[60px] w-[60%] mx-auto flex items-center justify-center rounded-[12px] cursor-pointer"
                style={{ backgroundColor: QUIZ_COLOR }}
              >
                {isSaving ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Saving...</> : "Create Quiz"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
