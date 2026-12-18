import { useEffect, useState } from "react";
import { toast } from "sonner";
import DocumentViewer from "./components/view/ViewDocument";
import ViewQuiz from "./components/view/ViewQuiz";
import ViewAttemptResult from "./components/view/ViewAttemptResult";
import VideoViewer from "./components/view/ViewVideo";
import FlashcardViewer from "./components/view/ViewFlashcard";
import type { MaterialNavigation, MaterialReturnTarget } from "./components/shared/RelatedStudyMaterial";
import AuthPage from "./components/AuthPage";
import AdminOrganizations from "./components/admin/AdminOrganizations";
import AdminManageUsers from "./components/admin/AdminManageUsers";
import AdminReport from "./components/admin/AdminReport";
import UserMyOrganization from "./components/user/UserMyOrganization";
import UserQuickCreate from "./components/user/UserQuickCreate";
import UserDashboard from "./components/user/UserDashboard";
import UserHistory from "./components/user/UserHistory";
import UserLibrary from "./components/user/UserLibrary";
import UserSettings from "./components/user/UserSettings";
import CourseDetail from "./components/user/CourseDetail";
import OrganizationCourses from "./components/user/OrganizationCourses";
import ContentEditorPage, { EDIT_ROUTES, editKindOf } from "./components/edit/ContentEditorPage";
import type { ContentKind } from "./types/content";
import { ACCOUNT_LOCKED_MESSAGE, SESSION_REVOKED_EVENT, tokenStorage } from "./services/httpClient";
import { restoreSession } from "./services/sessionRestore";
import SessionRestoreScreen from "./components/shared/SessionRestoreScreen";

