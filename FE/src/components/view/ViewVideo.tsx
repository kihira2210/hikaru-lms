import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "../ui/button";
import { Video, Edit, Undo2 } from "lucide-react";
import YouTubeEduPlayer from "../shared/YoutubeEduPlayer";
import NavigationHeader from "../shared/NavigationHeader";
import EditContentModal from "../shared/EditContentModal";
import VideoEditor from "../edit/EditVideo";
import { contentApi } from "../../services/contentApi";
import type { MaterialDto } from "../../types/content";
import { extractYouTubeId } from "../../utils/youtube";
import { toErrorMessage } from "../create/quiz/quizApiMappers";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbSeparator,
  BreadcrumbPage,
} from "../ui/breadcrumb";

interface VideoViewerProps {
  contentId: string;
  onBack: () => void;
  /** Accepted for API compatibility with other viewers; editing happens in the inline modal. */
  onEdit?: (id: string) => void;
  onNavigate: (page: string) => void;
  onSignOut: () => void;
  currentUser?: { name: string; email?: string; avatar?: string };
  isAdmin?: boolean;
}

const BREADCRUMB_LINK_CLASS = "font-['Poppins',sans-serif] text-[16px] text-[#696984] hover:text-[#49bbbd] cursor-pointer";

/**
 * Video watch page backed by GET /content/material/:id (YouTube link in `fileUrl`), with an inline edit modal.
 * @param props - Video ID plus navigation, sign-out and current user info for the header.
 */
export default function VideoViewer({ contentId, onBack, onNavigate, onSignOut, currentUser, isAdmin = false }: VideoViewerProps) {
  const [video, setVideo] = useState<MaterialDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const unsavedCheckRef = useRef<(() => boolean) | null>(null);

  /** Fetches the video from the backend and rejects non-video materials. */
  const loadVideo = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const dto = await contentApi.getMaterialById(contentId);
      if (dto.type !== "VIDEO") throw new Error("This content is not a video.");
      setVideo(dto);
    } catch (err) {
      setLoadError(toErrorMessage(err, "Failed to load the video."));
    } finally {
      setIsLoading(false);
    }
  }, [contentId]);

  useEffect(() => {
    void loadVideo();
  }, [loadVideo]);

  /** Closes the edit modal, asking for confirmation when the editor has pending changes. */
  const handleCloseModal = () => {
    if (unsavedCheckRef.current?.() && !window.confirm("You have unsaved changes. Are you sure you want to close?")) return;
    setIsEditModalOpen(false);
  };

  /** Closes the modal and reloads the video after a successful save. */
  const handleEditSuccess = () => {
    setIsEditModalOpen(false);
    void loadVideo();
  };

  /** Leaves the viewer once the video has been deleted from inside the modal. */
  const handleDeleted = () => {
    setIsEditModalOpen(false);
    onBack();
  };

  if (isLoading && !video) {
    return <div className="p-10 text-center text-[#2f327d] font-medium" data-testid="video-view-loading">Loading video...</div>;
  }

  if (!video) {
    return (
      <div className="p-10 text-center space-y-4">
        <p role="alert" style={{ color: "red" }} data-testid="video-view-error">{loadError ?? "Video not found."}</p>
        <Button variant="outline" onClick={onBack} className="cursor-pointer" data-testid="video-view-back-button">
          <Undo2 className="w-5 h-5 mr-2" /> Back to Course
        </Button>
      </div>
    );
  }

  const videoId = extractYouTubeId(video.fileUrl);
  const goHome = () => onNavigate(isAdmin ? "library" : "home");

  return (
    <>
      <div className="min-h-screen bg-white flex flex-col">
        <NavigationHeader
          onNavigate={onNavigate}
          onSignOut={onSignOut}
          currentPage="view-video"
          currentUser={currentUser ?? { name: "Anonymous" }}
          isAdmin={isAdmin}
        />

        <div className="flex-1">
          <div className="max-w-[1680px] mx-auto px-[120px] py-12">
            <Breadcrumb className="mb-8">
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink onClick={goHome} className={BREADCRUMB_LINK_CLASS}>Home</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink onClick={goHome} className={BREADCRUMB_LINK_CLASS}>Courses</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage className="font-['Poppins',sans-serif] text-[16px] text-[#252641] font-medium">{video.title}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>

            <div className="mb-6">
              <Button
                onClick={onBack}
                variant="outline"
                className="h-[50px] px-8 rounded-[12px] border-gray-400 text-gray-600 hover:bg-gray-100 cursor-pointer"
                data-testid="video-view-back-button"
              >
                <Undo2 className="w-5 h-5 mr-2" /> Back to Course
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-8">
              <div className="w-full">
                <div className="rounded-[20px] overflow-hidden bg-gray-900 shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
                  {videoId ? (
                    <div className="w-full aspect-video" data-testid="video-player">
                      <YouTubeEduPlayer key={videoId} videoId={videoId} quality="hd720" speed={1} />
                    </div>
                  ) : (
                    <div className="w-full aspect-video flex flex-col items-center justify-center text-white" data-testid="video-unavailable">
                      <Video className="w-16 h-16 mb-4 text-gray-500" />
                      <p className="font-['Poppins',sans-serif] text-[18px]">Video content unavailable.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h1 className="font-['Poppins',sans-serif] text-[36px] font-bold text-[#2f327d] mb-4">{video.title}</h1>
                  {video.description && (
                    <p className="font-['Poppins',sans-serif] text-[18px] text-[#696984] leading-relaxed">{video.description}</p>
                  )}
                </div>
                <Button
                  onClick={() => setIsEditModalOpen(true)}
                  className="bg-[#e63946] hover:bg-[#c72736] text-white rounded-[12px] cursor-pointer ml-4"
                  data-testid="video-edit-button"
                >
                  <Edit className="w-4 h-4 mr-2" /> Edit Video
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {isEditModalOpen && (
        <EditContentModal
          title="Edit Video"
          subtitle="Update your video details below. Changes will be saved to your library."
          onClose={handleCloseModal}
        >
          <VideoEditor
            contentId={contentId}
            onBack={handleCloseModal}
            onSuccess={handleEditSuccess}
            onDeleted={handleDeleted}
            onCheckUnsavedRef={unsavedCheckRef}
          />
        </EditContentModal>
      )}
    </>
  );
}
