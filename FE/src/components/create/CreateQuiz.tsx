import React, { useState, useEffect, useCallback } from "react";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import {
  Trash2,
  Check,
  Plus,
  Copy,
  X,
  ChevronsLeft,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";

// --- INTERFACES ---
interface QuizProps {
  onBack: () => void;
  onCheckUnsavedDataRef: React.MutableRefObject<(() => boolean) | null> | null;
  onResetDataRef: React.MutableRefObject<(() => void) | null> | null;
  onSuccess?: (contentId: string) => void;
}

interface AnswerOption {
  id: string;
  text: string;
  isCorrect: boolean;
  color: string;
}

interface Question {
  id: string;
  text: string;
  answers: AnswerOption[];
  isMultipleChoice: boolean;
}

// --- CONSTANTS ---
const CARD_COLORS = [
  "#2d70ae", // Blue
  "#2d9da6", // Teal
  "#efa929", // Yellow
  "#d5546d", // Red
  "#8b5cf6", // Purple
  "#ec4899", // Pink
  "#2f327d", // Dark Blue
  "#00c985", // Green
];

const QUIZ_COLOR = "#545ae8";
const QUESTIONS_PER_PAGE = 6;

const DEFAULT_ANSWERS = (): AnswerOption[] => [
  { id: uuidv4(), text: "", isCorrect: false, color: CARD_COLORS[0] },
  { id: uuidv4(), text: "", isCorrect: false, color: CARD_COLORS[1] },
  { id: uuidv4(), text: "", isCorrect: false, color: CARD_COLORS[2] },
  { id: uuidv4(), text: "", isCorrect: false, color: CARD_COLORS[3] },
];

export default function CreateQuiz({
  onBack,
  onCheckUnsavedDataRef,
  onResetDataRef,
  onSuccess,
}: QuizProps) {
  // --- STATE ---
  const [title, setTitle] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([
    {
      id: uuidv4(),
      text: "",
      answers: DEFAULT_ANSWERS(),
      isMultipleChoice: false,
    },
  ]);

  const [activeQuestionId, setActiveQuestionId] = useState<string>(
    questions[0].id
  );

  const [sidebarPage, setSidebarPage] = useState(1);

  const activeQuestion =
    questions.find((q) => q.id === activeQuestionId) || questions[0];

  // --- HELPER FUNCTIONS ---

  const validateQuestion = (q: Question) => {
    if (!q.text.trim()) return false;
    if (q.answers.length < 2) return false;
    if (q.answers.some((a) => !a.text.trim())) return false;
    const correctCount = q.answers.filter((a) => a.isCorrect).length;
    if (correctCount === 0) return false;
    if (q.isMultipleChoice && correctCount < 2) return false;
    return true;
  };

  const resetAllData = useCallback(() => {
    const newId = uuidv4();
    setQuestions([
      {
        id: newId,
        text: "",
        answers: DEFAULT_ANSWERS(),
        isMultipleChoice: false,
      },
    ]);
    setActiveQuestionId(newId);
    setTitle("");
    setShowErrors(false);
    setSidebarPage(1);
  }, []);

  const checkUnsavedData = useCallback(() => {
    return (
      !!title.trim() ||
      questions.some(
        (q) => !!q.text.trim() || q.answers.some((a) => !!a.text.trim())
      )
    );
  }, [questions, title]);

  useEffect(() => {
    if (onCheckUnsavedDataRef) onCheckUnsavedDataRef.current = checkUnsavedData;
    if (onResetDataRef) onResetDataRef.current = resetAllData;
    return () => {
      if (onCheckUnsavedDataRef) onCheckUnsavedDataRef.current = null;
      if (onResetDataRef) onResetDataRef.current = null;
    };
  }, [onCheckUnsavedDataRef, onResetDataRef, checkUnsavedData, resetAllData]);

  // Pagination Logic
  const totalPages = Math.ceil(questions.length / QUESTIONS_PER_PAGE);

  useEffect(() => {
    if (sidebarPage > totalPages && totalPages > 0) {
      setSidebarPage(totalPages);
    }
  }, [totalPages, sidebarPage]);

  const startIndex = (sidebarPage - 1) * QUESTIONS_PER_PAGE;
  const currentSidebarQuestions = questions.slice(
    startIndex,
    startIndex + QUESTIONS_PER_PAGE
  );

  // --- HANDLERS: QUESTION LIST ---

  const addNewQuestion = () => {
    const newId = uuidv4();
    setQuestions((prev) => [
      ...prev,
      {
        id: newId,
        text: "",
        answers: DEFAULT_ANSWERS(),
        isMultipleChoice: false,
      },
    ]);
    setActiveQuestionId(newId);

    setTimeout(() => {
      const newTotalPages = Math.ceil(
        (questions.length + 1) / QUESTIONS_PER_PAGE
      );
      setSidebarPage(newTotalPages);
    }, 0);
  };

  const deleteQuestion = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (questions.length === 1) return alert("You need at least one question.");

    const newQuestions = questions.filter((q) => q.id !== id);
    setQuestions(newQuestions);
    if (activeQuestionId === id) setActiveQuestionId(newQuestions[0].id);
  };

  const duplicateQuestion = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const q = questions.find((x) => x.id === id);
    if (!q) return;
    const newId = uuidv4();
    setQuestions((prev) => [
      ...prev,
      {
        ...q,
        id: newId,
        answers: q.answers.map((a) => ({ ...a, id: uuidv4() })),
      },
    ]);
    setActiveQuestionId(newId);

    setTimeout(() => {
      const newTotalPages = Math.ceil(
        (questions.length + 1) / QUESTIONS_PER_PAGE
      );
      setSidebarPage(newTotalPages);
    }, 0);
  };

  // --- HANDLERS: EDITOR ---
  const updateQuestionText = (text: string) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === activeQuestionId ? { ...q, text } : q))
    );
  };

  const updateAnswer = (ansId: string, text: string) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== activeQuestionId) return q;
        return {
          ...q,
          answers: q.answers.map((a) => (a.id === ansId ? { ...a, text } : a)),
        };
      })
    );
  };

  const toggleCorrect = (ansId: string) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== activeQuestionId) return q;

        let newAnswers;
        if (q.isMultipleChoice) {
          newAnswers = q.answers.map((a) =>
            a.id === ansId ? { ...a, isCorrect: !a.isCorrect } : a
          );
        } else {
          newAnswers = q.answers.map((a) => ({
            ...a,
            isCorrect: a.id === ansId,
          }));
        }
        return { ...q, answers: newAnswers };
      })
    );
  };

  const deleteAnswer = (ansId: string) => {
    if (activeQuestion.answers.length <= 2)
      return alert("At least 2 options are required.");
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== activeQuestionId) return q;
        return { ...q, answers: q.answers.filter((a) => a.id !== ansId) };
      })
    );
  };

  const addAnswer = () => {
    if (activeQuestion.answers.length >= 8) return;
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== activeQuestionId) return q;
        const nextColor = CARD_COLORS[q.answers.length % CARD_COLORS.length];
        return {
          ...q,
          answers: [
            ...q.answers,
            { id: uuidv4(), text: "", isCorrect: false, color: nextColor },
          ],
        };
      })
    );
  };

  const handleTypeChange = (isMulti: boolean) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== activeQuestionId) return q;
        let newAnswers = q.answers;
        if (!isMulti) {
          const firstCorrectIndex = q.answers.findIndex((a) => a.isCorrect);
          newAnswers = q.answers.map((a, i) => ({
            ...a,
            isCorrect:
              firstCorrectIndex !== -1 ? i === firstCorrectIndex : false,
          }));
        }
        return { ...q, isMultipleChoice: isMulti, answers: newAnswers };
      })
    );
  };

  const handleSave = () => {
    setShowErrors(true);
    if (!title.trim()) return alert("Please enter a quiz title.");

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) {
        setActiveQuestionId(q.id);
        setSidebarPage(Math.floor(i / QUESTIONS_PER_PAGE) + 1);
        return alert(`Question ${i + 1} is empty.`);
      }
      if (q.answers.some((a) => !a.text.trim())) {
        setActiveQuestionId(q.id);
        setSidebarPage(Math.floor(i / QUESTIONS_PER_PAGE) + 1);
        return alert(`Question ${i + 1} has empty answer options.`);
      }
      if (q.answers.length < 2) {
        setActiveQuestionId(q.id);
        setSidebarPage(Math.floor(i / QUESTIONS_PER_PAGE) + 1);
        return alert(`Question ${i + 1} needs at least 2 filled answers.`);
      }
      const correctCount = q.answers.filter((a) => a.isCorrect).length;
      if (correctCount === 0) {
        setActiveQuestionId(q.id);
        setSidebarPage(Math.floor(i / QUESTIONS_PER_PAGE) + 1);
        return alert(`Question ${i + 1} needs a correct answer.`);
      }
      if (q.isMultipleChoice && correctCount < 2) {
        setActiveQuestionId(q.id);
        setSidebarPage(Math.floor(i / QUESTIONS_PER_PAGE) + 1);
        return alert(`Question ${i + 1} (Multiple Choice) needs at least 2 correct answers.`);
      }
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
    } catch (error) {
      alert("Failed to save quiz.");
    }
  };

  // --- PAGINATION COMPONENT ---
  const renderPagination = () => {
    // Hide if only 1 page
    if (totalPages <= 1) return null;

    let pagesToRender: number[] = [];

    if (totalPages <= 4) {
      // Show all pages if total is small
      pagesToRender = Array.from({ length: totalPages }, (_, i) => i + 1);
    } else {
      // Show current page + neighbors
      let start = Math.max(1, sidebarPage - 1);
      let end = Math.min(totalPages, sidebarPage + 1);

      if (sidebarPage === 1) {
        end = Math.min(totalPages, 3);
      } else if (sidebarPage === totalPages) {
        start = Math.max(1, totalPages - 2);
      }

      for (let i = start; i <= end; i++) {
        pagesToRender.push(i);
      }
    }

    const showEllipsisStart = pagesToRender[0] > 1;
    const showEllipsisEnd =
      pagesToRender[pagesToRender.length - 1] < totalPages;

    return (
      <div className="flex items-center justify-center gap-1 w-full">
        {/* Button << : First Page */}
        <button
          onClick={() => setSidebarPage(1)}
          disabled={sidebarPage === 1}
          className="p-1 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>

        {/* Button < : Previous Page */}
        <button
          onClick={() => setSidebarPage((p) => Math.max(1, p - 1))}
          disabled={sidebarPage === 1}
          className="p-1 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {/* Ellipsis Start */}
        {showEllipsisStart && (
           // Show ellipsis if the gap is large enough
           pagesToRender[0] > 2 && <MoreHorizontal className="w-4 h-4 text-gray-400" />
        )}

        {/* Page Numbers */}
        {pagesToRender.map((page) => (
          <button
            key={page}
            onClick={() => setSidebarPage(page)}
            className={`w-8 h-8 rounded-lg text-sm font-semibold transition-all ${
              sidebarPage === page
                ? "bg-[#545ae8] text-white shadow-md"
                : "text-gray-500 hover:bg-gray-100"
            }`}
            style={sidebarPage === page ? { backgroundColor: QUIZ_COLOR } : {}}
          >
            {page}
          </button>
        ))}

        {/* Ellipsis End */}
        {showEllipsisEnd && (
           (totalPages - pagesToRender[pagesToRender.length-1] > 1) && <MoreHorizontal className="w-4 h-4 text-gray-400" />
        )}

        {/* Button > : Next Page */}
        <button
          onClick={() => setSidebarPage((p) => Math.min(totalPages, p + 1))}
          disabled={sidebarPage === totalPages}
          className="p-1 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        {/* Button >> : Last Page */}
        <button
          onClick={() => setSidebarPage(totalPages)}
          disabled={sidebarPage === totalPages}
          className="p-1 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
      </div>
    );
  };

  return (
    <div className="w-full bg-white rounded-[20px] shadow-xl border border-gray-200 flex overflow-hidden min-h-[750px] font-['Poppins',sans-serif]">
      {/* --- LEFT SIDEBAR (FIXED SIZE) --- */}
      {/* Sidebar width adjusted for pagination */}
      <div className="w-[340px] bg-gray-50 border-r border-gray-200 flex flex-col shrink-0 h-full">
        {/* Scrollable Question List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {currentSidebarQuestions.map((q, idx) => {
            const realIndex = (sidebarPage - 1) * QUESTIONS_PER_PAGE + idx;
            const isValid = !showErrors || validateQuestion(q);

            return (
              <div
                key={q.id}
                onClick={() => setActiveQuestionId(q.id)}
                className={`relative p-4 rounded-xl border cursor-pointer transition-all group ${
                  activeQuestionId === q.id
                    ? `border-[${QUIZ_COLOR}] bg-white shadow-md ring-1 ring-[${QUIZ_COLOR}]/20`
                    : "border-gray-200 bg-white hover:border-gray-300 shadow-sm"
                } ${
                  !isValid
                    ? "!border-red-500 ring-1 ring-red-500 bg-red-50"
                    : ""
                }`}
                style={
                  activeQuestionId === q.id && isValid
                    ? { borderColor: QUIZ_COLOR }
                    : {}
                }
              >
                <div className="flex justify-between items-start mb-1">
                  <span
                    className={`text-xs font-bold uppercase tracking-wider ${
                      activeQuestionId === q.id
                        ? `text-[${QUIZ_COLOR}]`
                        : "text-gray-500"
                    }`}
                    style={
                      activeQuestionId === q.id ? { color: QUIZ_COLOR } : {}
                    }
                  >
                    Question {realIndex + 1}
                  </span>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => duplicateQuestion(e, q.id)}
                      className="p-1 hover:bg-gray-100 rounded text-gray-500 cursor-pointer"
                      title="Duplicate"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {questions.length > 1 && (
                      <button
                        onClick={(e) => deleteQuestion(e, q.id)}
                        className="p-1 hover:bg-gray-100 rounded text-gray-400 cursor-pointer"
                        title="Delete"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm text-gray-700 font-medium line-clamp-1 min-h-[1.25rem]">
                  {q.text || (
                    <span className="text-gray-300 italic">
                      Empty question...
                    </span>
                  )}
                </p>
              </div>
            );
          })}

          <Button
            onClick={addNewQuestion}
            className="w-full py-6 border-2 border-dashed border-gray-300 text-gray-500 hover:border-[#545ae8] hover:text-[#545ae8] bg-white hover:bg-blue-50 transition-all rounded-xl mt-4 shadow-sm"
          >
            <Plus className="w-5 h-5 mr-2" /> Add Question
          </Button>
        </div>

        {/* Pagination Footer Controls */}
        {totalPages > 1 && (
          <div className="p-2 border-t border-gray-200 bg-white flex justify-center items-center shrink-0 min-h-[60px]">
            {renderPagination()}
          </div>
        )}
      </div>

      {/* --- RIGHT MAIN CONTENT --- */}
      <div className="flex-1 flex flex-col bg-white overflow-y-auto">
        <div className="p-8 flex flex-col items-center w-full">
          <div className="w-full max-w-4xl space-y-8 pb-10">
            {/* Quiz Title */}
            <div className="space-y-2">
              <Label className="text-lg font-bold text-gray-800">
                Quiz Title <span style={{ color: "red" }}>*</span>
              </Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter a title for your quiz..."
                className={`h-14 text-lg px-4 rounded-xl border-gray-200 focus:border-[#545ae8] focus:ring-0 ${
                  showErrors && !title.trim()
                    ? "border-red-500 ring-1 ring-red-500"
                    : ""
                }`}
              />
            </div>

            <div className="border-t border-gray-100 my-6"></div>

            {/* Question Editor Section */}
            <div className="space-y-6">
              {/* Header: Toggle Single/Multiple */}
              <div className="flex items-center justify-end">
                {showErrors &&
                  activeQuestion.isMultipleChoice &&
                  activeQuestion.answers.filter((a) => a.isCorrect).length <
                    2 && (
                    <span className="text-red-500 text-sm font-medium mr-4">
                      Multiple Choice needs 2+ correct answers
                    </span>
                  )}

                <div className="flex bg-gray-100 p-1 rounded-lg">
                  <button
                    onClick={() => handleTypeChange(false)}
                    className={`px-4 py-2 text-sm font-semibold rounded-md transition-all ${
                      !activeQuestion.isMultipleChoice
                        ? "bg-white text-[#545ae8] shadow-sm"
                        : "text-gray-500 hover:text-gray-700 cursor-pointer"
                    }`}
                    style={
                      !activeQuestion.isMultipleChoice
                        ? { color: QUIZ_COLOR }
                        : {}
                    }
                  >
                    Single Choice
                  </button>
                  <button
                    onClick={() => handleTypeChange(true)}
                    className={`px-4 py-2 text-sm font-semibold rounded-md transition-all ${
                      activeQuestion.isMultipleChoice
                        ? "bg-white text-[#545ae8] shadow-sm"
                        : "text-gray-500 hover:text-gray-700 cursor-pointer"
                    }`}
                    style={
                      activeQuestion.isMultipleChoice
                        ? { color: QUIZ_COLOR }
                        : {}
                    }
                  >
                    Multiple Choice
                  </button>
                </div>
              </div>

              {/* Question Text */}
              <div className="space-y-2">
                <Label className="text-gray-600 font-medium">
                  Question Text <span style={{ color: "red" }}>*</span>
                </Label>
                <Textarea
                  value={activeQuestion.text}
                  onChange={(e) => updateQuestionText(e.target.value)}
                  placeholder="Type your question here..."
                  className={`min-h-[120px] text-lg p-4 bg-gray-50 border-gray-200 focus:bg-white focus:border-[#545ae8] transition-all rounded-xl resize-none shadow-sm ${
                    showErrors && !activeQuestion.text.trim()
                      ? "border-red-500 ring-1 ring-red-500"
                      : ""
                  }`}
                />
              </div>

              {/* Answers List */}
              <div className="space-y-4">
                <Label className="text-gray-600 font-medium">
                  Answer Options <span style={{ color: "red" }}>*</span>
                </Label>

                {activeQuestion.answers.map((ans) => (
                  <div key={ans.id} className="flex items-center gap-4 group">
                    {/* 1. CHECKBOX/RADIO */}
                    <button
                      type="button"
                      onClick={() => toggleCorrect(ans.id)}
                      className={`w-12 h-12 min-w-[3rem] min-h-[3rem] flex items-center justify-center border-2 transition-all duration-200 shrink-0 cursor-pointer ${
                        activeQuestion.isMultipleChoice
                          ? "rounded-md"
                          : "rounded-full"
                      } ${ans.isCorrect ? "text-gray-300" : "text-white"}`}
                      title={
                        ans.isCorrect ? "Correct Answer" : "Mark as Correct"
                      }
                    >
                      <Check
                        className={`w-6 h-6 transition-all duration-200 transform ${
                          ans.isCorrect
                            ? "opacity-100 scale-100"
                            : "opacity-0 scale-75"
                        }`}
                        strokeWidth={3}
                      />
                    </button>

                    {/* 2. INPUT BOX */}
                    <div
                      className="flex-1 relative rounded-xl overflow-hidden shadow-sm border transition-all hover:shadow-md"
                      style={{
                        backgroundColor: ans.color,
                        borderColor:
                          showErrors && !ans.text.trim() ? "red" : ans.color,
                        borderWidth:
                          showErrors && !ans.text.trim() ? "2px" : "1px",
                      }}
                    >
                      <div className="absolute left-0 top-0 bottom-0 w-3 bg-black/10"></div>
                      <Input
                        value={ans.text}
                        onChange={(e) => updateAnswer(ans.id, e.target.value)}
                        placeholder="Enter answer option..."
                        className="w-full h-[64px] px-6 bg-transparent border-none text-white placeholder:text-white/70 text-lg font-medium focus-visible:ring-0 focus-visible:ring-offset-0 pl-6"
                      />
                    </div>

                    {/* 3. TRASH ICON */}
                    <button
                      onClick={() => deleteAnswer(ans.id)}
                      className="w-12 h-12 flex items-center justify-center rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all shrink-0 cursor-pointer"
                      title="Delete Option"
                      style={{ color: "red" }}
                    >
                      <Trash2 className="w-6 h-6" />
                    </button>
                  </div>
                ))}

                {/* Add Option Button: Limit 8 */}
                {activeQuestion.answers.length < 8 && (
                  <div className="flex items-center gap-4 pl-[64px] pr-[64px]">
                    <Button
                      onClick={addAnswer}
                      variant="outline"
                      className="w-full h-[50px] border-dashed border-2 border-gray-300 text-gray-500 hover:border-[#545ae8] hover:text-[#545ae8] hover:bg-transparent rounded-xl cursor-pointer"
                    >
                      <Plus className="w-5 h-5 mr-2" /> Add Answer Option
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Button */}
            <div className="pt-10">
              <Button
                onClick={handleSave}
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