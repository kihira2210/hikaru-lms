import React, { useState, useEffect, useCallback, useRef } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import {
  Search,
  Filter,
  FileText,
  Video,
  HelpCircle,
  Layers,
  Eye,
  MessageCircle,
  Trash2,
} from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Badge } from "../ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";

import QuizEditor from "../edit/EditQuiz";
import QuizViewer from "../view/ViewQuiz";
import DocumentEditor from "../edit/EditDocument";
import DocumentViewer from "../view/ViewDocument";
import FlashcardEditor from "../edit/EditFlashcard";
import FlashcardViewer from "../view/ViewFlashcard";
import VideoEditor from "../edit/EditVideo";
import VideoViewer from "../view/ViewVideo";

// --- INTERFACES ---

interface FlashcardSet {
  id: string;
  title: string;
  description: string;
  cards: { front: string; back: string }[];
}

interface DocumentSet {
  id: string;
  title: string;
  description: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  createdAt: string;
}

interface VideoSet {
  id: string;
  title: string;
  description: string;
  sourceType: "upload" | "youtube";
  createdAt: string;
}

interface QuizSet {
  id: string;
  title: string;
  type: "quiz";
  questionCount: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  questions: any[];
  createdAt: string;
}

interface ContentItem {
  id: string | number;
  title: string;
  type: "flashcard" | "document" | "quiz" | "video";
  course: string;
  created?: string;
  views?: number;
  comments?: number;
  isOwn: boolean;
  cardCount?: number;
  fileName?: string;
  questionCount?: number;
}

interface UserHistoryProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

enum HistoryView {
  LIST = "list",
  EDIT = "edit",
  VIEW = "view",
}

