import { useState } from "react";
import DocumentViewer from "./components/view/ViewDocument";
import ViewQuiz from "./components/view/ViewQuiz";
import ViewAttemptResult from "./components/view/ViewAttemptResult";
import VideoViewer from "./components/view/ViewVideo";
import FlashcardViewer from "./components/view/ViewFlashcard";
import type { MaterialNavigation, MaterialReturnTarget } from "./components/shared/RelatedStudyMaterial";
import AuthPage from "./components/AuthPage";
import AdminWorkspace from "./components/admin/AdminWorkspace";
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
import { tokenStorage } from "./services/httpClient";
import { buildUrlFromRoute, defaultRoute, writeUrl, type RouteState } from "./services/urlRouter";
import { routeFromSnapshot, useHistorySync } from "./components/shared/useHistorySync";
import { useSessionLifecycle } from "./components/shared/useSessionLifecycle";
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

  /** Applies a URL-derived route to the navigation state (F5 deep link, Back/Forward). */
  const applyRoute = (route: RouteState) => {
    const { page, orgId, courseId, contentId, fromAttempt } = route;
    setCurrentPage(page);
    if (page === "organization-courses" && orgId) setSelectedOrganization((prev: any) => (prev?.id === orgId ? prev : { id: orgId }));
    if (page === "course-detail" && courseId) {
      const isSame = (prev: any) => String(prev?.id) === courseId && prev?.orgId === orgId;
      // A course opened straight from the URL returns to the Courses list
      setSelectedCourse((prev: any) => (isSame(prev) ? prev : { id: courseId, orgId }));
      if (!isSame(selectedCourse)) setCourseReturnPage("course");
    }
    if (contentId) setSelectedContentId(contentId);
    if (page.startsWith("view-")) setMaterialReturn(fromAttempt ? { page: "view-attempt", contentId: fromAttempt } : null);
    if (page === "quick-create") setQuickCreateCourseId(courseId ?? null);
  };

  /** Opens a workspace after sign-in or session restore, on the given route or its landing page. */
  const handleSignIn = (role: "admin" | "user", user?: any, route?: RouteState) => {
    if (user) {
      setCurrentUser({ name: user.fullName || user.email || "User", email: user.email || "", avatar: user.avatarUrl || "" });
    }
    const target = route ?? defaultRoute(role);
    setIsAuthenticated(true);
    setUserRole(role);
    applyRoute(target);
    writeUrl(buildUrlFromRoute(target), "replace");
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

  const isRestoringSession = useSessionLifecycle({
    onRestored: ({ workspace, user }, route) => handleSignIn(workspace, user, route ?? undefined),
    onRevoked: resetToSignIn,
  });

  /** Viewer and editor pages never become a "return to" target of each other. */
  const isContentPage = (page: string) => page.startsWith("view-") || page.startsWith("edit-");

  const navigateTo = (target: string, data?: any) => {
    // "home" (logo, back links) resolves to the landing page of the current workspace
    const page = target === "home" ? defaultRoute(userRole).page : target;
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

  // Mirror the navigation state into the address bar and follow Back/Forward
  useHistorySync({
    active: !isRestoringSession,
    isAuthenticated,
    workspace: userRole,
    url: buildUrlFromRoute(routeFromSnapshot({ workspace: userRole, page: currentPage, selectedOrganization, selectedCourse, selectedContentId, quickCreateCourseId, materialReturn })),
    onPopRoute: applyRoute,
  });

  if (isRestoringSession) return <SessionRestoreScreen />;
  if (!isAuthenticated) return <AuthPage onSignIn={handleSignIn} />;

  const common = { onNavigate: navigateTo, onSignOut: handleSignOut, currentUser };
  const settings = <UserSettings {...common} onProfileUpdated={handleProfileUpdated} isAdmin={userRole === "admin"} />;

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
            key={quickCreateCourseId ?? "no-course"}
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

  return <div className="min-h-screen bg-white">{userRole === "admin" ? <AdminWorkspace page={currentPage} common={common} settings={settings} /> : renderUserPage()}</div>;
}
