import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "../ui/button";
import { Video, Edit, Undo2 } from "lucide-react";
import YouTubeEduPlayer from "../shared/YouTubeEduPlayer";
import NavigationHeader from "../shared/NavigationHeader";
import VideoEditor from "../edit/EditVideo";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../ui/dialog";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbSeparator,
  BreadcrumbPage,
} from "../ui/breadcrumb";

// --- INTERFACES ---
interface VideoSet {
  id: string;
  title: string;
  description: string;
  sourceType: "upload" | "youtube";
  youtubeUrl?: string;
  fileName?: string;
  fileContent?: string;
  createdAt: string;
  organization?: string;
  course?: string;
}

interface VideoViewerProps {
  contentId: string;
  onBack: () => void;
  onEdit?: (id: string) => void; // Optional, không dùng nữa
  onNavigate: (page: string) => void;
  onSignOut: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
  isAdmin?: boolean;
}

export default function VideoViewer({ 
  contentId, 
  onBack, 
  onNavigate,
  onSignOut,
  currentUser,
  isAdmin = false
}: VideoViewerProps) {
  const [data, setData] = useState<VideoSet | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const unsavedCheckRef = useRef<(() => boolean) | null>(null);

  // --- EFFECTS: LOAD DATA ---
  useEffect(() => {
    const localData = localStorage.getItem("videos_sets");
    if (localData) {
      try {
        const allSets: VideoSet[] = JSON.parse(localData);
        const found = allSets.find((s) => s.id === contentId);
        if (found) {
          setData(found);
        } else {
          console.warn("Video not found for id:", contentId);
          onBack();
        }
      } catch (e) {
        console.error("Error parsing video data:", e);
        onBack();
      }
    } else {
      console.warn("No videos_sets found in localStorage");
      onBack();
    }
    setIsLoading(false);
  }, [contentId, onBack]);

  const extractYouTubeID = (url: string) => {
    const match = url.match(/(?:v=|\.be\/)([^&#]+)/);
    return match ? match[1] : null;
  };

  const handleEditClick = () => {
    console.log("Edit button clicked");
    setIsEditModalOpen(true);
    console.log("Modal state set to true");
  };

  const handleCloseModal = () => {
    if (unsavedCheckRef.current && unsavedCheckRef.current()) {
      if (!window.confirm("You have unsaved changes. Are you sure you want to close?")) {
        return;
      }
    }
    setIsEditModalOpen(false);
  };

  const handleEditSuccess = () => {
    setIsEditModalOpen(false);
    // Reload data
    const localData = localStorage.getItem("videos_sets");
    if (localData) {
      try {
        const allSets: VideoSet[] = JSON.parse(localData);
        const found = allSets.find((s) => s.id === contentId);
        if (found) {
          setData(found);
        }
      } catch (e) {
        console.error("Error reloading video data:", e);
      }
    }
  };

  // --- RENDER LOADING / NULL ---
  if (isLoading) return <div>Loading...</div>;
  if (!data) return null;

  console.log("isEditModalOpen:", isEditModalOpen);

  // --- RENDER MAIN UI ---
  return (
    <>
    <div className="min-h-screen bg-white flex flex-col">
      <NavigationHeader
        onNavigate={onNavigate}
        onSignOut={onSignOut ?? (() => {})}
        currentPage="view-video"
        currentUser={currentUser ?? { name: "Anonymous" }}
        isAdmin={isAdmin}
      />

      <div className="flex-1">
        <div className="max-w-[1680px] mx-auto px-[120px] py-12">
          {/* Breadcrumb NavigationHeader */}
          <Breadcrumb className="mb-8">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink 
                  onClick={() => onNavigate(isAdmin ? "library" : "home")}
                  className="font-['Poppins',sans-serif] text-[16px] text-[#696984] hover:text-[#49bbbd] cursor-pointer"
                >
                  {data.organization || "Home"}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink 
                  onClick={() => onNavigate(isAdmin ? "library" : "home")}
                  className="font-['Poppins',sans-serif] text-[16px] text-[#696984] hover:text-[#49bbbd] cursor-pointer"
                >
                  {data.course || "Courses"}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="font-['Poppins',sans-serif] text-[16px] text-[#252641] font-medium">
                  {data.title}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          {/* Back to Course Button */}
          <div className="mb-6">
            <Button
              onClick={onBack}
              variant="outline"
              className="h-[50px] px-8 rounded-[12px] border-gray-400 text-gray-600 hover:bg-gray-100 cursor-pointer"
            >
              <Undo2 className="w-5 h-5 mr-2" /> Back to Course
            </Button>
          </div>

          {/* Main Content */}
          <div className="grid grid-cols-1 gap-8">
            {/* Video Player */}
            <div className="w-full">
              <div className="rounded-[20px] overflow-hidden bg-gray-900 shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
                {data.sourceType === "youtube" && data.youtubeUrl ? (
                  <div className="w-full aspect-video">
                    <YouTubeEduPlayer 
                      videoId={extractYouTubeID(data.youtubeUrl) || ""} 
                      quality="hd720"
                      speed={1}
                    />
                  </div>
                ) : data.sourceType === "upload" && data.fileContent ? (
                  <video src={data.fileContent} controls className="w-full aspect-video" />
                ) : (
                  <div className="w-full aspect-video flex flex-col items-center justify-center text-white">
                    <Video className="w-16 h-16 mb-4 text-gray-500" />
                    <p className="font-['Poppins',sans-serif] text-[18px]">Video content unavailable.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Video Title, Description, and Buttons */}
            <div className="space-y-6">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h1 className="font-['Poppins',sans-serif] text-[36px] font-bold text-[#2f327d] mb-4">
                    {data.title}
                  </h1>
                  {data.description && (
                    <p className="font-['Poppins',sans-serif] text-[18px] text-[#696984] leading-relaxed">
                      {data.description}
                    </p>
                  )}
                </div>
                <Button onClick={handleEditClick} className="bg-[#e63946] hover:bg-[#c72736] text-white rounded-[12px] cursor-pointer ml-4">
                  <Edit className="w-4 h-4 mr-2" /> Edit Video
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
      
      {/* Edit Modal - Portal */}
      {isEditModalOpen && createPortal(
        <div 
          className="fixed top-0 left-0 right-0 bottom-0 flex items-center justify-center"
          style={{ 
            zIndex: 999999,
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            position: 'fixed'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              handleCloseModal();
            }
          }}
        >
          <div 
            className="bg-white rounded-lg shadow-2xl p-8 m-4"
            style={{ 
              zIndex: 1000000,
              width: '90vw',
              maxHeight: '90vh',
              overflowY: 'auto',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={handleCloseModal}
              className="absolute top-4 right-4 text-gray-500 hover:text-gray-700 text-2xl"
            >
              ×
            </button>
            
            <div className="mb-4">
              <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#2f327d] font-bold">
                Edit Video
              </h2>
              <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mt-2">
                Update your video details below. Changes will be saved to your library.
              </p>
            </div>
            
            <VideoEditor
              contentId={contentId}
              onBack={handleCloseModal}
              onSuccess={handleEditSuccess}
              onCheckUnsavedRef={unsavedCheckRef}
            />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}