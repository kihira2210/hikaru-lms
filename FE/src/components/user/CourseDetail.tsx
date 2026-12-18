import { useEffect, useMemo, useState } from "react";
import { AlertCircle } from "lucide-react";
import { toast } from "sonner";
import NavigationHeader from "../shared/NavigationHeader";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { Alert, AlertDescription } from "../ui/alert";
import { contentApi } from "../../services/contentApi";
import type { LibraryItem } from "../shared/useContentLibrary";
import { CONTENT_TYPE_META } from "../shared/contentTypeMeta";
import { errorMessage } from "../shared/ModalShell";
import CourseContentRow from "./CourseContentRow";
import CourseMembersPanel from "./CourseMembersPanel";
import CourseInviteCode from "./CourseInviteCode";
import { EDIT_ROUTES } from "../edit/ContentEditorPage";
import { useCourseDetail } from "./useCourseDetail";
import CourseStatusBadge from "../shared/CourseStatusBadge";
import { COURSE_ROLE_COLORS, COURSE_ROLE_LABELS, canEditContent, canManageCourse } from "../../services/permissions";

/** Course summary handed over by the homepage / course list screens. */
interface CourseSummary {
  id: string | number;
  /** Organization ID, used to fetch fresh metadata (resolved from /org/my when missing). */
  orgId?: string;
  title?: string;
  organization?: string;
  description?: string;
}

interface CourseDetailProps {
  course: CourseSummary | null;
  onNavigate: (page: string, data?: any) => void;
  onSignOut: () => void;
  currentUser: { name: string; email: string; avatar?: string };
  /** Returns to the screen the course was opened from (defaults to the homepage). */
  onBack?: () => void;
  /** Label of the back button, matching the destination of `onBack`. */
  backLabel?: string;
}

const FONT = "font-['Poppins',sans-serif]";
type CourseTab = "materials" | "members";

/**
 * Course detail screen: materials (GET /content/list?courseId=) with attempt badges, and a
 * Members tab. Content management and member management follow the caller's `myRole`.
 * @param props - Selected course, navigation callbacks and the signed-in user.
 */
