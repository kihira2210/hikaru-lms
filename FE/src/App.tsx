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
import AdminSettings from "./components/admin/AdminSettings";
import UserHomepage from "./components/user/UserHomepage";
import UserMyOrganization from "./components/user/UserMyOrganization";
import UserQuickCreate from "./components/user/UserQuickCreate";
import UserDashboard from "./components/user/UserDashboard";
import UserHistory from "./components/user/UserHistory";
import UserSettings from "./components/user/UserSettings";
import UserProfile from "./components/shared/UserProfile";
import CourseDetail from "./components/user/CourseDetail";
import ContentInteraction from "./components/user/ContentInteraction";
import OrganizationCourses from "./components/user/OrganizationCourses";

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<"admin" | "user">("user");
  const [currentUser, setCurrentUser] = useState({
    name: "Lina",
    email: "lina@example.com",
    avatar: "",
  });
  const [currentPage, setCurrentPage] = useState("home");
  const [selectedCourse, setSelectedCourse] = useState<any>(null);
  const [selectedContent, setSelectedContent] = useState<any>(null);
  const [selectedOrganization, setSelectedOrganization] = useState<any>(null);
  const [selectedDocument, setSelectedDocument] = useState<string | null>(null);
  const [selectedQuiz, setSelectedQuiz] = useState<string | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);
  const [selectedFlashcard, setSelectedFlashcard] = useState<string | null>(null);

  const handleSignIn = (role: "admin" | "user", user?: any) => {
    if (user) {
      setCurrentUser({
        name: user.fullName || user.username || "Learner",
        email: user.email || "",
        avatar: user.avatarUrl || "",
      });
    }
    setIsAuthenticated(true);
    setUserRole(role);
    setCurrentPage("home");
  };

  const handleSignOut = () => {
    setIsAuthenticated(false);
    setCurrentPage("signin");
  };

  const navigateTo = (page: string, data?: any) => {
    console.debug("navigateTo", { page, data });
    setCurrentPage(page);
    if (page === "course-detail" && data) {
      setSelectedCourse(data);
    } else if (page === "content-interaction" && data) {
      setSelectedContent(data);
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
    }
  };

  if (!isAuthenticated) {
    return <AuthPage onSignIn={handleSignIn} />;
  }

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
          return <AdminCourse onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "report":
          return <AdminReport onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "quick-create":
          return <AdminQuickCreate onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "settings":
          return <AdminSettings onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "profile":
          return <UserProfile onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} isAdmin={true} />;
        case "view-quiz":
          return selectedQuiz ? (
            <ViewQuiz
              contentId={selectedQuiz}
              onBack={() => setCurrentPage("library")}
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
              onBack={() => setCurrentPage("library")}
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
              onBack={() => setCurrentPage("library")}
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
              onBack={() => setCurrentPage("library")}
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
          return <UserQuickCreate onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "dashboard":
          return <UserDashboard onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "history":
          return <UserHistory onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "view-document":
          return selectedDocument ? (
            <DocumentViewer
              contentId={selectedDocument}
              onBack={() => setCurrentPage("library")}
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
              onBack={() => setCurrentPage("history")}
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
              onBack={() => setCurrentPage("history")}
              onNavigate={navigateTo}
              onSignOut={handleSignOut}
              currentUser={currentUser}
              isAdmin={false}
            />
          ) : (
            <UserHistory onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />
          );

        case "settings":
          return <UserSettings onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "profile":
          return <UserProfile onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} isAdmin={false} />;
        case "course-detail":
          return <CourseDetail course={selectedCourse} onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        case "content-interaction":
          return <ContentInteraction content={selectedContent} onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
        default:
          return <UserHomepage onNavigate={navigateTo} onSignOut={handleSignOut} currentUser={currentUser} />;
      }
    }
  };

  return <div className="min-h-screen bg-white">{renderPage()}</div>;
}
