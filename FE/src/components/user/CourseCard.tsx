import type { MouseEvent } from "react";
import { BookOpen, Copy, Pencil, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import type { CourseDto } from "../../services/orgApi";
import { COURSE_ROLE_COLORS, COURSE_ROLE_LABELS, canManageCourse } from "../../services/permissions";

interface CourseCardProps {
  course: CourseDto;
  onOpen: (course: CourseDto) => void;
  /** Called by the Owner-only Edit action. */
  onEdit: (course: CourseDto) => void;
  /** Called by the Owner-only Delete action. */
  onDelete: (course: CourseDto) => void;
}

const FONT = "font-['Poppins',sans-serif]";

/**
 * Copies a course invite code to the clipboard.
 * @param e - Click event (stopped so the card does not open).
 * @param code - Invite code.
 */
async function copyInviteCode(e: MouseEvent, code: string) {
  e.stopPropagation();
  try {
    await navigator.clipboard.writeText(code);
    toast.success(`Invite code ${code} copied.`);
  } catch {
    toast.error("Could not copy the invite code.");
  }
}

/**
 * Course card of the unified Courses screen: role pill, invite code (Owners/Co-Instructors)
 * and Edit/Delete actions (Owners). Clicking the card opens CourseDetail.
 * @param props - Course and action callbacks.
 */
export default function CourseCard({ course, onOpen, onEdit, onDelete }: CourseCardProps) {
  const role = course.myRole ?? null;
  const isOwner = role === "OWNER";
  /** Runs an inner action without triggering the card click. */
  const stop = (e: MouseEvent, action: () => void) => {
    e.stopPropagation();
    action();
  };

  return (
    <Card
      className="rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all overflow-hidden cursor-pointer"
      onClick={() => onOpen(course)}
      data-testid={`course-card-${course.id}`}
    >
      <div className="p-6 flex flex-col" style={{ height: "100%" }}>
        <div className="flex items-center justify-between mb-4" style={{ gap: 8 }}>
          <div className="p-3 bg-[#49bbbd] bg-opacity-10 rounded-[12px]">
            <BookOpen className="size-6 text-[#49bbbd]" />
          </div>
          <div className="flex items-center gap-2" style={{ flexWrap: "wrap", justifyContent: "flex-end" }}>
            {course.status !== "PUBLISHED" && <Badge variant="secondary">{course.status}</Badge>}
            {course.category && <Badge className="bg-[#545ae8]">{course.category}</Badge>}
            {role && (
              <Badge style={{ background: COURSE_ROLE_COLORS[role] }} data-testid={`course-role-pill-${course.id}`}>
                {COURSE_ROLE_LABELS[role]}
              </Badge>
            )}
          </div>
        </div>

        <h3 className={`${FONT} text-[20px] text-[#252641] mb-1 line-clamp-1`}>{course.title}</h3>
        {course.organization?.name && (
          <p className={`${FONT} text-[13px] text-[#49bbbd] mb-2`}>{course.organization.name}</p>
        )}
        <p className={`${FONT} text-[14px] text-[#696984] mb-4 line-clamp-2`} style={{ minHeight: 42 }}>
          {course.description || "No description provided."}
        </p>

        <div className="flex items-center justify-between mb-6" style={{ gap: 8 }}>
          <div className="flex items-center gap-2">
            <Users className="size-4 text-[#696984]" />
            <span className={`${FONT} text-[14px] text-[#696984]`}>{course._count?.members ?? 0} members</span>
          </div>
          {canManageCourse(role) && course.inviteCode && (
            <button
              type="button"
              onClick={(e) => void copyInviteCode(e, course.inviteCode!)}
              className={`${FONT} text-[13px] text-[#252641] hover:text-[#49bbbd]`}
              style={{ display: "flex", alignItems: "center", gap: 6, border: "1px dashed #49bbbd", borderRadius: 8, padding: "4px 10px" }}
              title="Copy invite code"
              data-testid={`course-invite-code-${course.id}`}
            >
              {course.inviteCode}
              <Copy className="size-3" />
            </button>
          )}
        </div>

        <div className="flex gap-2" style={{ marginTop: "auto" }}>
          <Button className="flex-1 h-[46px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]" data-testid={`course-open-btn-${course.id}`}>
            Open Course
          </Button>
          {isOwner && (
            <>
              <Button
                variant="outline"
                className="h-[46px] rounded-[12px]"
                onClick={(e: MouseEvent) => stop(e, () => onEdit(course))}
                title="Edit course"
                data-testid={`course-edit-btn-${course.id}`}
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="outline"
                className="h-[46px] rounded-[12px]"
                style={{ color: "#e63946" }}
                onClick={(e: MouseEvent) => stop(e, () => onDelete(course))}
                title="Delete course"
                data-testid={`course-delete-btn-${course.id}`}
              >
                <Trash2 className="size-4" />
              </Button>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