export default function CourseDetail({ course, onNavigate, onSignOut, currentUser, onBack, backLabel = "Back to My Courses" }: CourseDetailProps) {
  const courseId = course?.id != null ? String(course.id) : null;
  // A missing or forbidden course (stale URL) returns to the parent list with one toast
  const handleAccessDenied = () => {
    toast.error("Course not found or you no longer have access.");
    if (onBack) onBack();
    else onNavigate("course");
  };
  const { meta, items, attemptedQuizIds, isLoading, error, reload, removeItem } = useCourseDetail(courseId, course?.orgId, handleAccessDenied);
  const [tab, setTab] = useState<CourseTab>("materials");
  const myRole = meta?.myRole ?? null;
  const canManage = canManageCourse(myRole);
  // Locally rotated invite code (null = use the value loaded with the course)
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  useEffect(() => setInviteCode(null), [meta?.id, meta?.inviteCode]);
  const shownInviteCode = inviteCode ?? meta?.inviteCode ?? null;

  const quizzes = useMemo(() => items.filter((i) => i.kind === "quiz"), [items]);
  const completedQuizzes = quizzes.filter((q) => attemptedQuizIds.has(q.id)).length;
  const progress = quizzes.length > 0 ? (completedQuizzes / quizzes.length) * 100 : 0;

  /** Only current Owners / Co-Instructors may edit materials of this course (a demoted creator cannot). */
  const canEditCourseItem = (item: LibraryItem) => canEditContent({ ...item, courseId: item.courseId ?? courseId }, undefined, myRole);

  /** Opens the matching viewer for a material. */
  const handleOpen = (item: LibraryItem) => onNavigate(CONTENT_TYPE_META[item.kind].viewRoute, item.id);

  /** Confirms and deletes a course material (Owner/Co-Instructor). */
  const handleDelete = async (item: LibraryItem) => {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    try {
      await contentApi.deleteContent(item.id);
      removeItem(item.id);
      toast.success(`"${item.title}" deleted.`);
    } catch (err) {
      toast.error(errorMessage(err, "Failed to delete the content."));
    }
  };

  const stats = [
    { label: "Total Items", value: items.length },
    { label: "Quizzes", value: quizzes.length },
    { label: "Quizzes Attempted", value: completedQuizzes },
    { label: "Flashcard Decks", value: items.filter((i) => i.kind === "flashcard").length },
    { label: "Documents & Videos", value: items.filter((i) => i.kind === "document" || i.kind === "video").length },
  ];

  const renderMaterials = () => {
    if (isLoading) return <div className="py-10 text-center text-gray-500" data-testid="course-content-loading">Loading course content...</div>;
    if (error) {
      return (
        <Alert variant="destructive" data-testid="course-content-error">
          <AlertCircle />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void reload()} data-testid="course-content-retry-btn">Retry</Button>
          </AlertDescription>
        </Alert>
      );
    }
    if (items.length === 0) return <div className="py-10 text-center text-gray-500" data-testid="course-content-empty">This course has no learning materials yet.</div>;
    return (
      <div className="space-y-4">
        {items.map((item, index) => (
          <CourseContentRow
            key={item.id}
            item={item}
            position={index + 1}
            completed={item.kind === "quiz" && attemptedQuizIds.has(item.id)}
            onOpen={handleOpen}
            onEdit={canEditCourseItem(item) ? (row) => onNavigate(EDIT_ROUTES[row.kind], row.id) : undefined}
            onDelete={canEditCourseItem(item) ? (row) => void handleDelete(row) : undefined}
          />
        ))}
      </div>
    );
  };

  const tabButton = (id: CourseTab, label: string) => (
    <button
      key={id}
      onClick={() => setTab(id)}
      className={`${FONT} text-[18px] px-6 py-2 rounded-[10px] transition-colors`}
      style={tab === id ? { background: "#49bbbd", color: "white" } : { background: "#f3f4f6", color: "#252641" }}
      data-testid={`course-tab-${id}`}
    >
      {label}
    </button>
  );

  return (
    <div className="min-h-screen bg-white flex flex-col" style={{ paddingBottom: "48px" }}>
      <NavigationHeader onNavigate={onNavigate} onSignOut={onSignOut} currentPage="course" currentUser={currentUser} isAdmin={false} />

      <div className="flex-1 py-16" style={{ paddingTop: 28 }}>
        <div className="max-w-[1680px] mx-auto px-[120px]">
          <div className="mb-12">
            <div className="flex items-center justify-between gap-4 mb-4">
              <button onClick={() => (onBack ? onBack() : onNavigate("home"))} className={`${FONT} text-[18px] text-[#49bbbd] hover:underline hk-link-action`} data-testid="course-back-btn">
                ← {backLabel}
              </button>
              {courseId && canManage && (
                <Button
                  onClick={() => onNavigate("quick-create", { courseId })}
                  style={{ height: "48px" }}
                  className="px-6 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c] text-white"
                  data-testid="course-add-content-btn"
                >
                  + Add Content
                </Button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-8">
              <div className="col-span-2">
                <div className="flex items-center gap-2 mb-4" style={{ flexWrap: "wrap" }}>
                  {(meta?.organization?.name ?? course?.organization) && <Badge className="bg-[#49bbbd]">{meta?.organization?.name ?? course?.organization}</Badge>}
                  {myRole && <Badge style={{ background: COURSE_ROLE_COLORS[myRole] }} data-testid="course-my-role">{COURSE_ROLE_LABELS[myRole]}</Badge>}
                  {meta?.status && <CourseStatusBadge status={meta.status} showPublished />}
                  {canManage && meta && shownInviteCode && (
                    <CourseInviteCode
                      orgId={meta.organizationId}
                      courseId={meta.id}
                      inviteCode={shownInviteCode}
                      canRegenerate={myRole === "OWNER"}
                      onChanged={setInviteCode}
                    />
                  )}
                </div>
                <h1 className={`${FONT} text-[44px] text-[#2f327d] mb-4`} data-testid="course-title">{meta?.title ?? course?.title ?? "Course"}</h1>
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <span className={`${FONT} text-[18px] text-[#696984]`}>Quiz Progress</span>
                    <span className={`${FONT} text-[18px] text-[#49bbbd]`}>{Math.round(progress)}%</span>
                  </div>
                  <Progress value={progress} className="h-3" />
                </div>
                {(meta?.description ?? course?.description) && (
                  <p className={`${FONT} text-[16px] text-[#696984] leading-[1.8]`}>{meta?.description ?? course?.description}</p>
                )}
              </div>
              <div className="col-span-1">
                <Card className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]" data-testid="course-stats">
                  <h3 className={`${FONT} text-[20px] text-[#252641] mb-4`}>Course Stats</h3>
                  <div className="space-y-4">
                    {stats.map((stat) => (
                      <div key={stat.label} className="flex items-center justify-between">
                        <span className={`${FONT} text-[16px] text-[#696984]`}>{stat.label}</span>
                        <span className={`${FONT} text-[18px] text-[#252641]`}>{isLoading ? "–" : stat.value}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 mb-8">
            {tabButton("materials", "Materials")}
            {meta && myRole && tabButton("members", "Members")}
          </div>
          {tab === "members" && meta && myRole ? (
            <CourseMembersPanel orgId={meta.organizationId} courseId={meta.id} canManageMembers={myRole === "OWNER"} onChanged={() => void reload()} />
          ) : (
            renderMaterials()
          )}
        </div>
      </div>
    </div>
  );
}