export default function UserHistory({
  onNavigate,
  onSignOut,
}: UserHistoryProps) {
  // --- STATE ---
  const [currentPage] = useState("history");
  const [searchQuery, setSearchQuery] = useState("");

  const [currentView, setCurrentView] = useState<HistoryView>(HistoryView.LIST);
  const [selectedContentId, setSelectedContentId] = useState<string | null>(
    null
  );
  const [selectedContentType, setSelectedContentType] = useState<string | null>(
    null
  );

  const [localContentSets, setLocalContentSets] = useState<ContentItem[]>([]);

  // Ref passed to children components to register their unsaved data check function
  const unsavedCheckRef = useRef<(() => boolean) | null>(null);

  // --- EFFECTS: LOAD DATA ---
  const loadLocalData = useCallback(() => {
    let allContent: ContentItem[] = [];

    // 1. Load Flashcards
    const flashData = localStorage.getItem("flashcards_sets");
    if (flashData) {
      try {
        const rawFlash: FlashcardSet[] = JSON.parse(flashData);
        const formattedFlash: ContentItem[] = rawFlash.map((set) => ({
          id: set.id,
          title: set.title,
          type: "flashcard",
          course: "Flashcard Set",
          created: "just now",
          views: 0,
          comments: 0,
          isOwn: true,
          cardCount: set.cards.length,
        }));
        allContent = [...allContent, ...formattedFlash];
      } catch (error) {
        console.error("Error parsing Flashcard data:", error);
      }
    }

    // 2. Load Documents
    const docData = localStorage.getItem("documents_sets");
    if (docData) {
      try {
        const rawDocs: DocumentSet[] = JSON.parse(docData);
        const formattedDocs: ContentItem[] = rawDocs.map((doc) => ({
          id: doc.id,
          title: doc.title,
          type: "document",
          course: "Document",
          created: new Date(doc.createdAt).toLocaleDateString(),
          views: 0,
          comments: 0,
          isOwn: true,
          fileName: doc.fileName,
        }));
        allContent = [...allContent, ...formattedDocs];
      } catch (error) {
        console.error("Error parsing Document data:", error);
      }
    }

    // 3. Load Videos
    const videoData = localStorage.getItem("videos_sets");
    if (videoData) {
      try {
        const rawVideos: VideoSet[] = JSON.parse(videoData);
        const formattedVideos: ContentItem[] = rawVideos.map((vid) => ({
          id: vid.id,
          title: vid.title,
          type: "video",
          course:
            vid.sourceType === "youtube" ? "YouTube Video" : "Local Video",
          created: new Date(vid.createdAt).toLocaleDateString(),
          views: 0,
          comments: 0,
          isOwn: true,
        }));
        allContent = [...allContent, ...formattedVideos];
      } catch (error) {
        console.error("Error parsing Video data:", error);
      }
    }

    // 4. Load Quizzes
    const quizData = localStorage.getItem("quiz_sets");
    if (quizData) {
      try {
        const rawQuizzes: QuizSet[] = JSON.parse(quizData);
        const formattedQuizzes: ContentItem[] = rawQuizzes.map((quiz) => ({
          id: quiz.id,
          title: quiz.title,
          type: "quiz",
          course: "Quiz Set",
          created: new Date(quiz.createdAt).toLocaleDateString(),
          views: 0,
          comments: 0,
          isOwn: true,
          questionCount: quiz.questionCount,
        }));
        allContent = [...allContent, ...formattedQuizzes];
      } catch (error) {
        console.error("Error parsing Quiz data:", error);
      }
    }

    // Sort newest first
    setLocalContentSets(allContent.reverse());
  }, []);

  useEffect(() => {
    loadLocalData();
    // Listen for storage changes in other tabs or components
    window.addEventListener("storage", loadLocalData);
    return () => window.removeEventListener("storage", loadLocalData);
  }, [loadLocalData]);

  // --- HANDLERS: NAVIGATION ---
  
  // Wrapper for internal navigation to handle unsaved changes
  const handleInternalNavigate = (page: string) => {
    // If in EDIT mode and a check function is registered
    if (currentView === HistoryView.EDIT && unsavedCheckRef.current) {
      if (unsavedCheckRef.current()) {
        const confirmLeave = window.confirm(
          "You have unsaved changes. Are you sure you want to leave? Your changes will be lost."
        );
        if (!confirmLeave) return; // Stay on page
      }
    }
    // Proceed if safe
    unsavedCheckRef.current = null;
    onNavigate(page);
  };

  const handleInternalSignOut = () => {
    if (currentView === HistoryView.EDIT && unsavedCheckRef.current) {
      if (unsavedCheckRef.current()) {
        const confirmSignOut = window.confirm(
          "You have unsaved changes. Are you sure you want to sign out? Your changes will be lost."
        );
        if (!confirmSignOut) return;
      }
    }
    unsavedCheckRef.current = null;
    onSignOut();
  };

  // --- HANDLERS: CONTENT MANAGEMENT ---

  const handleDeleteContent = (
    e: React.MouseEvent,
    id: string | number,
    type: string
  ) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this content?")) return;

    try {
      let key = "";
      if (type === "flashcard") key = "flashcards_sets";
      else if (type === "document") key = "documents_sets";
      else if (type === "video") key = "videos_sets";
      else if (type === "quiz") key = "quiz_sets";

      if (key) {
        const rawData = localStorage.getItem(key);
        if (rawData) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const parsedData: any[] = JSON.parse(rawData);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const updatedData = parsedData.filter((item: any) => item.id !== id);
          localStorage.setItem(key, JSON.stringify(updatedData));
        }
      }
      setLocalContentSets((prev) => prev.filter((item) => item.id !== id));
    } catch (error) {
      console.error("Failed to delete item", error);
      alert("Error deleting item.");
    }
  };

  const handleEditClick = (id: string | number, type: string) => {
    setSelectedContentId(id.toString());
    setSelectedContentType(type);
    setCurrentView(HistoryView.EDIT);
    unsavedCheckRef.current = null; // Reset ref when entering edit mode
  };

  const handleViewClick = (id: string | number, type: string) => {
    setSelectedContentId(id.toString());
    setSelectedContentType(type);
    setCurrentView(HistoryView.VIEW);
  };

  const handleGoBackToListView = () => {
    unsavedCheckRef.current = null;
    loadLocalData(); // Reload data to show updates
    setSelectedContentId(null);
    setSelectedContentType(null);
    setCurrentView(HistoryView.LIST);
  };

  // --- HELPER: UI UTILS ---

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "quiz": return HelpCircle;
      case "document": return FileText;
      case "video": return Video;
      case "flashcard": return Layers;
      default: return FileText;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "quiz": return "#545ae8";
      case "document": return "#49bbbd";
      case "video": return "#e63946";
      case "flashcard": return "#f48c06";
      default: return "#696984";
    }
  };

  const allMyContent = localContentSets.filter((item) =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // --- RENDER ---
  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader
        onNavigate={handleInternalNavigate}
        onSignOut={handleInternalSignOut}
        currentPage={currentPage}
        currentUser={{ name: "Lina", email: "", avatar: "" }}
        isAdmin={false}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {/* VIEW: CONTENT LIST */}
        {currentView === HistoryView.LIST && (
          <>
            <div className="mb-12">
              <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
                My History
              </h1>
              <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
                View your created content and learning progress
              </p>
            </div>

            <div className="flex gap-4 mb-8">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 size-5 text-[#696984]" />
                <Input
                  placeholder="Search your content..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-[60px] pl-12 rounded-[80px]"
                />
              </div>
              <Button
                variant="outline"
                className="h-[60px] px-8 rounded-[80px]"
              >
                <Filter className="size-5 mr-2" />
                Filter
              </Button>
            </div>

            <Tabs defaultValue="my-content" className="w-full">
              <TabsList className="mb-8">
                <TabsTrigger value="my-content" className="cursor-pointer">My Content</TabsTrigger>
                <TabsTrigger value="completed" className="cursor-pointer">Completed</TabsTrigger>
                <TabsTrigger value="in-progress" className="cursor-pointer">In Progress</TabsTrigger>
              </TabsList>

              <TabsContent value="my-content">
                {allMyContent.length === 0 ? (
                  <Card className="p-12 rounded-[20px] shadow-md text-center border-dashed">
                    <div className="p-4 bg-[#f48c06] bg-opacity-10 rounded-full w-fit mx-auto mb-4">
                      <Layers className="size-12 text-[#f48c06]" />
                    </div>
                    <h3 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-2">
                      No Content Created Yet
                    </h3>
                    <p className="font-['Poppins',sans-serif] text-[18px] text-[#696984] mb-6">
                      Go to Quick Create to start building your study materials.
                    </p>
                    <Button
                      onClick={() => onNavigate("quick-create")}
                      className="h-[60px] px-8 rounded-[12px] bg-[#f48c06] hover:bg-[#d67b05] cursor-pointer"
                    >
                      Create Content
                    </Button>
                  </Card>
                ) : (
                  <div className="grid grid-cols-3 gap-6">
                    {allMyContent.map((item) => {
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      const TypeIcon = getTypeIcon(item.type as any);
                      const typeColor = getTypeColor(item.type);
                      return (
                        <Card
                          key={item.id}
                          className="p-6 rounded-[20px] shadow-sm hover:shadow-md transition-all"
                        >
                          <div className="flex items-start justify-between mb-4">
                            <div
                              className="p-3 rounded-[12px]"
                              style={{ backgroundColor: `${typeColor}20` }}
                            >
                              <TypeIcon
                                className="size-6"
                                style={{ color: typeColor }}
                              />
                            </div>
                            <Badge className="bg-[#49bbbd]">My Content</Badge>
                          </div>

                          <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-3 line-clamp-1">
                            {item.title}
                          </h3>

                          {/* Custom Info per Type */}
                          {item.type === "flashcard" && (
                            <p className="font-['Poppins',sans-serif] text-[14px] text-[#f48c06] mb-1 font-medium">
                              {item.cardCount} Cards
                            </p>
                          )}
                          {item.type === "document" && item.fileName && (
                            <p className="font-['Poppins',sans-serif] text-[14px] text-[#49bbbd] mb-1 font-medium truncate">
                              File: {item.fileName}
                            </p>
                          )}
                          {item.type === "video" && (
                            <p className="font-['Poppins',sans-serif] text-[14px] text-[#e63946] mb-1 font-medium truncate">
                              {item.course}
                            </p>
                          )}
                          {item.type === "quiz" && (
                            <p className="font-['Poppins',sans-serif] text-[14px] text-[#545ae8] mb-1 font-medium truncate">
                              {item.questionCount} Questions
                            </p>
                          )}

                          <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-4">
                            {item.type.charAt(0).toUpperCase() +
                              item.type.slice(1)}
                          </p>

                          <div className="flex items-center gap-4 mb-4">
                            <div className="flex items-center gap-2">
                              <Eye className="size-4 text-[#696984]" />
                              <span className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                                {item.views || 0}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <MessageCircle className="size-4 text-[#696984]" />
                              <span className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                                {item.comments || 0}
                              </span>
                            </div>
                          </div>

                          <div className="flex gap-3">
                            <Button
                              variant="outline"
                              className="flex-1 h-[50px] rounded-[12px] cursor-pointer"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEditClick(item.id, item.type);
                              }}
                            >
                              Edit
                            </Button>
                            <Button
                              className="flex-1 h-[50px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c] cursor-pointer"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleViewClick(item.id, item.type);
                              }}
                            >
                              View
                            </Button>
                            <Button
                              variant="outline"
                              className="h-[50px] w-[50px] p-0 rounded-[12px] cursor-pointer"
                              onClick={(e) =>
                                handleDeleteContent(e, item.id, item.type)
                              }
                              title="Delete this content"
                            >
                              <Trash2
                                className="size-5"
                                style={{ color: "red" }}
                              />
                            </Button>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="completed">
                <div className="text-gray-500 text-center py-10">
                  Placeholder for Completed content
                </div>
              </TabsContent>
              <TabsContent value="in-progress">
                <div className="text-gray-500 text-center py-10">
                  Placeholder for In-progress content
                </div>
              </TabsContent>
            </Tabs>
          </>
        )}

        {/* VIEW: EDIT MODE */}
        {currentView === HistoryView.EDIT && selectedContentId && (
          <div className="w-full relative">
            {/* Pass the unsavedCheckRef to child editors */}
            {selectedContentType === "flashcard" && (
              <FlashcardEditor
                contentId={selectedContentId}
                onBack={handleGoBackToListView}
                onSuccess={handleGoBackToListView}
                onCheckUnsavedRef={unsavedCheckRef}
              />
            )}
            {selectedContentType === "document" && (
              <DocumentEditor
                contentId={selectedContentId}
                onBack={handleGoBackToListView}
                onSuccess={handleGoBackToListView}
                onCheckUnsavedRef={unsavedCheckRef}
              />
            )}
            {selectedContentType === "video" && (
              <VideoEditor
                contentId={selectedContentId}
                onBack={handleGoBackToListView}
                onSuccess={handleGoBackToListView}
                onCheckUnsavedRef={unsavedCheckRef}
              />
            )}
            {selectedContentType === "quiz" && (
              <QuizEditor
                contentId={selectedContentId}
                onBack={handleGoBackToListView}
                onSuccess={handleGoBackToListView}
                onCheckUnsavedRef={unsavedCheckRef}
              />
            )}

            {/* Floating AI for Quiz Edit */}
            {selectedContentType === "quiz" && (
              <div
                style={{
                  position: "absolute",
                  top: "50%",
                  right: "-140px",
                  transform: "translateY(-50%)",
                  zIndex: 50,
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
                  style={{ width: "100px", height: "100px" }}
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent rounded-[26px] opacity-50"></div>
                  <span
                    className="font-['Poppins',sans-serif] text-white font-black tracking-wider drop-shadow-md"
                    style={{ fontSize: "70px", lineHeight: 1 }}
                  >
                    AI
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* VIEW: VIEW MODE */}
        {currentView === HistoryView.VIEW && selectedContentId && (
          <>
            {selectedContentType === "flashcard" && (
              <FlashcardViewer
                contentId={selectedContentId}
                onBack={handleGoBackToListView}
              />
            )}
            {selectedContentType === "document" && (
              <DocumentViewer
                contentId={selectedContentId}
                onBack={handleGoBackToListView}
                onEdit={(id) => handleEditClick(id, "document")}
              />
            )}
            {selectedContentType === "video" && (
              <VideoViewer
                contentId={selectedContentId}
                onBack={handleGoBackToListView}
                onEdit={(id) => handleEditClick(id, "video")}
              />
            )}
            {selectedContentType === "quiz" && (
              <QuizViewer
                contentId={selectedContentId}
                onBack={handleGoBackToListView}
                onEdit={(id) => handleEditClick(id, "quiz")}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}