import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, BookOpen, Calendar, KeyRound, Plus, Users } from "lucide-react";
import NavigationHeader from "../shared/NavigationHeader";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Alert, AlertDescription } from "../ui/alert";
import CreateCourseModal from "./CreateCourseModal";
import { useStaffOrganizations } from "./useStaffOrganizations";
import { orgApi, type CourseDto } from "../../services/orgApi";

interface AdminCourseProps {
  onNavigate: (page: string, data?: any) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
  /** When set, only this organization's courses are shown (opened from the organization list). */
  selectedOrgId?: string;
}

const META_CLASS = "font-['Poppins',sans-serif] text-[14px] text-[#696984]";

/**
 * Staff course catalog. Loads the visible organizations, then the courses of either the
 * scoped organization or every organization; course cards open CourseDetail.
 * @param props - Navigation callbacks, signed-in staff member and optional organization scope.
 */
export default function AdminCourse({ onNavigate, onSignOut, currentUser, selectedOrgId }: AdminCourseProps) {
  const { organizations, isLoading: orgsLoading, error: orgsError, reload: reloadOrgs } = useStaffOrganizations();
  const [courses, setCourses] = useState<CourseDto[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const orgNames = useMemo(() => new Map(organizations.map((org) => [org.id, org.name])), [organizations]);
  const scopedOrg = selectedOrgId ? organizations.find((org) => org.id === selectedOrgId) : undefined;
  const orgIdsKey = organizations.map((org) => org.id).join(",");

  /** Loads courses of the scoped organization, or of every visible organization. */
  const loadCourses = useCallback(async () => {
    if (orgsLoading) return;
    setCoursesLoading(true);
    setCoursesError(null);
    try {
      const orgIds = selectedOrgId ? [selectedOrgId] : orgIdsKey.split(",").filter(Boolean);
      const perOrg = await Promise.all(orgIds.map((id) => orgApi.getOrganizationCourses(id)));
      setCourses(perOrg.flat());
    } catch (err) {
      console.error("Failed to load courses", err);
      setCoursesError(err instanceof Error && err.message ? err.message : "Failed to load courses.");
    } finally {
      setCoursesLoading(false);
    }
  }, [orgsLoading, orgIdsKey, selectedOrgId]);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  const isLoading = orgsLoading || coursesLoading;
  const error = orgsError ?? coursesError;
  const retry = () => (orgsError ? void reloadOrgs() : void loadCourses());

  /** Opens CourseDetail with the fields it renders. */
  const openCourse = (course: CourseDto) =>
    onNavigate("course-detail", {
      id: course.id,
      title: course.title,
      organization: course.organization?.name ?? orgNames.get(course.organizationId),
      description: course.description ?? undefined,
    });

  const handleCreated = () => {
    setIsCreateOpen(false);
    void loadCourses();
  };

  const renderCard = (course: CourseDto) => (
    <Card
      key={course.id}
      onClick={() => openCourse(course)}
      className="rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all overflow-hidden cursor-pointer"
      style={{ cursor: "pointer" }}
      data-testid={`admin-course-card-${course.id}`}
    >
      <div style={{ height: 8, background: "#49bbbd" }} />
      <div className="p-6">
        {!selectedOrgId && (
          <Badge className="bg-[#49bbbd] mb-3">
            {course.organization?.name ?? orgNames.get(course.organizationId) ?? "Organization"}
          </Badge>
        )}
        <h3 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-3">{course.title}</h3>
        <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984] mb-4">
          {course.description?.trim() || "No description provided."}
        </p>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-[#696984]" />
            <span className={META_CLASS}>{course._count?.members ?? 0} members</span>
          </div>
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-[#696984]" />
            <span className={META_CLASS}>{course.status}</span>
          </div>
          <div className="flex items-center gap-2">
            <KeyRound className="size-4 text-[#696984]" />
            <span className={META_CLASS} data-testid={`admin-course-invite-${course.id}`}>{course.inviteCode ?? "—"}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="size-4 text-[#696984]" />
            <span className={META_CLASS}>{new Date(course.createdAt).toLocaleDateString()}</span>
          </div>
        </div>
        <p className="font-['Poppins',sans-serif] text-[16px] text-[#49bbbd] text-right">Open Course →</p>
      </div>
    </Card>
  );

  const renderContent = () => {
    if (isLoading) {
      return <div className="py-10 text-center text-gray-500" data-testid="admin-courses-loading">Loading courses...</div>;
    }
    if (error) {
      return (
        <Alert variant="destructive" data-testid="admin-courses-error">
          <AlertCircle />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={retry} data-testid="admin-courses-retry-btn">Retry</Button>
          </AlertDescription>
        </Alert>
      );
    }
    if (courses.length === 0) {
      return (
        <div className="py-10 text-center text-gray-500" data-testid="admin-courses-empty">
          No courses yet. Create the first one to get started.
        </div>
      );
    }
    return <div className="grid grid-cols-3 gap-8">{courses.map(renderCard)}</div>;
  };

  const heading = selectedOrgId ? `${scopedOrg?.name ?? "Organization"} — Courses` : "Courses";

  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader
        onNavigate={onNavigate}
        onSignOut={onSignOut ?? (() => {})}
        currentPage="course"
        currentUser={currentUser ?? { name: "Admin" }}
        isAdmin={true}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {selectedOrgId && (
          <button
            onClick={() => onNavigate("organization")}
            className="font-['Poppins',sans-serif] text-[18px] text-[#49bbbd] hover:underline mb-4"
            data-testid="admin-courses-back-btn"
          >
            ← Back to Organizations
          </button>
        )}
        <div className="flex items-center justify-between mb-12">
          <div>
            <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4" data-testid="admin-courses-heading">{heading}</h1>
            <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
              {selectedOrgId ? "Courses of this organization" : "Manage all courses across organizations"}
            </p>
          </div>
          {organizations.length > 0 && (
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="h-[60px] px-8 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
              data-testid="admin-create-course-btn"
            >
              <Plus className="size-5 mr-2" />
              Create Course
            </Button>
          )}
        </div>

        {renderContent()}
      </div>

      {isCreateOpen && (
        <CreateCourseModal
          organizations={organizations}
          defaultOrgId={selectedOrgId}
          onClose={() => setIsCreateOpen(false)}
          onCreated={handleCreated}
        />
      )}
    </div>
  );
}
