import React, { useState, useEffect, useRef, useCallback } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Trash2, Save, Undo2, AlertTriangle } from "lucide-react";
import { contentApi } from "../../services/contentApi";
import type { MaterialDto } from "../../types/content";
import { validateYouTubeUrl } from "../../utils/youtube";
import { toErrorMessage } from "../create/quiz/quizApiMappers";
import VisibilityToggle from "../shared/VisibilityToggle";
import YouTubeUrlField from "../create/video/YouTubeUrlField";

interface VideoEditorProps {
  contentId: string;
  onBack: () => void;
  /** Called after a successful save (and after a delete when `onDeleted` is omitted). */
  onSuccess: () => void;
  /** Called after the video was deleted; defaults to `onSuccess`. */
  onDeleted?: () => void;
  /** Ref the parent fills with this editor's unsaved-changes check. */
  onCheckUnsavedRef?: React.MutableRefObject<(() => boolean) | null>;
}

/** Editable video fields. */
interface VideoForm {
  title: string;
  description: string;
  youtubeUrl: string;
  isPublic: boolean;
  /** Read-only course binding (helper text of the visibility switch; never sent). */
  courseId: string | null;
}

/** Maps a backend video (YouTube link stored in `fileUrl`) to form values. */
const toForm = (dto: MaterialDto): VideoForm => ({
  title: dto.title,
  description: dto.description ?? "",
  youtubeUrl: dto.fileUrl,
  isPublic: dto.isPublic,
  courseId: dto.courseId,
});

/** Serializes trimmed form values for unsaved-change detection. */
const snapshot = (form: VideoForm) =>
  JSON.stringify({
    title: form.title.trim(),
    description: form.description.trim(),
    youtubeUrl: form.youtubeUrl.trim(),
    isPublic: form.isPublic,
  });

/**
 * YouTube video editor backed by GET/PUT /content/material/:id and DELETE /content/:id.
 * @param props - Video ID, navigation callbacks and the parent's unsaved-check ref.
 */
