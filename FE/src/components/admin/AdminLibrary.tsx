import { useState, useEffect, useCallback } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import { Search, Filter, FileText, Video, HelpCircle, Layers, Share2, Lock } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Badge } from "../ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";

// --- INTERFACES ---
interface FlashcardSet {
  id: string;
  title: string;
  description: string;
  cards: { front: string; back: string }[];
  createdAt?: string;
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
  questions: any[];
  createdAt: string;
}

interface ContentItem {
  id: string;
  contentId: string;
  title: string;
  type: "flashcard" | "document" | "quiz" | "video";
  organization: string;
  isPublic: boolean;
  views: number;
  createdBy: string;
  createdAt?: string;
}

interface AdminLibraryProps {
  onNavigate: (page: string, data?: any) => void;
  onSignOut: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

export default function AdminLibrary({ currentUser, onNavigate, onSignOut }: AdminLibraryProps) {
  const [currentPage] = useState("library");
  const [searchQuery, setSearchQuery] = useState("");
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);

  // --- LOAD DATA FROM LOCALSTORAGE ---
  const loadLocalData = useCallback(() => {
    let allContent: ContentItem[] = [];

    // 1. Load Flashcards
    const flashData = localStorage.getItem("flashcards_sets");
    if (flashData) {
      try {
        const rawFlash: FlashcardSet[] = JSON.parse(flashData);
        const formattedFlash: ContentItem[] = rawFlash.map((set) => ({
          id: set.id,
          contentId: set.id,
          title: set.title,
          type: "flashcard",
          organization: "Flashcard Set",
          isPublic: false,
          views: 0,
          createdBy: "User",
          createdAt: set.createdAt || new Date().toISOString(),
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
          contentId: doc.id,
          title: doc.title,
          type: "document",
          organization: "Document",
          isPublic: true,
          views: 0,
          createdBy: "User",
          createdAt: doc.createdAt,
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
          contentId: vid.id,
          title: vid.title,
          type: "video",
          organization: vid.sourceType === "youtube" ? "YouTube Video" : "Local Video",
          isPublic: true,
          views: 0,
          createdBy: "User",
          createdAt: vid.createdAt,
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
          contentId: quiz.id,
          title: quiz.title,
          type: "quiz",
          organization: "Quiz Set",
          isPublic: false,
          views: 0,
          createdBy: "User",
          createdAt: quiz.createdAt,
        }));
        allContent = [...allContent, ...formattedQuizzes];
      } catch (error) {
        console.error("Error parsing Quiz data:", error);
      }
    }

    setContentItems(allContent);
  }, []);

  useEffect(() => {
    loadLocalData();
  }, [loadLocalData]);

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "quiz":
        return HelpCircle;
      case "document":
        return FileText;
      case "video":
        return Video;
      case "flashcard":
        return Layers;
      default:
        return FileText;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "quiz":
        return "bg-[#545ae8]";
      case "document":
        return "bg-[#49bbbd]";
      case "video":
        return "bg-[#e63946]";
      case "flashcard":
        return "bg-[#f48c06]";
      default:
        return "bg-gray-400";
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader 
      onNavigate={onNavigate} 
      onSignOut={onSignOut} 
      currentPage={currentPage} 
      isAdmin={true}
      currentUser={currentUser ?? { name: "Admin" }}
      
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {/* Header */}
        <div className="flex items-center justify-between mb-12">
          <div>
            <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
              Content Library
            </h1>
            <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
              Browse and manage all content across organizations
            </p>
          </div>
          <Button
            className="h-[60px] px-8 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
            onClick={() => onNavigate("quick-create")}
          >
            Create Content
          </Button>
        </div>

