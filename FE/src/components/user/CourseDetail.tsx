import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle } from "lucide-react";
import NavigationHeader from "../shared/NavigationHeader";
import Footer from "../shared/Footer";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { Alert, AlertDescription } from "../ui/alert";
import { contentApi } from "../../services/contentApi";
import { mapSummaryToLibraryItem, type LibraryItem } from "../shared/useContentLibrary";
import { CONTENT_TYPE_META } from "../shared/contentTypeMeta";
import CourseContentRow from "./CourseContentRow";
import { canManageCourseContent, getCurrentUserRole } from "../../services/permissions";

/** Maximum number of course materials loaded at once (no pagination UI yet). */
const COURSE_PAGE_SIZE = 100;

/** Course summary handed over by the homepage / organization screens. */
interface CourseSummary {
  id: string | number;
  title?: string;
  organization?: string;
  description?: string;
}

interface CourseDetailProps {
  course: CourseSummary | null;
  onNavigate: (page: string, data?: any) => void;
  onSignOut: () => void;
  currentUser: { name: string; email: string; avatar?: string };
  /** Renders the staff navigation bar instead of the learner one. */
  isAdmin?: boolean;
  /** Returns to the screen the course was opened from (defaults to the learner homepage). */
  onBack?: () => void;
  /** Label of the back button, matching the destination of `onBack`. */
  backLabel?: string;
}

/**
 * Course detail screen: lists the course's real learning materials
 * (GET /content/list?courseId=) and marks quizzes the learner has already attempted.
 * @param props - Selected course, navigation callbacks and the signed-in user.
 */
export default function CourseDetail({
  course,
  onNavigate,
  onSignOut,
  currentUser,
  isAdmin = false,
  onBack,
  backLabel = "Back to My Courses",
}: CourseDetailProps) {
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [attemptedQuizIds, setAttemptedQuizIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const courseId = course?.id != null ? String(course.id) : null;
  // Learners only consume course content; instructors/admins may add to it
  const canAddContent = useMemo(() => canManageCourseContent(getCurrentUserRole()), []);

  /** Loads the course catalog and the learner's attempts in parallel. */
  const load = useCallback(async () => {
    // 1. Without a course there is nothing to fetch
    if (!courseId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      // 2. Fetch materials and attempt history together
      const [catalog, attempts] = await Promise.all([
        contentApi.listContent({ courseId, limit: COURSE_PAGE_SIZE }),
        contentApi.getMyAttempts({ page: 1, limit: COURSE_PAGE_SIZE }),
      ]);
      // 3. Map rows and index attempted quizzes for the completion badges
      setItems(catalog.items.map(mapSummaryToLibraryItem));
      setAttemptedQuizIds(new Set(attempts.items.map((a) => a.quizId)));
    } catch (err) {
      console.error("Failed to load course content", err);
      setError(err instanceof Error && err.message ? err.message : "Failed to load course content.");
    } finally {
      setIsLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void load();
  }, [load]);

  const quizzes = useMemo(() => items.filter((i) => i.kind === "quiz"), [items]);
  const completedQuizzes = quizzes.filter((q) => attemptedQuizIds.has(q.id)).length;
  const progress = quizzes.length > 0 ? (completedQuizzes / quizzes.length) * 100 : 0;

  /** Opens the matching backend-driven viewer for a material. */
  const handleOpen = (item: LibraryItem) => onNavigate(CONTENT_TYPE_META[item.kind].viewRoute, item.id);

  const stats = [
    { label: "Total Items", value: items.length },
    { label: "Quizzes", value: quizzes.length },
    { label: "Quizzes Attempted", value: completedQuizzes },
    { label: "Flashcard Decks", value: items.filter((i) => i.kind === "flashcard").length },
    { label: "Documents & Videos", value: items.filter((i) => i.kind === "document" || i.kind === "video").length },
  ];

  const renderContent = () => {
    if (isLoading) {
      return <div className="py-10 text-center text-gray-500" data-testid="course-content-loading">Loading course content...</div>;
    }
    if (error) {
      return (
        <Alert variant="destructive" data-testid="course-content-error">
          <AlertCircle />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void load()} data-testid="course-content-retry-btn">Retry</Button>
          </AlertDescription>
        </Alert>
      );
    }
    if (items.length === 0) {
      return (
        <div className="py-10 text-center text-gray-500" data-testid="course-content-empty">
          This course has no learning materials yet.
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {items.map((item, index) => (
          <CourseContentRow
            key={item.id}
            item={item}
            position={index + 1}
            completed={item.kind === "quiz" && attemptedQuizIds.has(item.id)}
            onOpen={handleOpen}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <NavigationHeader onNavigate={onNavigate} onSignOut={onSignOut} currentPage={isAdmin ? "course" : "home"} currentUser={currentUser} isAdmin={isAdmin} />

      <div className="flex-1 py-16">
        <div className="max-w-[1680px] mx-auto px-[120px]">
          {/* Course header */}
          <div className="mb-12">
            <div className="flex items-center justify-between gap-4 mb-4">
              <button
                onClick={() => (onBack ? onBack() : onNavigate("home"))}
                className="font-['Poppins',sans-serif] text-[18px] text-[#49bbbd] hover:underline"
                data-testid="course-back-btn"
              >
                ← {backLabel}
              </button>
              {courseId && canAddContent && (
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
                {course?.organization && <Badge className="bg-[#49bbbd] mb-4">{course.organization}</Badge>}
                <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4" data-testid="course-title">
                  {course?.title || "Course"}
                </h1>
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-['Poppins',sans-serif] text-[18px] text-[#696984]">Quiz Progress</span>
                    <span className="font-['Poppins',sans-serif] text-[18px] text-[#49bbbd]">{Math.round(progress)}%</span>
                  </div>
                  <Progress value={progress} className="h-3" />
                </div>
                {course?.description && (
                  <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984] leading-[1.8]">{course.description}</p>
                )}
              </div>

              <div className="col-span-1">
                <Card className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]" data-testid="course-stats">
                  <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-4">Course Stats</h3>
                  <div className="space-y-4">
                    {stats.map((stat) => (
                      <div key={stat.label} className="flex items-center justify-between">
                        <span className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">{stat.label}</span>
                        <span className="font-['Poppins',sans-serif] text-[18px] text-[#252641]">{isLoading ? "–" : stat.value}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </div>

          {/* Course content */}
          <div>
            <h2 className="font-['Poppins',sans-serif] text-[30px] text-black mb-8">Course Content</h2>
            {renderContent()}
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
