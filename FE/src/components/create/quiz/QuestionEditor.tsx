import React from "react";
import { Button } from "../../ui/button";
import { Textarea } from "../../ui/textarea";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Check, Plus, Trash2 } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { CARD_COLORS, MAX_ANSWERS, MIN_ANSWERS, Question, QUIZ_COLOR } from "./quiz.types";

interface QuestionEditorProps {
  question: Question;
  onChange: (question: Question) => void;
  showErrors: boolean;
  /** Prefix for data-testid attributes, so the editor can be reused in the AI draft view. */
  testIdPrefix?: string;
}

/**
 * Controlled editor for a single question: type toggle, question text and answer options.
 * Every edit produces a new Question object passed to `onChange`.
 */
export default function QuestionEditor({
  question,
  onChange,
  showErrors,
  testIdPrefix = "quiz-editor",
}: QuestionEditorProps) {
  const { answers, isMultipleChoice } = question;
  const correctCount = answers.filter((a) => a.isCorrect).length;

  /** Toggles a correct answer, enforcing a single correct option in single-choice mode. */
  const toggleCorrect = (ansId: string) => {
    onChange({
      ...question,
      answers: answers.map((a) =>
        isMultipleChoice
          ? a.id === ansId ? { ...a, isCorrect: !a.isCorrect } : a
          : { ...a, isCorrect: a.id === ansId }
      ),
    });
  };

  const updateAnswer = (ansId: string, text: string) =>
    onChange({ ...question, answers: answers.map((a) => (a.id === ansId ? { ...a, text } : a)) });

  const deleteAnswer = (ansId: string) => {
    if (answers.length <= MIN_ANSWERS) return alert("At least 2 options are required.");
    onChange({ ...question, answers: answers.filter((a) => a.id !== ansId) });
  };

  const addAnswer = () => {
    if (answers.length >= MAX_ANSWERS) return;
    const color = CARD_COLORS[answers.length % CARD_COLORS.length];
    onChange({ ...question, answers: [...answers, { id: uuidv4(), text: "", isCorrect: false, color }] });
  };

  /** Switches question type; when going to single choice, keeps only the first correct answer. */
  const changeType = (isMulti: boolean) => {
    const firstCorrect = answers.findIndex((a) => a.isCorrect);
    onChange({
      ...question,
      isMultipleChoice: isMulti,
      answers: isMulti
        ? answers
        : answers.map((a, i) => ({ ...a, isCorrect: firstCorrect !== -1 && i === firstCorrect })),
    });
  };

  const typeBtnClass = (active: boolean) =>
    `px-4 py-2 text-sm font-semibold rounded-md transition-all ${
      active ? "bg-white text-[#545ae8] shadow-sm" : "text-gray-500 hover:text-gray-700 cursor-pointer"
    }`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-end">
        {showErrors && isMultipleChoice && correctCount < 2 && (
          <span className="text-red-500 text-sm font-medium mr-4">
            Multiple Choice needs 2+ correct answers
          </span>
        )}
        <div className="flex bg-gray-100 p-1 rounded-lg">
          <button
            data-testid={`${testIdPrefix}-single-choice-btn`}
            onClick={() => changeType(false)}
            className={typeBtnClass(!isMultipleChoice)}
            style={!isMultipleChoice ? { color: QUIZ_COLOR } : {}}
          >
            Single Choice
          </button>
          <button
            data-testid={`${testIdPrefix}-multiple-choice-btn`}
            onClick={() => changeType(true)}
            className={typeBtnClass(isMultipleChoice)}
            style={isMultipleChoice ? { color: QUIZ_COLOR } : {}}
          >
            Multiple Choice
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-gray-600 font-medium">
          Question Text <span style={{ color: "red" }}>*</span>
        </Label>
        <Textarea
          data-testid={`${testIdPrefix}-question-text`}
          value={question.text}
          onChange={(e) => onChange({ ...question, text: e.target.value })}
          placeholder="Type your question here..."
          className={`min-h-[120px] text-lg p-4 bg-gray-50 border-gray-200 focus:bg-white focus:border-[#545ae8] transition-all rounded-xl resize-none shadow-sm ${
            showErrors && !question.text.trim() ? "border-red-500 ring-1 ring-red-500" : ""
          }`}
        />
      </div>

      <div className="space-y-4">
        <Label className="text-gray-600 font-medium">
          Answer Options <span style={{ color: "red" }}>*</span>
        </Label>

        {answers.map((ans, i) => {
          const isEmptyError = showErrors && !ans.text.trim();
          return (
            <div key={ans.id} className="flex items-center gap-4 group">
              <button
                type="button"
                data-testid={`${testIdPrefix}-answer-correct-${i}`}
                onClick={() => toggleCorrect(ans.id)}
                className={`w-12 h-12 min-w-[3rem] min-h-[3rem] flex items-center justify-center border-2 transition-all duration-200 shrink-0 cursor-pointer ${
                  isMultipleChoice ? "rounded-md" : "rounded-full"
                } ${ans.isCorrect ? "text-gray-300" : "text-white"}`}
                title={ans.isCorrect ? "Correct Answer" : "Mark as Correct"}
              >
                <Check
                  className={`w-6 h-6 transition-all duration-200 transform ${
                    ans.isCorrect ? "opacity-100 scale-100" : "opacity-0 scale-75"
                  }`}
                  strokeWidth={3}
                />
              </button>

              <div
                className="flex-1 relative rounded-xl overflow-hidden shadow-sm border transition-all hover:shadow-md"
                style={{
                  backgroundColor: ans.color,
                  borderColor: isEmptyError ? "red" : ans.color,
                  borderWidth: isEmptyError ? "2px" : "1px",
                }}
              >
                <div className="absolute left-0 top-0 bottom-0 w-3 bg-black/10"></div>
                <Input
                  data-testid={`${testIdPrefix}-answer-input-${i}`}
                  value={ans.text}
                  onChange={(e) => updateAnswer(ans.id, e.target.value)}
                  placeholder="Enter answer option..."
                  className="w-full h-[64px] px-6 bg-transparent border-none text-white placeholder:text-white/70 text-lg font-medium focus-visible:ring-0 focus-visible:ring-offset-0 pl-6"
                />
              </div>

              <button
                data-testid={`${testIdPrefix}-answer-delete-${i}`}
                onClick={() => deleteAnswer(ans.id)}
                className="w-12 h-12 flex items-center justify-center rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all shrink-0 cursor-pointer"
                title="Delete Option"
                style={{ color: "red" }}
              >
                <Trash2 className="w-6 h-6" />
              </button>
            </div>
          );
        })}

        {answers.length < MAX_ANSWERS && (
          <div className="flex items-center gap-4 pl-[64px] pr-[64px]">
            <Button
              data-testid={`${testIdPrefix}-add-answer-btn`}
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
  );
}
