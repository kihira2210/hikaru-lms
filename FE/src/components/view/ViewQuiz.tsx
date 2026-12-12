import React, { useState, useEffect, useMemo } from "react";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { AlertCircle, Check, Undo2, ChevronLeft, ChevronRight } from "lucide-react";
import { Alert, AlertDescription } from "../ui/alert";
import NavigationHeader from "../shared/NavigationHeader";
import RelatedStudyMaterial, { StudyItem, openFromAttempt } from "../shared/RelatedStudyMaterial";
import { RecommendedMaterial } from "../../services/apiClient";
import EditContentButton from "../shared/EditContentButton";
import BackButton from "../shared/BackButton";
import { canEditContent } from "../../services/permissions";
import QuizNavigationPanel, { isAnswered } from "./quiz-analysis/QuizNavigationPanel";
import AttemptAnalysisPanel from "./quiz-analysis/AttemptAnalysisPanel";
import QuizResultSummary from "./quiz-analysis/QuizResultSummary";
import QuizOptionList from "./quiz-analysis/QuizOptionList";
import { useQuizSubmission, type UserAnswers } from "./quiz-analysis/useQuizSubmission";
import { useQuizLoader } from "./quiz-analysis/useQuizLoader";
import { useAttemptAnalysis } from "./quiz-analysis/useAttemptAnalysis";
import { MATERIAL_ROUTES, toStudyItems } from "./quiz-analysis/analysisMappers";

interface ViewQuizProps {
  contentId: string;
  onBack: () => void;
  /** Opens the full-screen quiz editor (EditQuiz); shown only to users allowed to edit. */
  onEdit?: (id: string) => void;
  /** Selects the admin or learner navigation menu (defaults to admin). */
  isAdmin?: boolean;
}

const QUIZ_COLOR = "#007BFF";

