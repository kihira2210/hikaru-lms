/** Visual style of each course lifecycle status. */
const STATUS_STYLES: Record<string, { label: string; background: string; color: string; border: string }> = {
  DRAFT: { label: "Draft", background: "#fff6d9", color: "#8a6500", border: "#f2d48a" },
  ARCHIVED: { label: "Archived", background: "#4b5563", color: "#ffffff", border: "#4b5563" },
  PUBLISHED: { label: "Published", background: "#e7f7ee", color: "#1d7a46", border: "#a8dfbf" },
};

interface CourseStatusBadgeProps {
  /** Raw `Course.status` value (DRAFT / PUBLISHED / ARCHIVED, case-insensitive). */
  status: string | null | undefined;
  /** When false (default), PUBLISHED renders nothing to keep cards uncluttered. */
  showPublished?: boolean;
}

/**
 * Pill showing a course lifecycle status: Draft (light yellow), Archived (dark gray) and,
 * optionally, Published (green). Styles are inline so they apply regardless of the Tailwind build.
 * @param props - Course status and whether to render the Published state.
 */
export default function CourseStatusBadge({ status, showPublished = false }: CourseStatusBadgeProps) {
  const key = String(status ?? "").toUpperCase();
  const style = STATUS_STYLES[key];
  if (!style || (key === "PUBLISHED" && !showPublished)) return null;
  return (
    <span
      data-testid={`course-status-badge-${key.toLowerCase()}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "3px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        fontFamily: "Poppins, sans-serif",
        lineHeight: "18px",
        whiteSpace: "nowrap",
        background: style.background,
        color: style.color,
        border: `1px solid ${style.border}`,
      }}
    >
      {style.label}
    </span>
  );
}
