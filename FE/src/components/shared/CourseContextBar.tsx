import { useEffect } from "react";
import { useCourseOptions } from "./useCourseOptions";

interface CourseContextBarProps {
  /** Currently selected course ID ("" means no course). */
  value: string;
  /** Called with the newly selected course ID ("" for none). */
  onChange: (courseId: string) => void;
  /** When provided, renders a "Back to Course" button that invokes it. */
  onReturnToCourse?: () => void;
}

const FONT = "font-['Poppins',sans-serif]";

/**
 * "Target Course (Optional)" selector shown above the QuickCreate workspace. Lists only the
 * courses the user owns or co-teaches; renders nothing (personal content only) when there are
 * none, and clears a preselected course the user cannot manage so saves never hit a 403.
 * @param props - Selected value, change handler and optional return callback.
 */
export default function CourseContextBar({ value, onChange, onReturnToCourse }: CourseContextBarProps) {
  const { courses, isLoading, error } = useCourseOptions();
  const isUnmanageableValue = value !== "" && !isLoading && !courses.some((c) => c.id === value);

  // Fall back to personal content when the selected course is not manageable
  useEffect(() => {
    if (isUnmanageableValue) onChange("");
  }, [isUnmanageableValue, onChange]);

  if (!isLoading && !error && courses.length === 0) {
    // Without manageable courses there is nothing to choose; still offer the way back
    return onReturnToCourse ? (
      <div className="mb-12">
        <ReturnButton onClick={onReturnToCourse} />
      </div>
    ) : null;
  }

  return (
    <div
      className="mb-12 p-6 rounded-[20px] border border-gray-200 bg-white"
      style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "24px" }}
      data-testid="course-context-bar"
    >
      <div style={{ flex: "1 1 360px", minWidth: 0 }}>
        <label htmlFor="target-course-select" className={`${FONT} block text-[16px] text-[#252641] mb-2`}>
          Target Course (Optional)
        </label>
        <select
          id="target-course-select"
          value={isUnmanageableValue ? "" : value}
          onChange={(e) => onChange(e.target.value)}
          disabled={isLoading}
          className={`${FONT} w-full px-4 rounded-[12px] border border-gray-200 bg-white text-[16px] text-[#252641]`}
          style={{ height: "52px", outline: "none" }}
          data-testid="target-course-select"
        >
          <option value="">{isLoading ? "Loading courses..." : "No course (personal content)"}</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.organizationName ? `${course.title} — ${course.organizationName}` : course.title}
            </option>
          ))}
        </select>
        {error && (
          <p className={`${FONT} text-[14px] text-red-600 mt-2`} data-testid="target-course-error">
            Could not load courses: {error}
          </p>
        )}
      </div>

      {onReturnToCourse && <ReturnButton onClick={onReturnToCourse} />}
    </div>
  );
}

/** "← Back to Course" button returning to CourseDetail. */
function ReturnButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ height: "52px" }}
      className={`${FONT} px-6 rounded-[12px] border border-[#49bbbd] text-[16px] text-[#49bbbd] hover:bg-[#49bbbd] hover:text-white transition-colors`}
      data-testid="return-to-course-btn"
    >
      ← Back to Course
    </button>
  );
}