        {/* Search and Filter */}
        <div className="flex gap-4 mb-8">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 size-5 text-[#696984]" />
            <Input
              placeholder="Search content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-[60px] pl-12 rounded-[80px]"
            />
          </div>
          <Button variant="outline" className="h-[60px] px-8 rounded-[80px]">
            <Filter className="size-5 mr-2" />
            Filter
          </Button>
        </div>

        {/* Content Tabs */}
        <Tabs defaultValue="all" className="w-full">
          <TabsList className="mb-8">
            <TabsTrigger value="all">All Content</TabsTrigger>
            <TabsTrigger value="quiz">Quizzes</TabsTrigger>
            <TabsTrigger value="document">Documents</TabsTrigger>
            <TabsTrigger value="video">Videos</TabsTrigger>
            <TabsTrigger value="flashcard">Flashcards</TabsTrigger>
          </TabsList>

          <TabsContent value="all">
            <div className="grid grid-cols-3 gap-6">
              {contentItems.map((item) => {
                const TypeIcon = getTypeIcon(item.type);
                return (
                  <Card
                      key={item.id}
                      className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all cursor-pointer"
                        onClick={() => {
                          if (item.type === "document") {
                            onNavigate("view-document", item.contentId ?? item.id);
                          } else if (item.type === "quiz") {
                            onNavigate("view-quiz", item.contentId ?? item.id);
                          } else if (item.type === "video") {
                            onNavigate("view-video", item.contentId ?? item.id);
                          } else if (item.type === "flashcard") {
                            onNavigate("view-flashcard", item.contentId ?? item.id);
                          } else {
                            onNavigate("content-interaction", { ...item, type: item.type });
                          }
                        }}
                    >
                    <div className="flex items-start justify-between mb-4">
                      <div className={`p-3 rounded-[12px] ${getTypeColor(item.type)} bg-opacity-20`}>
                        <TypeIcon className="size-6" style={{ color: getTypeColor(item.type).replace("bg-", "#") }} />
                      </div>
                      {item.isPublic ? (
                        <Share2 className="size-5 text-[#49bbbd]" />
                      ) : (
                        <Lock className="size-5 text-[#696984]" />
                      )}
                    </div>

                    <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-3">
                      {item.title}
                    </h3>

                    <div className="space-y-2 mb-4">
                      <div className="flex items-center justify-between">
                        <Badge className={`${getTypeColor(item.type)} capitalize`}>
                          {item.type}
                        </Badge>
                        <Badge variant="outline">
                          {item.isPublic ? "Public" : "Private"}
                        </Badge>
                      </div>
                      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                        {item.organization}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t">
                      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                        By {item.createdBy}
                      </p>
                      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                        {item.views} views
                      </p>
                    </div>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* Other tab contents would filter by type */}
          {["quiz", "document", "video", "flashcard"].map((type) => (
            <TabsContent key={type} value={type}>
              <div className="grid grid-cols-3 gap-6">
                {contentItems
                  .filter((item) => item.type === type)
                  .map((item) => {
                    const TypeIcon = getTypeIcon(item.type);
                    return (
                      <Card
                        key={item.id}
                        className="p-6 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] hover:shadow-xl transition-all cursor-pointer"
                        onClick={() => {
                          if (item.type === "document") {
                            onNavigate("view-document", item.contentId ?? item.id);
                          } else if (item.type === "quiz") {
                            onNavigate("view-quiz", item.contentId ?? item.id);
                          } else if (item.type === "video") {
                            onNavigate("view-video", item.contentId ?? item.id);
                          } else if (item.type === "flashcard") {
                            onNavigate("view-flashcard", item.contentId ?? item.id);
                          } else {
                            onNavigate("content-interaction", { ...item, type: item.type });
                          }
                        }}
                      >
                        <div className="flex items-start justify-between mb-4">
                          <div className={`p-3 rounded-[12px] ${getTypeColor(item.type)} bg-opacity-20`}>
                            <TypeIcon className="size-6" style={{ color: getTypeColor(item.type).replace("bg-", "#") }} />
                          </div>
                          {item.isPublic ? (
                            <Share2 className="size-5 text-[#49bbbd]" />
                          ) : (
                            <Lock className="size-5 text-[#696984]" />
                          )}
                        </div>

                        <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-3">
                          {item.title}
                        </h3>

                        <div className="space-y-2 mb-4">
                          <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                            {item.organization}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t">
                          <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                            By {item.createdBy}
                          </p>
                          <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                            {item.views} views
                          </p>
                        </div>
                      </Card>
                    );
                  })}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  );
}
