import React, { useState, useEffect, useRef, useCallback } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import YouTubeEduPlayer from "../shared/YouTubeEduPlayer";
import { v4 as uuidv4 } from "uuid";

// Define props
interface VideoProps {
  onBack: () => void;
  onCheckUnsavedDataRef: React.MutableRefObject<(() => boolean) | null> | null;
  onResetDataRef: React.MutableRefObject<(() => void) | null> | null;
  onSuccess: (contentId: string) => void;
}

export default function Video({
  onBack,
  onCheckUnsavedDataRef,
  onResetDataRef,
  onSuccess,
}: VideoProps) {
  // --- STATES ---
  // Mặc định chỉ dùng youtube, không cần state mode nữa
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState("");
  const [description, setDescription] = useState("");

  // YouTube State
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [youtubeError, setYoutubeError] = useState("");

  // Refs
  const titleRef = useRef<HTMLDivElement | null>(null);
  const youtubeRef = useRef<HTMLDivElement | null>(null);

  // --- UTILS ---
  const resetYoutubeData = useCallback(() => {
    setYoutubeUrl("");
    setYoutubeError("");
  }, []);

  const resetAllData = useCallback(() => {
    setTitle("");
    setTitleError("");
    setDescription("");
    resetYoutubeData();
  }, [resetYoutubeData]);

  const checkUnsavedData = useCallback(() => {
    return !!title.trim() || !!description.trim() || !!youtubeUrl.trim();
  }, [title, description, youtubeUrl]);

  const extractYouTubeID = (url: string) => {
    const regex = /(?:v=|\.be\/)([^&#]+)/;
    const match = url.match(regex);
    return match ? match[1] : null;
  };

  // --- USE EFFECTS ---
  useEffect(() => {
    if (onCheckUnsavedDataRef) onCheckUnsavedDataRef.current = checkUnsavedData;
  }, [onCheckUnsavedDataRef, checkUnsavedData]);

  useEffect(() => {
    if (onResetDataRef) onResetDataRef.current = resetAllData;
  }, [onResetDataRef, resetAllData]);

  // --- SUBMIT ---
  const handleSubmit = async () => {
    let valid = true;

    // Validate Title
    if (!title.trim()) {
      setTitleError("Title is required.");
      valid = false;
      titleRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    // Validate YouTube URL
    if (!youtubeUrl.trim()) {
      setYoutubeError("Please paste a YouTube link.");
      valid = false;
      youtubeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (!extractYouTubeID(youtubeUrl)) {
      setYoutubeError("Invalid YouTube URL.");
      valid = false;
    }

    if (!valid) return;

    try {
      const existingDataJSON = localStorage.getItem("videos_sets");
      const existingSets = existingDataJSON ? JSON.parse(existingDataJSON) : [];

      // Giữ nguyên cấu trúc dữ liệu như cũ để tương thích ngược
      const newVideoSet = {
        id: uuidv4(),
        title: title.trim(),
        description: description.trim(),
        sourceType: "youtube", // Hardcode luôn là youtube
        // Các trường của Upload để undefined để giữ đúng format
        fileName: undefined,
        fileSize: undefined,
        fileContent: undefined,
        // YouTube Fields
        youtubeUrl: youtubeUrl.trim(),
        createdAt: new Date().toISOString(),
      };

      const updatedSets = [newVideoSet, ...existingSets];
      localStorage.setItem("videos_sets", JSON.stringify(updatedSets));

      alert(`"${newVideoSet.title}" created successfully!`);
      onSuccess(newVideoSet.id);
    } catch (e) {
      console.error(e);
      alert("Failed to save video.");
    }
    resetAllData();
  };

  return (
    <div className="p-10 max-w-4xl mx-auto">
      <Card className="p-8 rounded-[20px] shadow-md space-y-6">
        <div className="space-y-2" ref={titleRef}>
          <Label>Title <span style={{ color: "red" }}>*</span></Label>
          <Input 
            value={title} 
            onChange={(e) => { setTitle(e.target.value); if(e.target.value) setTitleError(""); }} 
            className={`h-[60px] rounded-[12px] ${titleError ? "border-red-500" : ""}`} 
            placeholder="Enter video title" 
          />
          {titleError && <p style={{ color: "red" }}>{titleError}</p>}
        </div>

        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea 
            value={description} 
            onChange={(e) => setDescription(e.target.value)} 
            className="min-h-[150px] rounded-[12px]" 
            placeholder="Describe your video..." 
          />
        </div>

        {/* Removed Buttons for switching modes */}
        
        {/* YouTube Input Section - Always Visible */}
        <div className="space-y-2" ref={youtubeRef}>
          <Label>YouTube Link <span style={{ color: "red" }}>*</span></Label>
          <Input 
            value={youtubeUrl} 
            onChange={(e) => { setYoutubeUrl(e.target.value); if(e.target.value) setYoutubeError(""); }} 
            className={`h-[60px] rounded-[12px] ${youtubeError ? "border-red-500" : ""}`} 
            placeholder="Paste YouTube URL" 
          />
          {youtubeError && <p style={{ color: "red" }}>{youtubeError}</p>}
        </div>

        {/* Preview Section */}
        {youtubeUrl && extractYouTubeID(youtubeUrl) && (
          <div className="p-4 border rounded-[12px] bg-gray-50">
            <p className="font-medium mb-2">YouTube Preview</p>
            <YouTubeEduPlayer 
              videoId={extractYouTubeID(youtubeUrl)!} 
              quality="hd720" 
              speed={1} 
            />
          </div>
        )}

        <Button onClick={handleSubmit} className="h-[60px] mx-auto block rounded-[12px] bg-[#e63946] hover:bg-[#c72736] cursor-pointer">
          Create Video
        </Button>
      </Card>
    </div>
  );
}