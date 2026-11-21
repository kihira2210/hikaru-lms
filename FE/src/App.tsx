import React, { useState } from "react";
import DocumentViewer from "./components/view/ViewDocument";
import ViewQuiz from "./components/view/ViewQuiz";
import VideoViewer from "./components/view/ViewVideo";
import FlashcardViewer from "./components/view/ViewFlashcard";
import VideoEditor from "./components/edit/EditVideo";
import AuthPage from "./components/AuthPage";
import AdminHomepage from "./components/admin/AdminHomepage";
import AdminMyOrganization from "./components/admin/AdminMyOrganization";
import AdminManageUsers from "./components/admin/AdminManageUsers";
import AdminLibrary from "./components/admin/AdminLibrary";
import AdminCourse from "./components/admin/AdminCourse";
import AdminReport from "./components/admin/AdminReport";
import AdminQuickCreate from "./components/admin/AdminQuickCreate";
import UserHomepage from "./components/user/UserHomepage";
import UserMyOrganization from "./components/user/UserMyOrganization";
import UserQuickCreate from "./components/user/UserQuickCreate";
import UserDashboard from "./components/user/UserDashboard";
import UserHistory from "./components/user/UserHistory";
import UserSettings from "./components/user/UserSettings";
import UserProfile from "./components/shared/UserProfile";
import CourseDetail from "./components/user/CourseDetail";
import OrganizationCourses from "./components/user/OrganizationCourses";
import { tokenStorage } from "./services/httpClient";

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
  const [selectedDocument, setSelectedDocument] = useState<string | null>(null);
  const [selectedQuiz, setSelectedQuiz] = useState<string | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);
  const [selectedFlashcard, setSelectedFlashcard] = useState<string | null>(null);
  // Page a learner returns to when leaving a content viewer (course detail, dashboard, ...)
  const [viewerReturnPage, setViewerReturnPage] = useState("home");
  // Course preselected in QuickCreate when it is opened from CourseDetail (null otherwise)
  const [quickCreateCourseId, setQuickCreateCourseId] = useState<string | null>(null);
  // Organization scope of the staff course list (undefined = all organizations)
  const [selectedOrgId, setSelectedOrgId] = useState<string | undefined>(undefined);
  // List screen CourseDetail's "Back" button returns to (home, organization-courses or course)
  const [courseReturnPage, setCourseReturnPage] = useState("home");

  const handleSignIn = (role: "admin" | "user", user?: any) => {
    if (user) {
      setCurrentUser({
        name: user.fullName || user.email || "User",
        email: user.email || "",
        avatar: user.avatarUrl || "",
      });
    }
    setIsAuthenticated(true);
    setUserRole(role);
    setCurrentPage("home");
  };

  /** Refreshes the cached display name after the learner edits their profile. */
  const handleProfileUpdated = (fullName: string) => setCurrentUser((prev) => ({ ...prev, name: fullName }));

  const handleSignOut = () => {
    setIsAuthenticated(false);
    setCurrentPage("signin");
  };

  const navigateTo = (page: string, data?: any) => {
    console.debug("navigateTo", { page, data });
    if (page.startsWith("view-") && !currentPage.startsWith("view-")) {
      setViewerReturnPage(currentPage);
    }
    setCurrentPage(page);
    if (page === "course") {
      // Organization cards pass { orgId }; the top-nav "Courses" item clears the scope
      setSelectedOrgId(data && typeof data === "object" && data.orgId ? String(data.orgId) : undefined);
    }
    if (page === "course-detail" && data) {
      setSelectedCourse(data);
      // Remember the list screen the course was opened from (viewers/QuickCreate return here directly)
      if (!currentPage.startsWith("view-") && currentPage !== "quick-create" && currentPage !== "course-detail") {
        setCourseReturnPage(currentPage);
      }
    } else if (page === "view-document" && data) {
      setSelectedDocument(data as string);
    } else if (page === "view-quiz" && data) {
      setSelectedQuiz(data as string);
    } else if (page === "view-video" && data) {
      setSelectedVideo(data as string);
    } else if (page === "view-flashcard" && data) {
      setSelectedFlashcard(data as string);
    } else if (page === "organization-courses" && data) {
      setSelectedOrganization(data);
    } else if (page === "quick-create") {
      // Only an explicit { courseId } carries course context; other entries start fresh
      setQuickCreateCourseId(data && typeof data === "object" && data.courseId ? String(data.courseId) : null);
    }
  };

  if (!isAuthenticated) {
    return <AuthPage onSignIn={handleSignIn} />;
  }

  /** Course-context props for QuickCreate; "Back"/save returns to CourseDetail when set. */
  const quickCreateCourseProps = quickCreateCourseId
    ? { initialCourseId: quickCreateCourseId, onReturnToCourse: () => setCurrentPage("course-detail") }
    : {};

  /** Back-button label of CourseDetail for each origin screen. */
  const COURSE_BACK_LABELS: Record<string, string> = {
    home: "Back to My Courses",
    "organization-courses": "Back to Organization Courses",
    course: "Back to Courses",
  };
  const courseDetailBackProps = {
    onBack: () => setCurrentPage(courseReturnPage),
    backLabel: COURSE_BACK_LABELS[courseReturnPage] ?? "Back",
  };

  const renderPage = () => {
    if (userRole === "admin") {
      switch (currentPage) {
        case "home":
          return <AdminHomepage onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "organization":
          return <AdminMyOrganization onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "manage-users":
          return <AdminManageUsers onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "library":
          return <AdminLibrary onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "course":
          return <AdminCourse onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} selectedOrgId={selectedOrgId} />;
        case "course-detail":
          return <CourseDetail {...courseDetailBackProps} course={selectedCourse} onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} isAdmin={true} />;
        case "report":
          return <AdminReport onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "quick-create":
          return <AdminQuickCreate {...quickCreateCourseProps} onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "settings":
          // Staff share the API-backed settings screen (GET/PATCH /user/me) with learners
          return <UserSettings onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} onProfileUpdated={handleProfileUpdated} isAdmin={true} />;
        case "profile":
          return <UserProfile onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} isAdmin={true} />;
        case "view-quiz":
          return selectedQuiz ? (
            <ViewQuiz
              contentId={selectedQuiz}
              onBack={() => setCurrentPage(viewerReturnPage)}
              onEdit={(id: string) => navigateTo("quick-create", id)}
              onNavigate={navigateTo}
              onSignOut={handleSignOut}
              currentUser={currentUser}
            />
          ) : (
            <AdminLibrary onNavigate={navigateTo} onSignOut={handleSignOut} />
          );
        case "view-document":
          return selectedDocument ? (
            <DocumentViewer
              contentId={selectedDocument}
              onBack={() => setCurrentPage(viewerReturnPage)}
              onEdit={(id: string) => navigateTo("quick-create", id)}
              onNavigate={navigateTo}
              onSignOut={handleSignOut}
              currentUser={currentUser}
              isAdmin={true}
            />
          ) : (
            <AdminLibrary onNavigate={navigateTo} onSignOut={handleSignOut} />
          );
        case "view-video":
          return selectedVideo ? (
            <VideoViewer
              contentId={selectedVideo}
              onBack={() => setCurrentPage(viewerReturnPage)}
              onNavigate={navigateTo}
              onSignOut={handleSignOut}
              currentUser={currentUser}
              isAdmin={true}
            />
          ) : (
            <AdminLibrary onNavigate={navigateTo} onSignOut={handleSignOut} />
          );
        case "view-flashcard":
          return selectedFlashcard ? (
            <FlashcardViewer
              contentId={selectedFlashcard}
              onBack={() => setCurrentPage(viewerReturnPage)}
              onNavigate={navigateTo}
              onSignOut={handleSignOut}
              currentUser={currentUser}
              isAdmin={true}
            />
          ) : (
            <AdminLibrary onNavigate={navigateTo} onSignOut={handleSignOut} />
          );

        default:
          return <AdminHomepage onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
      }
    } else {
      switch (currentPage) {
        case "home":
          return <UserHomepage onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "organization":
          return <UserMyOrganization onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "organization-courses":
          return <OrganizationCourses organization={selectedOrganization} onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "quick-create":
          return <UserQuickCreate {...quickCreateCourseProps} onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "dashboard":
          return <UserDashboard onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "history":
          return <UserHistory onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "view-quiz":
          return selectedQuiz ? (
            <ViewQuiz
              contentId={selectedQuiz}
              onBack={() => setCurrentPage(viewerReturnPage)}
              onEdit={(id: string) => navigateTo("quick-create", id)}
              onNavigate={navigateTo}
              onSignOut={handleSignOut}
              currentUser={currentUser}
              isAdmin={false}
            />
          ) : (
            <UserDashboard onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />
          );
        case "view-document":
          return selectedDocument ? (
            <DocumentViewer
              contentId={selectedDocument}
              onBack={() => setCurrentPage(viewerReturnPage)}
              onEdit={(id: string) => navigateTo("quick-create", id)}
              onNavigate={navigateTo}
              onSignOut={handleSignOut}
              currentUser={currentUser}
              isAdmin={false}
            />
          ) : (
            <UserHistory onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />
          );
        case "view-video":
          return selectedVideo ? (
            <VideoViewer
              contentId={selectedVideo}
              onBack={() => setCurrentPage(viewerReturnPage)}
              onNavigate={navigateTo}
              onSignOut={handleSignOut}
              currentUser={currentUser}
              isAdmin={false}
            />
          ) : (
            <UserHistory onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />
          );
        case "view-flashcard":
          return selectedFlashcard ? (
            <FlashcardViewer
              contentId={selectedFlashcard}
              onBack={() => setCurrentPage(viewerReturnPage)}
              onNavigate={navigateTo}
              onSignOut={handleSignOut}
              currentUser={currentUser}
              isAdmin={false}
            />
          ) : (
            <UserHistory onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />
          );

        // Learners view and edit their profile inside Settings ("profile" kept as an alias)
        case "settings":
        case "profile":
          return <UserSettings onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} onProfileUpdated={handleProfileUpdated} />;
        case "course-detail":
          return <CourseDetail {...courseDetailBackProps} course={selectedCourse} onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        default:
          return <UserHomepage onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
      }
    }
  };

  return <div className="min-h-screen bg-white">{renderPage()}</div>;
}
