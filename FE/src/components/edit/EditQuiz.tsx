import React, { useState, useEffect } from "react";
import { v4 as uuidv4 } from "uuid";
import { AlertCircle, AlertTriangle, Loader2, Save, Trash2, Undo2 } from "lucide-react";
import { Button } from "../ui/button";
import { Alert, AlertDescription } from "../ui/alert";
import QuestionSidebar from "../create/quiz/QuestionSidebar";
import QuestionEditor from "../create/quiz/QuestionEditor";
import QuizTitleField from "../create/quiz/QuizTitleField";
import { createEmptyQuestion, findFirstInvalidQuestion } from "../create/quiz/quizMappers";
import { Question, QUESTIONS_PER_PAGE, QUIZ_COLOR } from "../create/quiz/quiz.types";
import VisibilityToggle from "../shared/VisibilityToggle";
import { useEditableQuiz } from "./useEditableQuiz";

interface EditQuizProps {
  contentId: string;
  onBack: () => void;
  onSuccess: () => void;
  /** Called after the quiz was deleted; defaults to `onSuccess`. */
  onDeleted?: () => void;
  /** Ref filled with a function the parent calls to check for unsaved data. */
  onCheckUnsavedRef?: React.MutableRefObject<(() => boolean) | null>;
}

/** Returns the 1-based sidebar page that contains the given question index. */
const pageOf = (index: number) => Math.floor(index / QUESTIONS_PER_PAGE) + 1;

/**
 * Quiz editor backed by the Content Service: loads the quiz via GET /content/quiz/:id,
 * saves via PUT /content/quiz/:id and deletes via DELETE /content/:id.
 * Questions are single-choice MCQs (exactly one correct option).
 */
