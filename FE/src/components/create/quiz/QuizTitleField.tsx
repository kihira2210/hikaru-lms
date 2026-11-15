import React from "react";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";

interface QuizTitleFieldProps {
  value: string;
  onChange: (value: string) => void;
  showErrors: boolean;
  disabled?: boolean;
}

/**
 * Required quiz title input shared by the create and edit quiz flows.
 * @param props - Controlled value, change handler and validation flag.
 */
export default function QuizTitleField({ value, onChange, showErrors, disabled }: QuizTitleFieldProps) {
  return (
    <div className="space-y-2">
      <Label className="text-lg font-bold text-gray-800">
        Quiz Title <span style={{ color: "red" }}>*</span>
      </Label>
      <Input
        data-testid="quiz-title-input"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Enter a title for your quiz..."
        className={`h-14 text-lg px-4 rounded-xl border-gray-200 focus:border-[#545ae8] focus:ring-0 ${
          showErrors && !value.trim() ? "border-red-500 ring-1 ring-red-500" : ""
        }`}
      />
    </div>
  );
}
