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
 * "Target Course (Optional)" selector shown above the QuickCreate workspace.
 * Lists the user's accessible courses and optionally offers a way back to CourseDetail.
 * @param props - Selected value, change handler and optional return callback.
 */
export default function CourseContextBar({ value, onChange, onReturnToCourse }: CourseContextBarProps) {
  const { courses, isLoading, error } = useCourseOptions();
  // Keep a preselected course visible even if it is missing from the loaded list
  const isUnknownValue = value !== "" && !isLoading && !courses.some((c) => c.id === value);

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
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={isLoading}
          className={`${FONT} w-full px-4 rounded-[12px] border border-gray-200 bg-white text-[16px] text-[#252641]`}
          style={{ height: "52px", outline: "none" }}
          data-testid="target-course-select"
        >
          <option value="">{isLoading ? "Loading courses..." : "No course (personal content)"}</option>
          {isUnknownValue && <option value={value}>Current course</option>}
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

      {onReturnToCourse && (
        <button
          type="button"
          onClick={onReturnToCourse}
          style={{ height: "52px" }}
          className={`${FONT} px-6 rounded-[12px] border border-[#49bbbd] text-[16px] text-[#49bbbd] hover:bg-[#49bbbd] hover:text-white transition-colors`}
          data-testid="return-to-course-btn"
        >
          ← Back to Course
        </button>
      )}
    </div>
  );
}
