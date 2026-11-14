import React, { useState, useEffect, useMemo } from "react";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { Check, X, Undo2, ChevronLeft, ChevronRight } from "lucide-react";
import NavigationHeader from "../shared/NavigationHeader";
import RelatedStudyMaterial, { StudyItem } from "../shared/RelatedStudyMaterial";
import { RecommendedMaterial } from "../../services/apiClient";
import QuizNavigationPanel, { isAnswered } from "./quiz-analysis/QuizNavigationPanel";
import AttemptAnalysisPanel from "./quiz-analysis/AttemptAnalysisPanel";
import QuizResultSummary from "./quiz-analysis/QuizResultSummary";
import { useQuizSubmission } from "./quiz-analysis/useQuizSubmission";
import { useAttemptAnalysis } from "./quiz-analysis/useAttemptAnalysis";
import { MATERIAL_ROUTES, toStudyItems } from "./quiz-analysis/analysisMappers";

interface ViewQuizProps {
  contentId: string;
  onBack: () => void;
  onEdit: (id: string) => void;
}

const QUIZ_COLOR = "#007BFF";

/** Static study links shown before an AI diagnosis is available. */
const DEFAULT_STUDY_ITEMS: StudyItem[] = [
  { label: "Variable Declaration Guide (PDF)", href: "/files/L%E1%BB%97%20tr%C3%ACnh%203.5%20n%C4%83m%20KHMT%20(1).pdf" },
  { label: "MDN Web Docs: Data Types", href: "https://developer.mozilla.org" },
];

/**
 * Quiz-taking and result view. After submission the attempt is persisted so the learner
 * can request an AI diagnosis of their mistakes with recommended review materials.
 */
