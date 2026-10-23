import React, { useState, useEffect } from "react";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import {
  Check,
  X,
  Undo2,
  Edit,
  ChevronsLeft,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
} from "lucide-react";

interface ViewQuizProps {
  contentId: string;
  onBack: () => void;
  onEdit: (id: string) => void;
}

import NavigationHeader from "../shared/NavigationHeader";
import ContentProgress from "../shared/ContentProgress";
import RelatedStudyMaterial from "../shared/RelatedStudyMaterial";
import { computeQuizResults } from "../../utils/quizScoring";

const QUIZ_COLOR = "#007BFF";
const QUESTIONS_PER_PAGE = 6;

export default function ViewQuiz({ contentId, onBack, onEdit, onNavigate, onSignOut, currentUser }: ViewQuizProps & any) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [quiz, setQuiz] = useState<any | null>(null);
  const [activeQuestionId, setActiveQuestionId] = useState<string>("");
  const [sidebarPage, setSidebarPage] = useState(1);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string | string[]>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSelectAnswer = (questionId: string, answerId: string) => {
    setUserAnswers((prev) => {
      const q = quiz?.questions?.find((x: any) => x.id === questionId);
      const existing = prev[questionId];
      let newState = { ...prev } as Record<string, any>;
      // If this question is multiple choice, treat answer list as a set
      if (q?.isMultipleChoice) {
        const current = Array.isArray(existing) ? [...existing] : [];
        const idx = current.indexOf(answerId);
        if (idx >= 0) current.splice(idx, 1);
        else current.push(answerId);
        newState[questionId] = current;
      } else {
        // Single choice (toggle deselect if same)
        if (existing === answerId) {
          delete newState[questionId];
        } else {
          newState[questionId] = answerId;
        }
      }
      console.debug("handleSelectAnswer newState", { questionId, selection: newState[questionId] });
      return newState;
    });
  };

  const handleSubmit = () => {
    setIsSubmitting(true);
    
    // Animate for 1.5 seconds before showing results
    setTimeout(() => {
      setSubmitted(true);
      setIsSubmitting(false);
      
      // try compute score if possible
      try {
        let correct = 0;
        const results = computeQuizResults(quiz, userAnswers);
        console.debug("Quiz results", results.perQuestion);
        setScore(results.correctCount);
        // persist progress as 100% for demo
        const existing = localStorage.getItem("quiz_sets");
        if (existing) {
          const parsed: any[] = JSON.parse(existing);
          const target = parsed.find((s) => s.id === quiz.id);
          if (target) {
            target.progress = 100;
            localStorage.setItem("quiz_sets", JSON.stringify(parsed));
          }
        }
      } catch (err) {
        console.error(err);
      }
    }, 1500);
  };

  const handleReset = () => {
    setUserAnswers({});
    setCurrentIndex(0);
    setSubmitted(false);
    setScore(null);
    setIsSubmitting(false);
  };

  useEffect(() => {
    const data = localStorage.getItem("quiz_sets");
    if (data) {
      try {
        const allSets = JSON.parse(data);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const target = allSets.find((s: any) => s.id === contentId);
        if (target) {
          setQuiz(target);
          if (target.questions.length > 0)
            setActiveQuestionId(target.questions[0].id);
        } else {
          onBack();
        }
      } catch (e) {
        onBack();
      }
    }
  }, [contentId, onBack]);

  useEffect(() => {
    if (!quiz) return;
    const q = quiz.questions?.[currentIndex];
    if (q) setActiveQuestionId(q.id);
  }, [currentIndex, quiz]);

  if (!quiz) return <div className="p-10 text-center">Loading...</div>;

  const questions = quiz.questions || [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const activeQuestion =
    questions.find((q: any) => q.id === activeQuestionId) || questions[0];

  // whether active question has had a per-question check (we show feedback only after final submit)
  const questionChecked = submitted;

  const activeUa = userAnswers[activeQuestion.id];
  const activeAnswered = Array.isArray(activeUa) ? activeUa.length > 0 : !!activeUa;

  // --- PAGINATION LOGIC ---
  const totalPages = Math.ceil(questions.length / QUESTIONS_PER_PAGE);

  const answeredCount = questions.reduce((sum: number, q: any) => {
    const ua = userAnswers[q.id];
    const ans = Array.isArray(ua) ? ua.length > 0 : !!ua;
    return sum + (ans ? 1 : 0);
  }, 0);

  const progressPercent = Math.round(((currentIndex + 1) / Math.max(1, questions.length)) * 100);
  const allAnswered = answeredCount === questions.length;

  // Helper render pagination (giống hệt Create/Edit)
  const renderPagination = () => {
    if (totalPages <= 1) return null;
    let pagesToRender: number[] = [];

    if (totalPages <= 4) {
      pagesToRender = Array.from({ length: totalPages }, (_, i) => i + 1);
    } else {
      let start = Math.max(1, sidebarPage - 1);
      let end = Math.min(totalPages, sidebarPage + 1);
      if (sidebarPage === 1) end = Math.min(totalPages, 3);
      else if (sidebarPage === totalPages) start = Math.max(1, totalPages - 2);
      for (let i = start; i <= end; i++) pagesToRender.push(i);
    }

    const showEllipsisStart = pagesToRender[0] > 1;
    const showEllipsisEnd =
      pagesToRender[pagesToRender.length - 1] < totalPages;

    return (
      <div className="flex items-center justify-center gap-1 w-full">
        <button
          onClick={() => setSidebarPage(1)}
          disabled={sidebarPage === 1}
          className="p-1 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>
        <button
          onClick={() => setSidebarPage((p) => Math.max(1, p - 1))}
          disabled={sidebarPage === 1}
          className="p-1 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        {showEllipsisStart && pagesToRender[0] > 2 && (
          <MoreHorizontal className="w-4 h-4 text-gray-400" />
        )}
        {pagesToRender.map((page) => (
          <button
            key={page}
            onClick={() => setSidebarPage(page)}
            className={`w-8 h-8 rounded-lg text-sm font-semibold transition-all ${
              sidebarPage === page
                ? "bg-[#007BFF] text-white shadow-md"
                : "text-gray-500 hover:bg-gray-100"
            }`}
            style={sidebarPage === page ? { backgroundColor: QUIZ_COLOR } : {}}
          >
            {page}
          </button>
        ))}
        {showEllipsisEnd &&
          totalPages - pagesToRender[pagesToRender.length - 1] > 1 && (
            <MoreHorizontal className="w-4 h-4 text-gray-400" />
          )}
        <button
          onClick={() => setSidebarPage((p) => Math.min(totalPages, p + 1))}
          disabled={sidebarPage === totalPages}
          className="p-1 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          onClick={() => setSidebarPage(totalPages)}
          disabled={sidebarPage === totalPages}
          className="p-1 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
      </div>
    );
  };

  const startIndex = (sidebarPage - 1) * QUESTIONS_PER_PAGE;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const currentSidebarQuestions = questions.slice(
    startIndex,
    startIndex + QUESTIONS_PER_PAGE
  );

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans">
      <NavigationHeader
        onNavigate={onNavigate ?? (() => {})}
        onSignOut={onSignOut ?? (() => {})}
        currentPage={"view-quiz"}
        currentUser={currentUser ?? { name: "Anonymous" }}
        isAdmin={true}
      />

      {/* Back to Course Button */}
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
                const wrongSelected = questionChecked && selected && !correct;
                const showCorrect = questionChecked && correct;
                const letter = String.fromCharCode(65 + idx); // A, B, C...
                return (
                  <button
                    key={ans.id}
                    onClick={() => handleSelectAnswer(activeQuestion.id, ans.id)}
                    className={`w-full text-left px-4 py-3 rounded-[8px] border transition-transform duration-150 transform flex items-center gap-4 ${wrongSelected ? "bg-red-50 border-red-400 text-red-800 shadow-sm -translate-y-0.5" : showCorrect ? "bg-[#E6F0FF] border-[#007BFF] text-gray-900 shadow-sm" : selected ? "bg-green-50 border-green-500 text-green-800 shadow-md scale-[1.01]" : "bg-white text-gray-900 border-[#DDDDDD] hover:bg-[#F5F5F5] hover:shadow-sm hover:-translate-y-0.5"}`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold border ${selected ? "bg-white text-[#007BFF] border-[#007BFF]" : "bg-gray-100 text-gray-700 border-gray-200"}`}>{letter}</div>
                    <div className="flex-1 text-sm md:text-base">{ans.text}</div>
                    <div className="ml-2">
                      {questionChecked && correct && (
                        <Check className="w-5 h-5 text-[#007BFF]" />
                      )}
                      {wrongSelected && (
                        <X className="w-5 h-5 text-red-600" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-4">
              <div className="flex items-center gap-2">
                <Button disabled={currentIndex === 0} onClick={() => { const newIndex = Math.max(0, currentIndex - 1); setCurrentIndex(newIndex); if (quiz && quiz.questions && quiz.questions[newIndex]) setActiveQuestionId(quiz.questions[newIndex].id); }}>
                  <ChevronLeft className="w-4 h-4 mr-2" /> Prev
                </Button>
                <Button disabled={currentIndex === questions.length - 1} onClick={() => { const newIndex = Math.min(questions.length - 1, currentIndex + 1); setCurrentIndex(newIndex); if (quiz && quiz.questions && quiz.questions[newIndex]) setActiveQuestionId(quiz.questions[newIndex].id); }}>
                  Next <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={handleReset} disabled={isSubmitting}>
                  <Undo2 className="w-4 h-4 mr-2" /> Reset
                </Button>
                <Button 
                  onClick={handleSubmit} 
                  disabled={!allAnswered || isSubmitting} 
                  className="bg-[#49bbbd] text-white hover:bg-[#3a9a9c] relative overflow-hidden"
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
              <div className="mt-4 text-center text-sm text-gray-700">Score: {score} / {questions.length} ({Math.round((score / questions.length) * 100)}%)</div>
            )}
            {questionChecked && (
              <div className="mt-2 text-sm text-gray-600">
                {(() => {
                  const ua = userAnswers[activeQuestion.id];
                  const answered = Array.isArray(ua) ? ua.length > 0 : !!ua;
                  if (!answered) return <div className="text-gray-500">You did not answer this question.</div>;
                  const correctAnswers = activeQuestion.answers.filter((a: any) => a.isCorrect).map((a: any) => a.text).join(", ");
                  // determine if current question got correct
                  const gotIt = activeQuestion.isMultipleChoice
                    ? (() => {
                        const uaSet = new Set(Array.isArray(ua) ? ua : [ua]);
                        const correctSet = new Set(activeQuestion.answers.filter((a: any) => a.isCorrect).map((a: any) => a.id));
                        return uaSet.size === correctSet.size && [...uaSet].every((s) => correctSet.has(s));
                      })()
                    : (() => {
                        const sel = Array.isArray(ua) ? ua[0] : ua;
                        const ans = activeQuestion.answers.find((a: any) => a.id === sel);
                        return !!(ans && ans.isCorrect);
                      })();
                  return gotIt ? (
                    <div className="text-green-600">Correct</div>
                  ) : (
                    <div className="text-red-600">Incorrect — Correct: {correctAnswers}</div>
                  );
                })()}
              </div>
            )}
          </div>
        </main>

        <aside className="hidden md:block">
          <div className="space-y-6">
            <div className="bg-white border border-gray-100 rounded-[12px] p-4 shadow-sm">
              <h3 className="font-semibold text-gray-800 mb-3">Quiz Navigation</h3>
              <p className="text-xs text-gray-500 mb-3">Click any question to jump directly</p>
              <div className="grid grid-cols-5 gap-2 mb-4">
                {questions.map((q: any, idx: number) => {
                  const ua = userAnswers[q.id];
                  const answered = Array.isArray(ua) ? ua.length > 0 : !!ua;
                  const isCurrent = idx === currentIndex;
                  return (
                    <button 
                      key={q.id} 
                      onClick={() => { setCurrentIndex(idx); setActiveQuestionId(q.id); }} 
                      className={`aspect-square rounded-lg flex items-center justify-center text-sm font-semibold transition-all ${
                        isCurrent 
                          ? "bg-[#007BFF] text-white shadow-md ring-2 ring-[#007BFF] ring-offset-2" 
                          : answered 
                          ? "bg-green-100 text-green-700 border border-green-300 hover:bg-green-200" 
                          : "bg-gray-100 text-gray-500 border border-gray-200 hover:bg-gray-200"
                      }`}
                      title={answered ? "Answered" : "Not answered"}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-xs text-gray-600 pt-3 border-t">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-green-100 border border-green-300"></div>
                  <span>Answered</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-gray-100 border border-gray-200"></div>
                  <span>Not answered</span>
                </div>
              </div>
            </div>

            <RelatedStudyMaterial items={[{ label: "Variable Declaration Guide (PDF)", href: "/files/L%E1%BB%97%20tr%C3%ACnh%203.5%20n%C4%83m%20KHMT%20(1).pdf" }, { label: "MDN Web Docs: Data Types", href: "https://developer.mozilla.org" }]} />
          </div>
        </aside>
      </div>
    </div>
  );
}