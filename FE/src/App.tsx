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

  // Seed sample document entry in localStorage to test the document viewer
  React.useEffect(() => {
    const sampleDoc = {
      id: "sample-khmt-3.5",
      title: "Lộ trình 3.5 năm KHMT (Sample)",
      description: "test pdf.",
      fileName: "Lộ trình 3.5 năm KHMT (1).pdf",
      fileType: "application/pdf",
      fileSize: 1024,
      createdAt: new Date().toISOString(),
    };
    try {
      const existing = localStorage.getItem("documents_sets");
      if (!existing) {
        localStorage.setItem("documents_sets", JSON.stringify([sampleDoc]));
        console.debug("Seeded sample document 'sample-khmt-3.5' into localStorage");
      } else {
        // Ensure sample exists if other documents are present
          try {
          const parsed: any[] = JSON.parse(existing);
          const hasSample = parsed.some((p) => p.id === "sample-khmt-3.5");
          if (!hasSample) {
            parsed.push(sampleDoc);
            localStorage.setItem("documents_sets", JSON.stringify(parsed));
            console.debug("Appended sample document 'sample-khmt-3.5' into localStorage");
          }
        } catch (err) {
          console.error("Failed to parse existing documents_sets", err);
        }
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  // Seed sample quiz data
  React.useEffect(() => {
    const sampleQuiz = {
      id: "sample-quiz-1",
      title: "Javascript Mastery Final Quiz",
      description: "Test your knowledge on Javascript fundamentals.",
      progress: 8,
      questions: [
        { id: "q1", text: "Which keyword is used to declare a variable that cannot be reassigned in JavaScript?", isMultipleChoice: false, answers: [ { id: "a1", text: "var" }, { id: "a2", text: "let" }, { id: "a3", text: "const", isCorrect: true }, { id: "a4", text: "define" } ] },
        { id: "q2", text: "What does const mean?", isMultipleChoice: false, answers: [ { id: "a1", text: "Constant value", isCorrect: true }, { id: "a2", text: "Block scoped" } ] },
      ],
    };

    const sampleQuizDb = {
      id: "sample-quiz-db-1",
      title: "Database Design Basics",
      description: "Quick 5-question quiz on database design fundamentals.",
      progress: 0,
      questions: [
        {
          id: "db-q1",
          text: "What is normalization in database design?",
          isMultipleChoice: false,
          answers: [
            { id: "a1", text: "Splitting tables to reduce redundancy", isCorrect: true },
            { id: "a2", text: "Combining all data into one table" },
            { id: "a3", text: "Encrypting sensitive fields" },
            { id: "a4", text: "Backing up the database" },
          ],
        },
        {
          id: "db-q2",
          text: "Which normal form requires that a table has no partial dependencies?",
          isMultipleChoice: false,
          answers: [
            { id: "a1", text: "1NF (First Normal Form)" },
            { id: "a2", text: "2NF (Second Normal Form)", isCorrect: true },
            { id: "a3", text: "3NF (Third Normal Form)" },
            { id: "a4", text: "BCNF (Boyce–Codd Normal Form)" },
          ],
        },
        {
          id: "db-q3",
          text: "What is a primary key?",
          isMultipleChoice: false,
          answers: [
            { id: "a1", text: "A field used to store large text" },
            { id: "a2", text: "A unique identifier for a record", isCorrect: true },
            { id: "a3", text: "A key used to encrypt the database" },
            { id: "a4", text: "A field that references another table" },
          ],
        },
        {
          id: "db-q4",
          text: "Which SQL constraint ensures referential integrity between two tables?",
          isMultipleChoice: false,
          answers: [
            { id: "a1", text: "UNIQUE" },
            { id: "a2", text: "CHECK" },
            { id: "a3", text: "FOREIGN KEY", isCorrect: true },
            { id: "a4", text: "NOT NULL" },
          ],
        },
        {
          id: "db-q5",
          text: "When should you choose denormalization?",
          isMultipleChoice: false,
          answers: [
            { id: "a1", text: "When you want to increase redundancy for performance reasons", isCorrect: true },
            { id: "a2", text: "When you need stricter data integrity" },
            { id: "a3", text: "When creating foreign key relationships" },
            { id: "a4", text: "When enforcing column-level security" },
          ],
        },
        {
          id: "db-q6",
          text: "Which of the following are ACID properties?",
          isMultipleChoice: true,
          answers: [
            { id: "a1", text: "Atomicity", isCorrect: true },
            { id: "a2", text: "Consistency", isCorrect: true },
            { id: "a3", text: "Isolation", isCorrect: true },
            { id: "a4", text: "Durability", isCorrect: true },
          ],
        },
      ],
    };

    try {
      const existing = localStorage.getItem("quiz_sets");
      if (!existing) {
        localStorage.setItem("quiz_sets", JSON.stringify([sampleQuiz, sampleQuizDb]));
        console.debug("Seeded sample quizzes into localStorage");
      } else {
        try {
          const parsed: any[] = JSON.parse(existing);
          // Replace or insert sampleQuiz
          const idx1 = parsed.findIndex((p) => p.id === sampleQuiz.id);
          if (idx1 >= 0) parsed[idx1] = sampleQuiz;
          else parsed.push(sampleQuiz);
          // Replace or insert sampleQuizDb
          const idxDb = parsed.findIndex((p) => p.id === sampleQuizDb.id);
          if (idxDb >= 0) parsed[idxDb] = sampleQuizDb;
          else parsed.push(sampleQuizDb);
          localStorage.setItem("quiz_sets", JSON.stringify(parsed));
          console.debug("Updated sample quizzes in localStorage");
        } catch (err) {
          console.error("Failed to parse existing quiz_sets", err);
        }
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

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