/** Back-button label of CourseDetail for each origin screen. */
const COURSE_BACK_LABELS: Record<string, string> = {
  home: "Back to Dashboard",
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
  // True while stored tokens are verified after a reload (F5), to avoid flashing AuthPage
  const [isRestoringSession, setIsRestoringSession] = useState(() => tokenStorage.hasStoredSession());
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
  // Attempt result a recommended material's "Back" reopens (null = use viewerReturnPage)
  const [materialReturn, setMaterialReturn] = useState<MaterialReturnTarget | null>(null);
  // Page a full-screen editor returns to (a viewer, CourseDetail, Library or History)
  const [editorReturnPage, setEditorReturnPage] = useState("home");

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

  /** Drops all signed-in UI state and shows the sign-in screen. */
  const resetToSignIn = () => {
    setCurrentUser({ name: "", email: "", avatar: "" });
    setSelectedContentId(null);
    setIsAuthenticated(false);
    setCurrentPage("signin");
  };

  /** Signs out: wipes both tokens and the cached profile so a reload stays on AuthPage. */
  const handleSignOut = () => { tokenStorage.clearSession(); resetToSignIn(); };

  // Restore the stored session once on mount (refreshes an expired access token if needed)
  useEffect(() => {
    if (!isRestoringSession) return;
    let cancelled = false;
    restoreSession().then((restored) => {
      if (cancelled) return;
      if (restored) handleSignIn(restored.workspace, restored.user);
      setIsRestoringSession(false);
    });
    return () => { cancelled = true; };
  }, []);

  // Sign out at once when the account is locked or the refresh token is no longer valid
  useEffect(() => {
    const onSessionRevoked = (event: Event) => {
      const message = (event as CustomEvent<{ message?: string }>).detail?.message || ACCOUNT_LOCKED_MESSAGE;
      resetToSignIn();
      // A fixed toast id collapses parallel 403 responses into a single notification
      toast.error(message, { id: SESSION_REVOKED_EVENT });
    };
    window.addEventListener(SESSION_REVOKED_EVENT, onSessionRevoked);
    return () => window.removeEventListener(SESSION_REVOKED_EVENT, onSessionRevoked);
  }, []);

  /** Viewer and editor pages never become a "return to" target of each other. */
  const isContentPage = (page: string) => page.startsWith("view-") || page.startsWith("edit-");

  const navigateTo = (page: string, data?: any) => {
    if (page.startsWith("view-") && !isContentPage(currentPage)) setViewerReturnPage(currentPage);
    if (page.startsWith("edit-") && !currentPage.startsWith("edit-")) setEditorReturnPage(currentPage);
    setCurrentPage(page);
    if (page === "course-detail" && data) {
      setSelectedCourse(data);
      // Remember the list screen the course was opened from (viewers/QuickCreate return here directly)
      if (!isContentPage(currentPage) && currentPage !== "quick-create" && currentPage !== "course-detail") {
        setCourseReturnPage(currentPage);
      }
    } else if (isContentPage(page) && data) {
      const nav = typeof data === "object" ? (data as MaterialNavigation) : null;
      setSelectedContentId(String(nav ? nav.id : data));
      // Only viewer entries reset the target, so an editor round-trip keeps it
      if (page.startsWith("view-")) setMaterialReturn(nav?.returnTo ?? null);
    } else if (page === "organization-courses" && data) {
      setSelectedOrganization(data);
    } else if (page === "quick-create") {
      // Only an explicit { courseId } carries course context; other entries start fresh
      setQuickCreateCourseId(data && typeof data === "object" && data.courseId ? String(data.courseId) : null);
    }
  };

  if (isRestoringSession) return <SessionRestoreScreen />;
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

  /** Leaves a viewer: back to the attempt result it was recommended from, else to its origin page. */
  const handleViewerBack = () => {
    if (materialReturn && currentPage !== materialReturn.page) {
      setSelectedContentId(materialReturn.contentId);
      setCurrentPage(materialReturn.page);
    } else {
      setCurrentPage(viewerReturnPage);
    }
    setMaterialReturn(null);
  };

  /** Renders the content viewer for the selected item, or falls back to History. */
  const renderViewer = () => {
    if (!selectedContentId) return <UserHistory {...common} />;
    /** Every viewer opens the same full-screen editor route of its kind. */
    const editAs = (kind: ContentKind) => (id: string) => navigateTo(EDIT_ROUTES[kind], id);
    const viewerProps = { ...common, contentId: selectedContentId, onBack: handleViewerBack, isAdmin: false };
    switch (currentPage) {
      case "view-quiz":
        return <ViewQuiz {...viewerProps} onEdit={editAs("quiz")} />;
      case "view-attempt":
        // contentId carries the attempt ID here (opened from History > Completed)
        return <ViewAttemptResult key={selectedContentId} {...viewerProps} />;
      case "view-document":
        return <DocumentViewer {...viewerProps} onEdit={editAs("document")} />;
      case "view-video":
        return <VideoViewer {...viewerProps} onEdit={editAs("video")} />;
      default:
        return <FlashcardViewer {...viewerProps} onEdit={editAs("flashcard")} />;
    }
  };

  /** Renders the full-screen editor of the selected item. */
  const renderEditor = (kind: ContentKind) => {
    if (!selectedContentId) return <UserHistory {...common} />;
    // After a deletion the viewer we came from no longer exists: go back to its origin instead
    const afterDelete = editorReturnPage.startsWith("view-") ? viewerReturnPage : editorReturnPage;
    return (
      <ContentEditorPage
        key={selectedContentId}
        {...common}
        kind={kind}
        contentId={selectedContentId}
        onDone={() => setCurrentPage(editorReturnPage)}
        onDeleted={() => setCurrentPage(afterDelete)}
      />
    );
  };

  /** User workspace: learning plus organization/course ownership. */
  const renderUserPage = () => {
    if (currentPage.startsWith("view-")) return renderViewer();
    const editKind = editKindOf(currentPage);
    if (editKind) return renderEditor(editKind);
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
        // "home" (logo, sign-in) lands on the real-data dashboard; the former mock homepage is gone
        return <UserDashboard {...common} />;
    }
  };

  return <div className="min-h-screen bg-white">{userRole === "admin" ? renderAdminPage() : renderUserPage()}</div>;
}
