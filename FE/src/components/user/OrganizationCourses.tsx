import { useCallback, useEffect, useState } from "react";
import { AlertCircle, BookOpen, Users } from "lucide-react";
import NavigationHeader from "../shared/NavigationHeader";
import Footer from "../shared/Footer";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Alert, AlertDescription } from "../ui/alert";
import { orgApi, type CourseDto } from "../../services/orgApi";

interface OrganizationCoursesProps {
  /** Organization selected on the "My Organizations" screen. */
  organization: { id: string; name: string } | null;
  onNavigate: (page: string, data?: any) => void;
  onSignOut: () => void;
  currentUser: { name: string; email: string; avatar?: string };
}

/**
 * Course list of one organization, backed by GET /org/:id/courses.
 * Clicking a course opens CourseDetail with the real course ID.
 * @param props - Selected organization, navigation callbacks and the signed-in user.
 */
export default function OrganizationCourses({ organization, onNavigate, onSignOut, currentUser }: OrganizationCoursesProps) {
  const [courses, setCourses] = useState<CourseDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const orgId = organization?.id ?? null;

  /** Fetches the organization's courses. */
  const load = useCallback(async () => {
    // 1. Nothing to fetch without a selected organization
    if (!orgId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      // 2. Load the course list from the Organization Service
      setCourses(await orgApi.getOrganizationCourses(orgId));
    } catch (err) {
      console.error("Failed to load organization courses", err);
      setError(err instanceof Error && err.message ? err.message : "Failed to load courses.");
    } finally {
      setIsLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Opens CourseDetail with the fields it renders. */
  const openCourse = (course: CourseDto) =>
    onNavigate("course-detail", {
      id: course.id,
      title: course.title,
      organization: course.organization?.name ?? organization?.name,
      description: course.description ?? undefined,
    });

  const renderBody = () => {
    if (isLoading) {
      return <div className="py-10 text-center text-gray-500" data-testid="org-courses-loading">Loading courses...</div>;
    }
    if (error) {
      return (
        <Alert variant="destructive" data-testid="org-courses-error">
          <AlertCircle />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void load()} data-testid="org-courses-retry-btn">Retry</Button>
          </AlertDescription>
        </Alert>
      );
    }
    if (!orgId || courses.length === 0) {
      return (
        <div className="py-10 text-center text-gray-500" data-testid="org-courses-empty">
          {orgId ? "This organization has no courses yet." : "No organization selected."}
        </div>
      );
    }
    return (
      <div className="grid grid-cols-3 gap-8">
        {courses.map((course) => (
          <Card
            key={course.id}
            className="rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all overflow-hidden cursor-pointer"
            onClick={() => openCourse(course)}
            data-testid={`org-course-card-${course.id}`}
          >
            <div className="p-6 flex flex-col" style={{ height: "100%" }}>
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-[#49bbbd] bg-opacity-10 rounded-[12px]">
                  <BookOpen className="size-6 text-[#49bbbd]" />
                </div>
                {course.category && <Badge className="bg-[#545ae8]">{course.category}</Badge>}
              </div>
              <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-2 line-clamp-1">{course.title}</h3>
              <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-4 line-clamp-2" style={{ minHeight: 42 }}>
                {course.description || "No description provided."}
              </p>
              <div className="flex items-center gap-2 mb-6">
                <Users className="size-4 text-[#696984]" />
                <span className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                  {course._count?.members ?? 0} members
                </span>
              </div>
              <Button
                className="w-full h-[50px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
                style={{ marginTop: "auto" }}
                data-testid={`org-course-open-btn-${course.id}`}
              >
                Open Course
              </Button>
            </div>
          </Card>
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <NavigationHeader onNavigate={onNavigate} onSignOut={onSignOut} currentPage="organization" currentUser={currentUser} isAdmin={false} />

      <div className="flex-1 py-16">
        <div className="max-w-[1680px] mx-auto px-[120px]">
          <div className="mb-12">
            <button
              onClick={() => onNavigate("organization")}
              className="font-['Poppins',sans-serif] text-[18px] text-[#49bbbd] hover:underline mb-4"
              data-testid="org-courses-back-btn"
            >
              ← Back to My Organizations
            </button>
            <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4" data-testid="org-courses-title">
              {organization?.name ?? "Organization"} - Courses
            </h1>
            <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">Open a course to study its materials</p>
          </div>
          {renderBody()}
        </div>
      </div>

      <Footer />
    </div>
  );
}