export default function VideoEditor({ contentId, onBack, onSuccess, onDeleted, onCheckUnsavedRef }: VideoEditorProps) {
  const [form, setForm] = useState<VideoForm>({ title: "", description: "", youtubeUrl: "", isPublic: false, courseId: null });
  const [errors, setErrors] = useState<{ title?: string; youtube?: string }>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const initialRef = useRef<string | null>(null);
  const titleRef = useRef<HTMLDivElement>(null);

  /** Applies a backend video to the form and resets the change baseline. */
  const applyDto = useCallback((dto: MaterialDto) => {
    const next = toForm(dto);
    initialRef.current = snapshot(next);
    setForm(next);
  }, []);

  // Load the video whenever the target ID changes
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);
    initialRef.current = null;

    contentApi
      .getMaterialById(contentId)
      .then((dto) => {
        if (cancelled) return;
        if (dto.type !== "VIDEO") setLoadError("This content is not a video.");
        else applyDto(dto);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(toErrorMessage(err, "Failed to load the video."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [contentId, applyDto]);

  const hasUnsavedChanges = useCallback(
    () => initialRef.current !== null && snapshot(form) !== initialRef.current,
    [form]
  );

  // Register the unsaved-changes check with the parent
  useEffect(() => {
    if (onCheckUnsavedRef) onCheckUnsavedRef.current = hasUnsavedChanges;
    return () => {
      if (onCheckUnsavedRef) onCheckUnsavedRef.current = null;
    };
  }, [hasUnsavedChanges, onCheckUnsavedRef]);

  // Warn before closing the browser tab with pending changes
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

  const updateField = (field: "title" | "description" | "youtubeUrl", value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field === "youtubeUrl" ? "youtube" : field]: undefined }));
  };

  /** Validates the form and applies a partial update (omitted fields such as `courseId` stay untouched). */
  const handleSave = async () => {
    if (!hasUnsavedChanges()) {
      alert("No changes to save.");
      return;
    }

    // 1. Validate title and YouTube link
    const nextErrors = {
      title: form.title.trim() ? undefined : "Title is required.",
      youtube: validateYouTubeUrl(form.youtubeUrl) || undefined,
    };
    setErrors(nextErrors);
    if (nextErrors.title || nextErrors.youtube) {
      if (nextErrors.title) titleRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    // 2. Persist; the backend maps `youtubeUrl` to the video's `fileUrl` column
    setIsSaving(true);
    setActionError(null);
    try {
      const updated = await contentApi.updateMaterial(contentId, {
        title: form.title.trim(),
        description: form.description.trim(),
        youtubeUrl: form.youtubeUrl.trim(),
        isPublic: form.isPublic,
      });
      applyDto(updated);
      alert("Changes saved successfully!");
      onSuccess();
    } catch (err) {
      setActionError(toErrorMessage(err, "Failed to save the video."));
    } finally {
      setIsSaving(false);
    }
  };

  /** Confirms and deletes the video on the backend. */
  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this video?")) return;
    setIsSaving(true);
    setActionError(null);
    try {
      await contentApi.deleteContent(contentId);
      initialRef.current = null; // Prevents a stale "unsaved changes" prompt after deletion
      alert("Video deleted successfully.");
      (onDeleted ?? onSuccess)();
    } catch (err) {
      setActionError(toErrorMessage(err, "Failed to delete the video."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscard = () => {
    if (hasUnsavedChanges() && !window.confirm("Discard changes?")) return;
    onBack();
  };

  if (isLoading) return <div className="p-10 text-center text-[#2f327d] font-medium" data-testid="video-edit-loading">Loading video...</div>;

  if (loadError) {
    return (
      <div className="p-10 text-center space-y-4">
        <p role="alert" style={{ color: "red" }} data-testid="video-edit-load-error">{loadError}</p>
        <Button variant="outline" onClick={onBack} className="cursor-pointer" data-testid="video-edit-back-button">
          <Undo2 className="w-5 h-5 mr-2" /> Back
        </Button>
      </div>
    );
  }

  return (
    <div className="p-10 max-w-4xl mx-auto">
      <h2 className="text-3xl font-bold mb-6 text-[#2f327d]">Edit Video</h2>
      <Card className="p-8 rounded-[20px] shadow-md space-y-6">
        <div className="space-y-2" ref={titleRef}>
          <Label>Title <span style={{ color: "red" }}>*</span></Label>
          <Input value={form.title} onChange={(e) => updateField("title", e.target.value)} className={errors.title ? "border-red-500" : ""} placeholder="Enter video title" data-testid="video-title-input" />
          {errors.title && <p style={{ color: "red" }} data-testid="video-title-error">{errors.title}</p>}
        </div>

        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea value={form.description} onChange={(e) => updateField("description", e.target.value)} placeholder="Describe your video..." data-testid="video-description-input" />
        </div>

        <YouTubeUrlField value={form.youtubeUrl} error={errors.youtube} onChange={(value) => updateField("youtubeUrl", value)} />

        <VisibilityToggle
          checked={form.isPublic}
          onChange={(isPublic) => setForm((prev) => ({ ...prev, isPublic }))}
          courseId={form.courseId}
          disabled={isSaving}
          testIdPrefix="video"
        />
      </Card>

      {actionError && <p role="alert" className="mt-6 text-sm text-center" style={{ color: "red" }} data-testid="video-edit-error">{actionError}</p>}

      <div className="flex justify-between items-center mt-8">
        <Button onClick={handleDelete} disabled={isSaving} variant="destructive" className="h-[50px] px-6 rounded-[12px] font-semibold cursor-pointer" data-testid="video-delete-button">
          <Trash2 className="w-5 h-5 mr-2" /> Delete Video
        </Button>
        <div className="flex items-center gap-3">
          {hasUnsavedChanges() && <span className="text-[#f59e0b] font-medium flex items-center gap-1"><AlertTriangle className="w-5 h-5" /> Unsaved Changes</span>}
          <Button onClick={handleDiscard} variant="outline" className="h-[50px] px-6 rounded-[12px] cursor-pointer" data-testid="video-discard-button">
            <Undo2 className="mr-2 w-5 h-5" /> Back
          </Button>
          <Button onClick={handleSave} disabled={isSaving} className="h-[50px] px-6 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c] cursor-pointer" data-testid="video-save-button">
            <Save className="mr-2 w-5 h-5" /> {isSaving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}