/** Static study links shown before an AI diagnosis is available. */
const DEFAULT_STUDY_ITEMS: StudyItem[] = [
  { label: "MDN: JavaScript Data Structures", href: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Data_structures" },
  { label: "MDN Web Docs: Data Types", href: "https://developer.mozilla.org" },
];

/**
 * Quiz-taking and result view backed by the Content Service. Answers are graded by the
 * backend (POST /content/:id/attempt) and the persisted attempt can then be diagnosed
 * by the AI advisor, which recommends review materials.
 */
export default function ViewQuiz({ contentId, onBack, onEdit, onNavigate, onSignOut, currentUser, isAdmin = true }: ViewQuizProps & any) {
  const { quiz, isLoading, error: loadError, reload } = useQuizLoader(contentId);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [userAnswers, setUserAnswers] = useState<UserAnswers>({});
  const questions = useMemo(() => quiz?.questions ?? [], [quiz]);

  const submission = useQuizSubmission(contentId, questions, userAnswers);
  const analysis = useAttemptAnalysis(submission.attemptId);
  const { submitted, results, score, isSubmitting } = submission;

  /** Selects one option per question (single-choice); clicking the selection again clears it. */
  const handleSelectAnswer = (questionId: string, answerId: string) => {
    if (submitted || isSubmitting) return;
    setUserAnswers((prev) => {
      const next = { ...prev };
      if (next[questionId] === answerId) delete next[questionId];
      else next[questionId] = answerId;
      return next;
    });
  };

  // Start fresh whenever another quiz is opened
  useEffect(() => {
    setUserAnswers({});
    setCurrentIndex(0);
  }, [contentId]);

  /** Clears only the selection of the question currently on screen (other answers are kept). */
  const handleResetCurrent = (questionId: string | undefined) => {
    if (!questionId || submitted || isSubmitting) return;
    setUserAnswers((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  };

  /** After submission: clears every answer, the attempt and any AI diagnosis so the quiz can be retaken. */
  const handleRetake = () => {
    setUserAnswers({});
    setCurrentIndex(0);
    submission.reset();
    analysis.reset();
  };

  /** Opens a recommended material; its "Back" returns to this attempt's result screen. */
  const openMaterial = (material: RecommendedMaterial) => {
    const attemptId = submission.attemptId;
    onNavigate?.(MATERIAL_ROUTES[material.kind], attemptId ? openFromAttempt(material.id, String(attemptId)) : material.id);
  };

  const studyItems = useMemo(
    () => (analysis.result ? toStudyItems(analysis.result.knowledge_gaps, openMaterial) : DEFAULT_STUDY_ITEMS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [analysis.result]
  );

  if (isLoading) return <div className="p-10 text-center" data-testid="quiz-loading">Loading...</div>;
  if (loadError || !quiz) {
    return (
      <div className="p-10 flex flex-col items-center gap-4" data-testid="quiz-load-error">
        <Alert variant="destructive" className="max-w-xl">
          <AlertCircle />
          <AlertDescription>{loadError ?? "Quiz not found."}</AlertDescription>
        </Alert>
        <div className="flex gap-3">
          <Button variant="outline" onClick={onBack} data-testid="quiz-back-btn">Back</Button>
          <Button onClick={() => void reload()} data-testid="quiz-retry-btn">Retry</Button>
        </div>
      </div>
    );
  }

  const activeQuestion = questions[currentIndex] ?? questions[0];
  const answeredCount = questions.filter((q) => isAnswered(userAnswers[q.id])).length;
  // Progress reflects answered questions only (navigation alone never advances it)
  const progressPercent = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;
  const allAnswered = answeredCount === questions.length;
  const goTo = (index: number) => setCurrentIndex(Math.min(questions.length - 1, Math.max(0, index)));

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans">
      <NavigationHeader
        onNavigate={onNavigate ?? (() => {})}
        onSignOut={onSignOut ?? (() => {})}
        currentPage={"view-quiz"}
        currentUser={currentUser ?? { name: "Anonymous" }}
        isAdmin={isAdmin}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] w-full flex items-center justify-between gap-4" style={{ paddingTop: 28 }}>
        <BackButton onClick={onBack} testId="quiz-view-back-btn" />
        {onEdit && canEditContent(quiz) && (
          <EditContentButton onClick={() => onEdit(quiz.id)} label="Edit Quiz" testId="quiz-edit-button" />
        )}
      </div>

      <div className="flex-1 max-w-[1680px] mx-auto px-[120px] w-full grid grid-cols-1 md:grid-cols-[1fr,320px] gap-8" style={{ paddingTop: 32, paddingBottom: 32 }}>
        <main className="flex-1 rounded-[8px] shadow-sm p-6 bg-white border border-[#DDDDDD]">
          <div className="rounded-md p-4 bg-[#F5F5F5] -mt-6 -ml-6 -mr-6 mb-6 border border-[#DDDDDD]">
            <div className="mb-4">
              <Label className="text-[26px] font-semibold text-gray-800">{quiz.title}</Label>
              <div className="text-sm text-gray-500">{quiz.description}</div>
              <div className="mt-3">
                <div className="flex items-center justify-between text-sm text-gray-600">
                  <div>Question {currentIndex + 1} / {questions.length}</div>
                  <div>Progress: {progressPercent}% • Answered {answeredCount}/{questions.length}</div>
                </div>
                <div className="w-full bg-gray-100 h-2 rounded mt-2 overflow-hidden">
                  <div className="h-full transition-all" style={{ backgroundColor: QUIZ_COLOR, width: `${progressPercent}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-100 my-4"></div>

          <div className="space-y-4">
            <div>
              <Label className="text-gray-600 font-medium">Question</Label>
              <div className="mt-2 text-[19px] font-medium text-gray-900">{activeQuestion?.text}</div>
              <div className="text-sm text-gray-500 mt-2">Single choice - choose one</div>
            </div>

            {activeQuestion && (
              <QuizOptionList
                question={activeQuestion}
                selectedOptionId={userAnswers[activeQuestion.id]}
                result={results?.perQuestion[activeQuestion.id]}
                onSelect={(optionId) => handleSelectAnswer(activeQuestion.id, optionId)}
              />
            )}

            <div className="flex items-center justify-between pt-4">
              <div className="flex items-center gap-2">
                <Button disabled={currentIndex === 0} onClick={() => goTo(currentIndex - 1)} data-testid="quiz-prev-btn">
                  <ChevronLeft className="w-4 h-4 mr-2" /> Prev
                </Button>
                <Button disabled={currentIndex === questions.length - 1} onClick={() => goTo(currentIndex + 1)} data-testid="quiz-next-btn">
                  Next <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </div>

              <div className="flex items-center gap-2">
                {submitted ? (
                  <Button variant="ghost" onClick={handleRetake} disabled={isSubmitting} data-testid="quiz-retake-btn">
                    <Undo2 className="w-4 h-4 mr-2" /> Retake
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    onClick={() => handleResetCurrent(activeQuestion?.id)}
                    disabled={isSubmitting || !activeQuestion || !isAnswered(userAnswers[activeQuestion.id])}
                    title="Clear the answer of this question"
                    data-testid="quiz-reset-btn"
                  >
                    <Undo2 className="w-4 h-4 mr-2" /> Reset
                  </Button>
                )}
                <Button
                  onClick={() => void submission.submit()}
                  disabled={!allAnswered || isSubmitting || submitted || questions.length === 0}
                  className="bg-[#49bbbd] text-white hover:bg-[#3a9a9c] relative overflow-hidden"
                  data-testid="quiz-submit-btn"
                >
                  {isSubmitting ? (
                    <>
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-30 animate-shimmer"></div>
                      <div className="flex items-center">
                        <div className="w-4 h-4 mr-2 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Submitting...
                      </div>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" /> Submit
                    </>
                  )}
                </Button>
              </div>
            </div>

            {submission.submitError && (
              <Alert variant="destructive" data-testid="quiz-submit-error">
                <AlertCircle />
                <AlertDescription>{submission.submitError}</AlertDescription>
              </Alert>
            )}

            {submitted && score !== null && results && activeQuestion && (
              <>
                <QuizResultSummary
                  score={score}
                  totalQuestions={results.total}
                  activeQuestion={activeQuestion}
                  activeResult={results.perQuestion[activeQuestion.id]}
                />
                <AttemptAnalysisPanel
                  analysis={analysis}
                  attemptId={submission.attemptId}
                  hasMistakes={score < results.total}
                  onOpenMaterial={openMaterial}
                />
              </>
            )}
          </div>
        </main>

        <aside className="hidden md:block">
          <div className="space-y-6">
            <QuizNavigationPanel questions={questions} userAnswers={userAnswers} currentIndex={currentIndex} onJump={goTo} />
            <RelatedStudyMaterial
              items={studyItems}
              title={analysis.result ? "Recommended for you" : "Related Study Material"}
              isLoading={analysis.isLoading}
              emptyText="No course materials matched your knowledge gaps."
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
