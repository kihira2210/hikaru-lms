import React, { useState, useEffect, useRef, useCallback } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { X, Trash2, Save, Undo2, AlertTriangle } from "lucide-react";
import YouTubeEduPlayer from "../shared/YouTubeEduPlayer";

interface VideoSet {
  id: string;
  title: string;
  description: string;
  sourceType: "upload" | "youtube";
  youtubeUrl?: string;
  fileName?: string;
  fileSize?: number;
  fileContent?: string; // Base64
  createdAt: string;
}

interface VideoEditorProps {
  contentId: string;
  onBack: () => void;
  onSuccess: () => void;
  // Ref passed from parent
  onCheckUnsavedRef?: React.MutableRefObject<(() => boolean) | null>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const deepEqual = (obj1: any, obj2: any) => JSON.stringify(obj1) === JSON.stringify(obj2);

const convertFileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
};

export default function VideoEditor({ contentId, onBack, onSuccess, onCheckUnsavedRef }: VideoEditorProps) {
  // --- STATE ---
  const [isLoading, setIsLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState<"upload" | "youtube">("upload");

  // Upload State
  const [existingFile, setExistingFile] = useState<{ name: string; contentUrl?: string } | null>(null);
  const [newFile, setNewFile] = useState<File | null>(null);
  
  // YouTube State
  const [youtubeUrl, setYoutubeUrl] = useState("");

  const [errors, setErrors] = useState<{ title?: string; video?: string; youtube?: string }>({});
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const initialDataRef = useRef<any>(null);
  const titleRef = useRef<HTMLDivElement>(null);

  // --- EFFECTS: LOAD DATA ---
  useEffect(() => {
    const data = localStorage.getItem("videos_sets");
    if (data) {
      const allSets: VideoSet[] = JSON.parse(data);
      const target = allSets.find((set) => set.id === contentId);
      if (target) {
        setTitle(target.title);
        setDescription(target.description);
        setMode(target.sourceType);

        if (target.sourceType === "upload") {
          setExistingFile({ name: target.fileName || "video", contentUrl: target.fileContent });
        } else {
          setYoutubeUrl(target.youtubeUrl || "");
        }

        initialDataRef.current = {
          title: target.title,
          description: target.description,
          sourceType: target.sourceType,
          youtubeUrl: target.youtubeUrl || "",
        };
      } else {
        onBack();
      }
    }
    setIsLoading(false);
  }, [contentId, onBack]);

  // --- LOGIC: UNSAVED CHANGES ---
  const hasUnsavedChanges = useCallback(() => {
    if (!initialDataRef.current) return false;
    const currentBasic = { title: title.trim(), description: description.trim(), sourceType: mode, youtubeUrl: youtubeUrl.trim() };
    const initialBasic = { 
      title: initialDataRef.current.title, 
      description: initialDataRef.current.description,
      sourceType: initialDataRef.current.sourceType,
      youtubeUrl: initialDataRef.current.youtubeUrl
    };
    
    if (!deepEqual(currentBasic, initialBasic)) return true;
    if (mode === "upload" && newFile) return true;
    return false;
  }, [title, description, mode, youtubeUrl, newFile]);

  // Effect: Register unsaved check
  useEffect(() => {
    if (onCheckUnsavedRef) {
      onCheckUnsavedRef.current = hasUnsavedChanges;
    }
    return () => {
      if (onCheckUnsavedRef) {
        onCheckUnsavedRef.current = null;
      }
    };
  }, [hasUnsavedChanges, onCheckUnsavedRef]);

  // Effect: Browser Protection
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges()) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // --- HANDLERS ---
  const handleModeChange = (newMode: "upload" | "youtube") => {
    if (newMode !== mode) {
      if (!window.confirm("Switching source type may discard unsaved video data. Continue?")) return;
      setMode(newMode);
      // Reset related states
      if (newMode === "upload") setYoutubeUrl("");
      else setNewFile(null);
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) {
      if (e.target.files[0].size > 3.5 * 1024 * 1024) {
        setErrors(prev => ({...prev, video: "File too large (>3.5MB)"}));
        return;
      }
      setNewFile(e.target.files[0]);
      setErrors(prev => ({...prev, video: ""}));
    }
  };

  const extractYouTubeID = (url: string) => {
    const match = url.match(/(?:v=|\.be\/)([^&#]+)/);
    return match ? match[1] : null;
  };

  const handleSave = async () => {
    if (!hasUnsavedChanges()) { alert("No changes."); return; }
    let valid = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const newErrors: any = {};

    if (!title.trim()) { newErrors.title = "Required"; valid = false; }

    if (mode === "upload") {
      // If switching to upload, must have either new file OR existing file
      if (!newFile && (!existingFile || initialDataRef.current.sourceType !== "upload")) {
        newErrors.video = "Video file required"; valid = false;
      }
    } else {
      if (!youtubeUrl.trim()) { newErrors.youtube = "URL required"; valid = false; }
      else if (!extractYouTubeID(youtubeUrl)) { newErrors.youtube = "Invalid URL"; valid = false; }
    }

    setErrors(newErrors);
    if (!valid) {
        if (newErrors.title) titleRef.current?.scrollIntoView({block: "center"});
        return;
    }

    try {
      const data = localStorage.getItem("videos_sets");
      const allSets: VideoSet[] = data ? JSON.parse(data) : [];
      const idx = allSets.findIndex(s => s.id === contentId);

      if (idx > -1) {
        let fileContent = allSets[idx].fileContent;
        let fileName = allSets[idx].fileName;
        let fileSize = allSets[idx].fileSize;

        // If user uploaded a NEW file
        if (mode === "upload" && newFile) {
          fileContent = await convertFileToBase64(newFile);
          fileName = newFile.name;
          fileSize = newFile.size;
        } 
        
        const updatedSet: VideoSet = {
          ...allSets[idx],
          title: title.trim(),
          description: description.trim(),
          sourceType: mode,
          youtubeUrl: mode === "youtube" ? youtubeUrl.trim() : undefined,
          fileName: mode === "upload" ? fileName : undefined,
          fileSize: mode === "upload" ? fileSize : undefined,
          fileContent: mode === "upload" ? fileContent : undefined,
        };

        allSets[idx] = updatedSet;
        localStorage.setItem("videos_sets", JSON.stringify(allSets));
        alert("Saved!");
        onSuccess();
      }
    } catch (e) {
      alert("Save failed (possibly file size too large).");
    }
  };

  const handleDelete = () => {
    if (!window.confirm("Are you sure you want to delete this video?")) return;
    const data = localStorage.getItem("videos_sets");
    if (data) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const allSets = JSON.parse(data).filter((s: any) => s.id !== contentId);
      localStorage.setItem("videos_sets", JSON.stringify(allSets));
      onSuccess();
    }
  };

  if (isLoading) return <div>Loading...</div>;

  // Logic Preview
  const previewUrl = newFile ? URL.createObjectURL(newFile) : existingFile?.contentUrl;
  const isNewUpload = !!newFile;

  return (
    <div className="p-10 max-w-4xl mx-auto">
      <h2 className="text-3xl font-bold mb-6 text-[#2f327d]">Edit Video</h2>
      <Card className="p-8 rounded-[20px] shadow-md space-y-6">
        
        <div className="space-y-2" ref={titleRef}>
          <Label>Title <span style={{ color: "red" }}>*</span></Label>
          <Input value={title} onChange={e => setTitle(e.target.value)} className={errors.title ? "border-red-500" : ""} placeholder="Enter video title" />
        </div>

        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe your video..."/>
        </div>

        <div className="flex gap-4">
          <Button className = {mode === "upload" ? "default" : "cursor-pointer"} variant={mode === "upload" ? "default" : "outline"} onClick={() => handleModeChange("upload")}>Upload Video</Button>
          <Button className = {mode === "youtube" ? "default" : "cursor-pointer"} variant={mode === "youtube" ? "default" : "outline"} onClick={() => handleModeChange("youtube")}>YouTube Link</Button>
        </div>

        {mode === "upload" && (
          <div className="space-y-4">
             <div className="flex items-center gap-3">
                <Input type="file" accept="video/*" onChange={onFileChange} className="w-[250px] cursor-pointer" />
                {newFile && <X className="cursor-pointer" onClick={() => setNewFile(null)} />}
             </div>
             {errors.video && <p className="text-red-500">{errors.video}</p>}

             {/* Preview Upload */}
             {(previewUrl) ? (
               <div className="p-4 bg-gray-50 rounded-[12px]">
                 <div className="flex items-center gap-2 mb-2">
                    <p className="font-medium text-[#49bbbd]">
                        {isNewUpload ? "New Video Selected" : "Current Video"}: {isNewUpload ? newFile?.name : existingFile?.name}
                    </p>
                    {isNewUpload && <span className="bg-[#f48c06] text-white text-xs px-2 py-0.5 rounded-full">Not Saved Yet</span>}
                 </div>
                 <video src={previewUrl} controls className="w-full rounded-[12px]" />
               </div>
             ) : (
               <p className="text-red-500">No video file found.</p>
             )}
          </div>
        )}

        {mode === "youtube" && (
          <div className="space-y-4">
            <Input value={youtubeUrl} onChange={e => setYoutubeUrl(e.target.value)} placeholder="YouTube URL" className={errors.youtube ? "border-red-500" : ""} />
            {errors.youtube && <p className="text-red-500">{errors.youtube}</p>}
            {youtubeUrl && extractYouTubeID(youtubeUrl) && (
                <div className="p-4 bg-gray-50 rounded-[12px]">
                    <YouTubeEduPlayer 
                    videoId={extractYouTubeID(youtubeUrl)!} 
                    quality="hd720"
                    speed={1}
                    />
                </div>
            )}
          </div>
        )}
      </Card>

      {/* Footer */}
      <div className="flex justify-between items-center mt-8">
        <Button onClick={handleDelete} variant="destructive" className="h-[50px] px-6 rounded-[12px] font-semibold cursor-pointer">
          <Trash2 className="w-5 h-5 mr-2" /> Delete Video
        </Button>
        <div className="flex items-center gap-3">
          {hasUnsavedChanges() && <span className="text-[#f59e0b] font-medium flex items-center gap-1"><AlertTriangle className="w-5 h-5" /> Unsaved Changes</span>}
          <Button onClick={() => {if(!hasUnsavedChanges() || confirm("Discard changes?")) onBack()}} variant="outline" className="h-[50px] px-6 rounded-[12px] cursor-pointer"><Undo2 className="mr-2 w-5 h-5"/> Back</Button>
          <Button onClick={handleSave} className="h-[50px] px-6 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c] cursor-pointer"><Save className="mr-2 w-5 h-5"/> Save Changes</Button>
        </div>
      </div>
    </div>
  );
}