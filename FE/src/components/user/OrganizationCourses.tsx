import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Plus } from "lucide-react";
import { toast } from "sonner";
import NavigationHeader from "../shared/NavigationHeader";
import { Button } from "../ui/button";
import { Alert, AlertDescription } from "../ui/alert";
import CreateCourseModal from "../shared/CreateCourseModal";
import { errorMessage } from "../shared/ModalShell";
import CourseCard from "./CourseCard";
import JoinCourseForm from "./JoinCourseForm";
import { orgApi, type CourseDto, type OrganizationDto } from "../../services/orgApi";
import { isAccessDenied } from "../../services/httpClient";

interface OrganizationCoursesProps {
  /** Organization scope; `null` lists every course of the user (top-nav "Courses"). The name is resolved when absent (deep link). */
  organization: { id: string; name?: string } | null;
  onNavigate: (page: string, data?: any) => void;
  onSignOut: () => void;
  currentUser: { name: string; email: string; avatar?: string };
}

const FONT = "font-['Poppins',sans-serif]";

/**
 * Unified Courses screen of the User workspace. Scoped to one organization it lists that
 * organization's courses (GET /org/:id/courses); unscoped it lists the user's own courses
 * (GET /org/my). Includes join-by-code, and create/edit/delete for organization/course owners.
 * @param props - Optional organization scope, navigation callbacks and the signed-in user.
 */
export default function OrganizationCourses({ organization, onNavigate, onSignOut, currentUser }: OrganizationCoursesProps) {
  const [courses, setCourses] = useState<CourseDto[]>([]);
  const [ownedOrgs, setOwnedOrgs] = useState<OrganizationDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editing, setEditing] = useState<CourseDto | null>(null);
  const orgId = organization?.id ?? null;
  // Organization name resolved from the API when the screen is opened from a URL
  const [resolvedOrgName, setResolvedOrgName] = useState<string | null>(null);
  const navigateRef = useRef(onNavigate);
  navigateRef.current = onNavigate;
  // Create Course is offered in owned organizations only (scoped: that org; unscoped: any owned org)
  const creatableOrgs = orgId ? ownedOrgs.filter((o) => o.id === orgId) : ownedOrgs;

  /** Loads the course list and the user's owned organizations. */
  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      // 1. /org/my provides ownership flags (and the course list when unscoped)
      const mine = await orgApi.getMyOrganizations();
      setOwnedOrgs(mine.organizations.filter((o) => o.isOwner));
      // 2. Scoped screens list every course of the organization
      const list = orgId ? await orgApi.getOrganizationCourses(orgId) : mine.courses;
      setCourses(list);
      // 3. Without a name in memory (F5 on a deep link), take it from the loaded data
      const named = mine.organizations.find((o) => o.id === orgId)?.name ?? list[0]?.organization?.name;
      setResolvedOrgName(named ?? null);
    } catch (err) {
      console.error("Failed to load courses", err);
      // 4. A missing or forbidden organization sends the user back to the organization list
      if (orgId && isAccessDenied(err)) {
        toast.error("Organization not found or you no longer have access.");
        navigateRef.current("organization");
        return;
      }
      setError(errorMessage(err, "Failed to load courses."));
    } finally {
      setIsLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Opens CourseDetail with the identifiers it needs to fetch fresh metadata. */
  const openCourse = (course: CourseDto) =>
    onNavigate("course-detail", {
      id: course.id,
      orgId: course.organizationId,
      title: course.title,
      organization: course.organization?.name ?? organization?.name,
      description: course.description ?? undefined,
    });

  /** Confirms and deletes an owned course. */
  const handleDelete = async (course: CourseDto) => {
    if (!window.confirm(`Delete the course "${course.title}"? Its content will be detached from the course.`)) return;
    try {
      await orgApi.deleteCourse(course.organizationId, course.id);
      toast.success(`Course "${course.title}" deleted.`);
      setCourses((prev) => prev.filter((c) => c.id !== course.id));
    } catch (err) {
      toast.error(errorMessage(err, "Failed to delete the course."));
    }
  };

  /** Closes the create/edit modal and refreshes the list. */
  const handleSaved = () => {
    setIsCreateOpen(false);
    setEditing(null);
    void load();
  };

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
    if (courses.length === 0) {
      return (
        <div className="py-10 text-center text-gray-500" data-testid="org-courses-empty">
          {orgId ? "This organization has no courses yet." : "You have no courses yet. Join one with an invite code."}
        </div>
      );
    }
    return (
      <div className="grid grid-cols-3 gap-8">
        {courses.map((course) => (
          <CourseCard key={course.id} course={course} onOpen={openCourse} onEdit={setEditing} onDelete={(c) => void handleDelete(c)} />
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-white flex flex-col" style={{ paddingBottom: "48px" }}>
      <NavigationHeader onNavigate={onNavigate} onSignOut={onSignOut} currentPage={orgId ? "organization" : "course"} currentUser={currentUser} isAdmin={false} />

      <div className="flex-1 py-16">
        <div className="max-w-[1680px] mx-auto px-[120px]">
          <div className="mb-12">
            {orgId && (
              <button
                onClick={() => onNavigate("organization")}
                className={`${FONT} text-[18px] text-[#49bbbd] hover:underline mb-4`}
                data-testid="org-courses-back-btn"
              >
                ← Back to My Organizations
              </button>
            )}
            <div className="flex items-end justify-between" style={{ gap: 24, flexWrap: "wrap" }}>
              <div>
                <h1 className={`${FONT} text-[44px] text-[#2f327d] mb-4`} data-testid="org-courses-title">
                  {orgId ? `${organization?.name ?? resolvedOrgName ?? "Organization"} - Courses` : "My Courses"}
                </h1>
                <p className={`${FONT} text-[20px] text-[#696984]`}>
                  {orgId ? "Courses offered by this organization" : "Courses you own, co-teach or study"}
                </p>
              </div>
              <div className="flex items-center gap-4" style={{ flexWrap: "wrap" }}>
                {/* Join-by-code lives on the top-level Courses page so users without any organization can enroll */}
                {!orgId && <JoinCourseForm onJoined={() => void load()} />}
                {creatableOrgs.length > 0 && (
                  <Button
                    onClick={() => setIsCreateOpen(true)}
                    className="h-[60px] px-8 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
                    data-testid="create-course-btn"
                  >
                    <Plus className="size-5 mr-2" />
                    Create Course
                  </Button>
                )}
              </div>
            </div>
          </div>
          {renderBody()}
        </div>
      </div>

      {isCreateOpen && (
        <CreateCourseModal organizations={creatableOrgs} defaultOrgId={orgId ?? undefined} onClose={() => setIsCreateOpen(false)} onCreated={handleSaved} />
      )}
      {editing && <CreateCourseModal organizations={ownedOrgs} course={editing} onClose={() => setEditing(null)} onCreated={handleSaved} />}
    </div>
  );
}