export default function EditQuiz({ contentId, onBack, onSuccess, onDeleted, onCheckUnsavedRef }: EditQuizProps) {
  const quiz = useEditableQuiz(contentId);
  const { title, setTitle, isPublic, setIsPublic, questions, setQuestions, hasUnsavedChanges, isSaving } = quiz;
  const [activeQuestionId, setActiveQuestionId] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [sidebarPage, setSidebarPage] = useState(1);

  const activeQuestion = questions.find((q) => q.id === activeQuestionId) || questions[0];
  const totalPages = Math.ceil(questions.length / QUESTIONS_PER_PAGE);

  // Register the unsaved-changes check with the parent
  useEffect(() => {
    if (onCheckUnsavedRef) onCheckUnsavedRef.current = hasUnsavedChanges;
    return () => {
      if (onCheckUnsavedRef) onCheckUnsavedRef.current = null;
    };
  }, [hasUnsavedChanges, onCheckUnsavedRef]);

  // Prevent accidental browser tab close while edits are pending
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges()) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    if (sidebarPage > totalPages && totalPages > 0) setSidebarPage(totalPages);
  }, [totalPages, sidebarPage]);

  // --- QUESTION LIST HANDLERS ---
  const appendQuestion = (q: Question) => {
    setQuestions((prev) => [...prev, q]);
    setActiveQuestionId(q.id);
    setSidebarPage(pageOf(questions.length));
  };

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

  // --- ACTIONS ---
  /** Validates the quiz, then persists it through the backend. */
  const handleSave = async () => {
    if (isSaving) return;
    setShowErrors(true);
    if (!title.trim()) return alert("Please enter a quiz title.");

    // 1. Jump to the first invalid question, if any
    const invalid = findFirstInvalidQuestion(questions);
    if (invalid) {
      setActiveQuestionId(questions[invalid.index].id);
      setSidebarPage(pageOf(invalid.index));
      return alert(invalid.message);
    }

    // 2. Save and leave the editor on success
    if (await quiz.save()) {
      alert("Quiz changes saved successfully!");
      onSuccess();
    }
  };

  /** Confirms and deletes the quiz, then navigates back. */
  const handleDelete = async () => {
    if (isSaving) return;
    if (!window.confirm("Are you sure you want to delete this quiz? This cannot be undone.")) return;
    if (await quiz.remove()) (onDeleted ?? onSuccess)();
  };

  /** Navigates back, asking for confirmation when there are unsaved edits. */
  const handleBack = () => {
    if (hasUnsavedChanges() && !window.confirm("You have unsaved changes. Are you sure you want to discard them?")) return;
    onBack();
  };

  if (quiz.isLoading) return <div className="p-10 text-center" data-testid="edit-quiz-loading">Loading quiz...</div>;

  if (quiz.loadError) {
    return (
      <div className="p-10 flex flex-col items-center gap-4" data-testid="edit-quiz-load-error">
        <Alert variant="destructive" className="max-w-xl">
          <AlertCircle />
          <AlertDescription>{quiz.loadError}</AlertDescription>
        </Alert>
        <div className="flex gap-3">
          <Button variant="outline" onClick={onBack} data-testid="edit-quiz-back-btn">
            <Undo2 className="w-4 h-4 mr-2" /> Back
          </Button>
          <Button onClick={() => void quiz.reload()} data-testid="edit-quiz-retry-btn">Retry</Button>
        </div>
      </div>
    );
  }

  if (!activeQuestion) return null;

  return (
    <div className="w-full bg-white rounded-[20px] shadow-xl border border-gray-200 flex overflow-hidden min-h-[750px] font-['Poppins',sans-serif]">
      <QuestionSidebar
        questions={questions}
        activeQuestionId={activeQuestion.id}
        showErrors={showErrors}
        page={sidebarPage}
        onPageChange={setSidebarPage}
        onSelect={setActiveQuestionId}
        onAdd={() => appendQuestion(createEmptyQuestion())}
        onDuplicate={duplicateQuestion}
        onDelete={deleteQuestion}
      />

      <div className="flex-1 flex flex-col bg-white overflow-y-auto" style={{ minWidth: 0, flex: 1 }}>
        <div className="p-8 flex flex-col items-center w-full">
          <div className="w-full max-w-4xl space-y-8 pb-10">
            <QuizTitleField value={title} onChange={setTitle} showErrors={showErrors} disabled={isSaving} />
            <VisibilityToggle checked={isPublic} onChange={setIsPublic} courseId={quiz.courseId} disabled={isSaving} testIdPrefix="quiz" />
            <div className="border-t border-gray-100 my-6"></div>
            <QuestionEditor question={activeQuestion} onChange={updateActiveQuestion} showErrors={showErrors} />

            {quiz.saveError && (
              <Alert variant="destructive" data-testid="edit-quiz-save-error">
                <AlertCircle />
                <AlertDescription>{quiz.saveError}</AlertDescription>
              </Alert>
            )}

            <div className="pt-10 flex justify-between items-center">
              <Button
                variant="destructive"
                onClick={() => void handleDelete()}
                disabled={isSaving}
                className="h-[60px] px-6 rounded-[12px] bg-red-100 text-red-600 border border-red-200 hover:bg-red-200 cursor-pointer"
                data-testid="edit-quiz-delete-btn"
              >
                <Trash2 className="w-5 h-5 mr-2" /> Delete Quiz
              </Button>

              <div className="flex gap-4 items-center">
                {hasUnsavedChanges() && (
                  <span className="text-amber-500 flex items-center font-medium mr-2 animate-pulse" data-testid="edit-quiz-unsaved">
                    <AlertTriangle className="w-5 h-5 mr-1" /> Unsaved Changes
                  </span>
                )}
                <Button variant="outline" onClick={handleBack} disabled={isSaving} className="h-[60px] px-8 rounded-[12px] cursor-pointer" data-testid="edit-quiz-back-btn">
                  <Undo2 className="w-5 h-5 mr-2" /> Back
                </Button>
                <Button
                  onClick={() => void handleSave()}
                  disabled={isSaving}
                  className="h-[60px] px-8 rounded-[12px] text-white cursor-pointer font-bold shadow-md"
                  style={{ backgroundColor: QUIZ_COLOR }}
                  data-testid="edit-quiz-save-btn"
                >
                  {isSaving ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Save className="w-5 h-5 mr-2" />}
                  {isSaving ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
