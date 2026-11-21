import { useState } from "react";
import DocumentViewer from "./components/view/ViewDocument";
import ViewQuiz from "./components/view/ViewQuiz";
import VideoViewer from "./components/view/ViewVideo";
import FlashcardViewer from "./components/view/ViewFlashcard";
import AuthPage from "./components/AuthPage";
import AdminOrganizations from "./components/admin/AdminOrganizations";
import AdminManageUsers from "./components/admin/AdminManageUsers";
import AdminReport from "./components/admin/AdminReport";
import UserHomepage from "./components/user/UserHomepage";
import UserMyOrganization from "./components/user/UserMyOrganization";
import UserQuickCreate from "./components/user/UserQuickCreate";
import UserDashboard from "./components/user/UserDashboard";
import UserHistory from "./components/user/UserHistory";
import UserLibrary from "./components/user/UserLibrary";
import UserSettings from "./components/user/UserSettings";
import CourseDetail from "./components/user/CourseDetail";
import OrganizationCourses from "./components/user/OrganizationCourses";
import { tokenStorage } from "./services/httpClient";

/** Back-button label of CourseDetail for each origin screen. */
const COURSE_BACK_LABELS: Record<string, string> = {
  home: "Back to Home",
  dashboard: "Back to Dashboard",
  "organization-courses": "Back to Organization Courses",
  course: "Back to My Courses",
};

/**
 * Root component with two workspaces: `Admin` (SYS_ADMIN platform oversight) and
 * `User` (learning plus contextual ownership of organizations and courses).
 */
export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<"admin" | "user">("user");
  const [currentUser, setCurrentUser] = useState(() => {
    const stored = tokenStorage.getStoredUser();
    return { name: tokenStorage.getDisplayName(), email: stored?.email ?? "", avatar: stored?.avatarUrl ?? "" };
  });
  const [currentPage, setCurrentPage] = useState("home");
  const [selectedCourse, setSelectedCourse] = useState<any>(null);
  const [selectedOrganization, setSelectedOrganization] = useState<any>(null);
  const [selectedContentId, setSelectedContentId] = useState<string | null>(null);
  // Page a learner returns to when leaving a content viewer (course detail, dashboard, ...)
  const [viewerReturnPage, setViewerReturnPage] = useState("home");
  // Course preselected in QuickCreate when it is opened from CourseDetail (null otherwise)
  const [quickCreateCourseId, setQuickCreateCourseId] = useState<string | null>(null);
  // List screen CourseDetail's "Back" button returns to
  const [courseReturnPage, setCourseReturnPage] = useState("home");

  const handleSignIn = (role: "admin" | "user", user?: any) => {
    if (user) {
      setCurrentUser({ name: user.fullName || user.email || "User", email: user.email || "", avatar: user.avatarUrl || "" });
    }
    setIsAuthenticated(true);
    setUserRole(role);
    setCurrentPage("home");
  };

  /** Refreshes the cached display name after the user edits their profile. */
  const handleProfileUpdated = (fullName: string) => setCurrentUser((prev) => ({ ...prev, name: fullName }));

  const handleSignOut = () => {
    setIsAuthenticated(false);
    setCurrentPage("signin");
  };

  const navigateTo = (page: string, data?: any) => {
    if (page.startsWith("view-") && !currentPage.startsWith("view-")) setViewerReturnPage(currentPage);
    setCurrentPage(page);
    if (page === "course-detail" && data) {
      setSelectedCourse(data);
      // Remember the list screen the course was opened from (viewers/QuickCreate return here directly)
      if (!currentPage.startsWith("view-") && currentPage !== "quick-create" && currentPage !== "course-detail") {
        setCourseReturnPage(currentPage);
      }
    } else if (page.startsWith("view-") && data) {
      setSelectedContentId(String(data));
    } else if (page === "organization-courses" && data) {
      setSelectedOrganization(data);
    } else if (page === "quick-create") {
      // Only an explicit { courseId } carries course context; other entries start fresh
      setQuickCreateCourseId(data && typeof data === "object" && data.courseId ? String(data.courseId) : null);
    }
  };

  if (!isAuthenticated) return <AuthPage onSignIn={handleSignIn} />;

  const common = { onNavigate: navigateTo, onSignOut: handleSignOut, currentUser };
  const settings = <UserSettings {...common} onProfileUpdated={handleProfileUpdated} isAdmin={userRole === "admin"} />;

  /** Admin workspace: Organizations, Manage Users, Reports and Settings (home = Reports overview). */
  const renderAdminPage = () => {
    switch (currentPage) {
      case "organization":
        return <AdminOrganizations {...common} />;
      case "manage-users":
        return <AdminManageUsers {...common} />;
      case "settings":
      case "profile":
        return settings;
      default:
        return <AdminReport {...common} />;
    }
  };

  /** Renders the content viewer for the selected item, or falls back to History. */
  const renderViewer = () => {
    if (!selectedContentId) return <UserHistory {...common} />;
    const viewerProps = { ...common, contentId: selectedContentId, onBack: () => setCurrentPage(viewerReturnPage), isAdmin: false };
    const onEdit = (id: string) => navigateTo("quick-create", id);
    switch (currentPage) {
      case "view-quiz":
        return <ViewQuiz {...viewerProps} onEdit={onEdit} />;
      case "view-document":
        return <DocumentViewer {...viewerProps} onEdit={onEdit} />;
      case "view-video":
        return <VideoViewer {...viewerProps} />;
      default:
        return <FlashcardViewer {...viewerProps} />;
    }
  };

  /** User workspace: learning plus organization/course ownership. */
  const renderUserPage = () => {
    if (currentPage.startsWith("view-")) return renderViewer();
    switch (currentPage) {
      case "dashboard":
        return <UserDashboard {...common} />;
      case "organization":
        return <UserMyOrganization {...common} />;
      case "organization-courses":
        return <OrganizationCourses {...common} organization={selectedOrganization} />;
      case "course":
        return <OrganizationCourses {...common} organization={null} />;
      case "course-detail":
        return (
          <CourseDetail
            {...common}
            course={selectedCourse}
            onBack={() => setCurrentPage(courseReturnPage)}
            backLabel={COURSE_BACK_LABELS[courseReturnPage] ?? "Back"}
          />
        );
      case "library":
        return <UserLibrary {...common} />;
      case "quick-create":
        return (
          <UserQuickCreate
            {...common}
            initialCourseId={quickCreateCourseId ?? undefined}
            onReturnToCourse={quickCreateCourseId ? () => setCurrentPage("course-detail") : undefined}
          />
        );
      case "history":
        return <UserHistory {...common} />;
      case "settings":
      case "profile":
        return settings;
      default:
        return <UserHomepage {...common} />;
    }
  };

  return <div className="min-h-screen bg-white">{userRole === "admin" ? renderAdminPage() : renderUserPage()}</div>;
}