export default function ViewQuiz({ contentId, onBack, onNavigate, onSignOut, currentUser }: ViewQuizProps & any) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [quiz, setQuiz] = useState<any | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string | string[]>>({});

  const submission = useQuizSubmission(quiz, userAnswers);
  const analysis = useAttemptAnalysis(submission.attemptId);
  const { submitted, results, score, isSubmitting } = submission;

  /** Toggles an option; multiple-choice questions keep a set, single-choice keeps one value. */
  const handleSelectAnswer = (questionId: string, answerId: string) => {
    if (submitted) return;
    setUserAnswers((prev) => {
      const q = quiz?.questions?.find((x: any) => x.id === questionId);
      const existing = prev[questionId];
      const next = { ...prev } as Record<string, any>;
      if (q?.isMultipleChoice) {
        const current = Array.isArray(existing) ? [...existing] : [];
        const idx = current.indexOf(answerId);
        if (idx >= 0) current.splice(idx, 1);
        else current.push(answerId);
        next[questionId] = current;
      } else if (existing === answerId) {
        delete next[questionId];
      } else {
        next[questionId] = answerId;
      }
      return next;
    });
  };

  /** Clears answers, the submission and any AI diagnosis so the quiz can be retaken. */
  const handleReset = () => {
    setUserAnswers({});
    setCurrentIndex(0);
    submission.reset();
    analysis.reset();
  };

  /** Opens a recommended material in its matching viewer. */
  const openMaterial = (material: RecommendedMaterial) => onNavigate?.(MATERIAL_ROUTES[material.kind], material.id);

  useEffect(() => {
    const data = localStorage.getItem("quiz_sets");
    if (!data) return;
    try {
      const target = JSON.parse(data).find((s: any) => s.id === contentId);
      if (target) setQuiz(target);
      else onBack();
    } catch {
      onBack();
    }
  }, [contentId, onBack]);

  const studyItems = useMemo(
    () => (analysis.result ? toStudyItems(analysis.result.knowledge_gaps, openMaterial) : DEFAULT_STUDY_ITEMS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [analysis.result]
  );

  if (!quiz) return <div className="p-10 text-center">Loading...</div>;

  const questions = quiz.questions || [];
  const activeQuestion = questions[currentIndex] ?? questions[0];
  const answeredCount = questions.filter((q: any) => isAnswered(userAnswers[q.id])).length;
  const progressPercent = Math.round(((currentIndex + 1) / Math.max(1, questions.length)) * 100);
  const allAnswered = answeredCount === questions.length;
  const goTo = (index: number) => setCurrentIndex(Math.min(questions.length - 1, Math.max(0, index)));

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans">
      <NavigationHeader
        onNavigate={onNavigate ?? (() => {})}
        onSignOut={onSignOut ?? (() => {})}
        currentPage={"view-quiz"}
        currentUser={currentUser ?? { name: "Anonymous" }}
        isAdmin={true}
      />

      <div className="max-w-[1200px] mx-auto w-full px-8 pt-8">
        <Button
          onClick={onBack}
          variant="outline"
          className="h-[50px] px-8 rounded-[12px] border-gray-400 text-gray-600 hover:bg-gray-100 cursor-pointer"
        >
          <Undo2 className="w-5 h-5 mr-2" /> Back to Course
        </Button>
      </div>

      <div className="flex-1 p-8 max-w-[1200px] mx-auto w-full grid grid-cols-1 md:grid-cols-[1fr,320px] gap-8">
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
              <div className="text-sm text-gray-500 mt-2">{activeQuestion?.isMultipleChoice ? "Multiple choice - select all that apply" : "Single choice - choose one"}</div>
            </div>

            <div className="space-y-3">
              {activeQuestion?.answers.map((ans: any, idx: number) => {
                const ua = userAnswers[activeQuestion.id];
                const selected = Array.isArray(ua) ? ua.includes(ans.id) : ua === ans.id;
                const correct = !!ans.isCorrect;
                const wrongSelected = submitted && selected && !correct;
                const showCorrect = submitted && correct;
                return (
                  <button
                    key={ans.id}
                    onClick={() => handleSelectAnswer(activeQuestion.id, ans.id)}
                    className={`w-full text-left px-4 py-3 rounded-[8px] border transition-transform duration-150 transform flex items-center gap-4 ${wrongSelected ? "bg-red-50 border-red-400 text-red-800 shadow-sm -translate-y-0.5" : showCorrect ? "bg-[#E6F0FF] border-[#007BFF] text-gray-900 shadow-sm" : selected ? "bg-green-50 border-green-500 text-green-800 shadow-md scale-[1.01]" : "bg-white text-gray-900 border-[#DDDDDD] hover:bg-[#F5F5F5] hover:shadow-sm hover:-translate-y-0.5"}`}
                    data-testid={`quiz-option-${idx}`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold border ${selected ? "bg-white text-[#007BFF] border-[#007BFF]" : "bg-gray-100 text-gray-700 border-gray-200"}`}>{String.fromCharCode(65 + idx)}</div>
                    <div className="flex-1 text-sm md:text-base">{ans.text}</div>
                    <div className="ml-2">
                      {showCorrect && <Check className="w-5 h-5 text-[#007BFF]" />}
                      {wrongSelected && <X className="w-5 h-5 text-red-600" />}
                    </div>
                  </button>
                );
              })}
            </div>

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
                <Button variant="ghost" onClick={handleReset} disabled={isSubmitting} data-testid="quiz-reset-btn">
                  <Undo2 className="w-4 h-4 mr-2" /> Reset
                </Button>
                <Button
                  onClick={() => void submission.submit()}
                  disabled={!allAnswered || isSubmitting || submitted}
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

            {submitted && score !== null && (
              <>
                <QuizResultSummary
                  score={score}
                  totalQuestions={questions.length}
                  activeQuestion={activeQuestion}
                  activeResult={results?.perQuestion[activeQuestion.id]}
                />
                <AttemptAnalysisPanel
                  analysis={analysis}
                  persistStatus={submission.persistStatus}
                  hasMistakes={score < questions.length}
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
