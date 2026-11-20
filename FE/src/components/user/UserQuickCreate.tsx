import { useState, useRef, useCallback, useEffect } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import { FileText, Video as VideoIcon, HelpCircle, Layers } from "lucide-react";
import { Card } from "../ui/card";
import Quiz from "../create/quiz/CreateQuiz";
import Document from "../create/CreateDocument";
import Flashcard from "../create/CreateFlashcard";
import Video from "../create/CreateVideo";
import CourseContextBar from "../shared/CourseContextBar";
import { canManageCourseContent, getCurrentUserRole } from "../../services/permissions";

interface UserQuickCreateProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
  /** Course to preselect in the "Target Course" selector (e.g. when opened from CourseDetail). */
  initialCourseId?: string;
  /** When provided, the user is sent back to CourseDetail after saving or via "Back to Course". */
  onReturnToCourse?: () => void;
}

type UnsavedCheckFunction = () => boolean;
type ResetFunction = () => void;

export default function UserQuickCreate({
  onNavigate,
  onSignOut,
  initialCourseId,
  onReturnToCourse,
  currentUser,
}: UserQuickCreateProps) {
  // --- STATE ---
  const [currentPage] = useState("quick-create");
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [aiPrompt, setAiPrompt] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [isPublic, setIsPublic] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [chatMessages, setChatMessages] = useState<
    { role: string; content: string }[]
  >([
    {
      role: "assistant",
      content:
        "Hi! I can help you create study materials. What would you like to create today?",
    },
  ]);
  const [activeCreator, setActiveCreator] = useState<string | null>(null);
  // Only instructors/admins may attach content to a course; learners always create personal content
  const [canAttachToCourse] = useState(() => canManageCourseContent(getCurrentUserRole()));
  // Course every newly created item is attached to ("" means personal content)
  const [targetCourseId, setTargetCourseId] = useState(initialCourseId ?? "");
  const effectiveCourseId = canAttachToCourse ? targetCourseId || undefined : undefined;

  // --- REFS ---
  // Ref to communicate with child components for unsaved data
  const unsavedDataCheckRef = useRef<UnsavedCheckFunction | null>(null);
  const resetCreatorDataRef = useRef<ResetFunction | null>(null);
  const creationAreaRef = useRef<HTMLDivElement>(null);

  // --- CONFIG ---
  const contentTypes = [
    {
      id: "quiz",
      label: "Quiz",
      icon: HelpCircle,
      color: "#545ae8",
      description: "Test your knowledge",
    },
    {
      id: "document",
      label: "Document",
      icon: FileText,
      color: "#49bbbd",
      description: "Study notes & guides",
    },
    {
      id: "flashcard",
      label: "Flashcards",
      icon: Layers,
      color: "#f48c06",
      description: "Quick review cards",
    },
    {
      id: "video",
      label: "Video",
      icon: VideoIcon,
      color: "#e63946",
      description: "Video with notes",
    },
  ];
  
  // --- EFFECTS: BROWSER PROTECTION ---
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const checkFunction = unsavedDataCheckRef.current;
      // If there are unsaved changes, prevent immediate reload/close
      if (checkFunction && checkFunction()) {
        e.preventDefault();
        e.returnValue = ""; // Required for Chrome
        return "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [activeCreator]);

  // --- EFFECTS: AUTO SCROLL ---
  useEffect(() => {
    if (activeCreator && creationAreaRef.current) {
      setTimeout(() => {
        const element = creationAreaRef.current;
        if (!element) return;
        const elementPosition = element.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.scrollY;
        const headerOffset = 120; 
        window.scrollTo({
          top: offsetPosition - headerOffset,
          behavior: "smooth"
        });
      }, 100); 
    }
  }, [activeCreator]);

  // --- HANDLERS: NAVIGATION WRAPPERS ---

  /** Asks for confirmation when the active creator has unsaved changes. @returns true when it is safe to leave. */
  const confirmLeaveWithUnsavedChanges = (): boolean => {
    const checkFunction = unsavedDataCheckRef.current;
    
    // Check for unsaved data
    if (checkFunction && checkFunction()) {
      const confirmLeave = window.confirm(
        "You have unsaved changes. Are you sure you want to leave? Your changes will be lost."
      );
      if (!confirmLeave) return false; // Stay on page

      // If confirming leave, reset child data
      if (resetCreatorDataRef.current) {
        resetCreatorDataRef.current();
      }
    }
    
    return true;
  };

  // Wrapper for internal navigation to check for unsaved changes
  const handleInternalNavigate = (page: string) => {
    if (confirmLeaveWithUnsavedChanges()) onNavigate(page);
  };

  /** Returns to the originating CourseDetail screen after the unsaved-changes check. */
  const handleReturnToCourse = () => {
    if (onReturnToCourse && confirmLeaveWithUnsavedChanges()) onReturnToCourse();
  };

  const handleInternalSignOut = () => {
    const checkFunction = unsavedDataCheckRef.current;
    if (checkFunction && checkFunction()) {
      const confirmSignOut = window.confirm(
        "You have unsaved changes. Are you sure you want to sign out? Your changes will be lost."
      );
      if (!confirmSignOut) return;
    }
    onSignOut();
  };

  // --- HANDLERS: CREATOR SWITCHING ---

  const checkAndSwitchCreator = useCallback(
    (nextCreatorId: string | null) => {
      if (activeCreator && activeCreator !== nextCreatorId) {
        const checkFunction = unsavedDataCheckRef.current;

        if (checkFunction && checkFunction()) {
          const confirmSwitch = window.confirm(
            "You have unsaved data in the current creator. Switching will discard this data. Are you sure you want to continue?"
          );
          if (!confirmSwitch) {
            return;
          }

          const resetFunction = resetCreatorDataRef.current;
          if (resetFunction) {
            resetFunction();
          }
        }
      }

      unsavedDataCheckRef.current = null;
      resetCreatorDataRef.current = null;

      setActiveCreator(nextCreatorId);
    },
    [activeCreator]
  );

  const handleCreationSuccess = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    (contentId: string) => {
      setActiveCreator(null);
      // Opened from CourseDetail: go back there so the new item shows up immediately
      if (onReturnToCourse) onReturnToCourse();
      else onNavigate("history");
    },
    [onNavigate, onReturnToCourse]
  );

  const handleCardClick = (typeId: string) => {
    checkAndSwitchCreator(typeId);
  };

  const handleCreatorBack = () => {
    checkAndSwitchCreator(null);
  };

  // --- RENDER ---
  return (
    <div className="min-h-screen bg-white relative">
      <NavigationHeader
        onNavigate={handleInternalNavigate} 
        onSignOut={handleInternalSignOut}
        currentPage={currentPage}
        currentUser={currentUser ?? { name: "User", email: "" }}
        isAdmin={false}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {/* Header */}
        <div className="mb-12">
          <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
            Create Study Materials
          </h1>
          <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
            Create and share your own learning content
          </p>
        </div>

        {/* Target course selector (instructors/admins only; it also loads the course options) */}
        {canAttachToCourse && (
          <CourseContextBar
            value={targetCourseId}
            onChange={setTargetCourseId}
            onReturnToCourse={onReturnToCourse ? handleReturnToCourse : undefined}
          />
        )}

        {/* Content Type Cards */}
        <div className="grid grid-cols-4 gap-6 mb-12">
          {contentTypes.map((type) => {
            const Icon = type.icon;
            const isActive = activeCreator === type.id;

            const activeBorderClass = isActive
              ? "border-2 border-[#49bbbd] shadow-xl"
              : "border border-gray-200";

            return (
              <Card
                key={type.id}
                onClick={() => handleCardClick(type.id)}
                className={`cursor-pointer p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] transition-all 
                            ${activeBorderClass} 
                            hover:shadow-xl hover:border-[#49bbbd] hover:border-2`}
              >
                <div
                  className="p-4 rounded-[12px] w-fit mb-4"
                  style={{ backgroundColor: `${type.color}20` }}
                >
                  <Icon className="size-8" style={{ color: type.color }} />
                </div>
                <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-2">
                  {type.label}
                </h3>
                <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                  {type.description}
                </p>
              </Card>
            );
          })}
        </div>

        {/* --- CREATION AREA --- */}
        <div ref={creationAreaRef} className="w-full relative">
          <div className="mb-12">
            {/* Quiz */}
            <div className={activeCreator === "quiz" ? "block" : "hidden"}>
              <Quiz
                onBack={handleCreatorBack}
                onCheckUnsavedDataRef={
                  activeCreator === "quiz" ? unsavedDataCheckRef : null
                }
                onResetDataRef={
                  activeCreator === "quiz" ? resetCreatorDataRef : null
                }
                onSuccess={handleCreationSuccess}
                courseId={effectiveCourseId}
              />
            </div>
            {/* Document */}
            <div className={activeCreator === "document" ? "block" : "hidden"}>
              <Document
                onBack={handleCreatorBack}
                onCheckUnsavedDataRef={
                  activeCreator === "document" ? unsavedDataCheckRef : null
                }
                onResetDataRef={
                  activeCreator === "document" ? resetCreatorDataRef : null
                }
                onSuccess={handleCreationSuccess}
                courseId={effectiveCourseId}
              />
            </div>

            {/* Flashcard */}
            <div className={activeCreator === "flashcard" ? "block" : "hidden"}>
              <Flashcard
                onBack={handleCreatorBack}
                onCheckUnsavedDataRef={
                  activeCreator === "flashcard" ? unsavedDataCheckRef : null
                }
                onResetDataRef={
                  activeCreator === "flashcard" ? resetCreatorDataRef : null
                }
                onSuccess={handleCreationSuccess}
                courseId={effectiveCourseId}
              />
            </div>

            {/* Video */}
            <div className={activeCreator === "video" ? "block" : "hidden"}>
              <Video
                onBack={handleCreatorBack}
                onCheckUnsavedDataRef={
                  activeCreator === "video" ? unsavedDataCheckRef : null
                }
                onResetDataRef={
                  activeCreator === "video" ? resetCreatorDataRef : null
                }
                onSuccess={handleCreationSuccess}
                courseId={effectiveCourseId}
              />
            </div>

            {!activeCreator && (
              <p className="text-gray-500 text-center py-10">
                Select a content type above to start creating.
              </p>
            )}
          </div>

          {/* Floating AI Button (Quiz Only) */}
          {activeCreator === "quiz" && (
            <div
              style={{
                position: 'absolute',
                top: '50%',          
                right: '-140px',      
                transform: 'translateY(-50%)',
                zIndex: 50
              }}
            >
              <button
                disabled={true}
                className="
                  relative flex items-center justify-center
                  bg-[#252641] 
                  rounded-[30px]
                  shadow-[0_8px_30px_rgb(0,0,0,0.2)]
                  border-[4px] border-white/30
                  group transition-all duration-300
                  hover:scale-105
                  cursor-not-allowed
                "
                style={{ width: '100px', height: '100px' }}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent rounded-[26px] opacity-50"></div>
                <span 
                  className="font-['Poppins',sans-serif] text-white font-black tracking-wider drop-shadow-md"
                  style={{ fontSize: '70px', lineHeight: 1 }}
                >
                  AI
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}