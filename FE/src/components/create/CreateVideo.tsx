import React, { useState, useEffect, useRef, useCallback } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { contentApi } from "../../services/contentApi";
import { validateYouTubeUrl } from "../../utils/youtube";
import { toErrorMessage } from "./quiz/quizApiMappers";
import VisibilityToggle, { useCreateVisibility } from "../shared/VisibilityToggle";
import YouTubeUrlField from "./video/YouTubeUrlField";

interface VideoProps {
  onBack: () => void;
  onCheckUnsavedDataRef: React.MutableRefObject<(() => boolean) | null> | null;
  onResetDataRef: React.MutableRefObject<(() => void) | null> | null;
  /** Receives the backend ID of the newly created video. */
  onSuccess: (contentId: string) => void;
  /** Optional course the new video is attached to. */
  courseId?: string;
}

/**
 * YouTube video creation form backed by POST /content/video.
 * @param props - Navigation callbacks and the parent's unsaved-check/reset refs.
 */
export default function Video({ onCheckUnsavedDataRef, onResetDataRef, onSuccess, courseId }: VideoProps) {
  const [isPublic, setIsPublic] = useCreateVisibility(courseId);
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState("");
  const [description, setDescription] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [youtubeError, setYoutubeError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const titleRef = useRef<HTMLDivElement | null>(null);
  const youtubeRef = useRef<HTMLDivElement | null>(null);

  /** Clears the whole form. */
  const resetAllData = useCallback(() => {
    setIsPublic(false);
    setTitle("");
    setTitleError("");
    setDescription("");
    setYoutubeUrl("");
    setYoutubeError("");
    setSubmitError(null);
  }, []);

  /** Reports whether the user typed anything that would be lost on navigation. */
  const checkUnsavedData = useCallback(
    () => !!title.trim() || !!description.trim() || !!youtubeUrl.trim(),
    [title, description, youtubeUrl]
  );

  useEffect(() => {
    if (!onCheckUnsavedDataRef) return;
    onCheckUnsavedDataRef.current = checkUnsavedData;
    return () => {
      onCheckUnsavedDataRef.current = null;
    };
  }, [onCheckUnsavedDataRef, checkUnsavedData]);

  useEffect(() => {
    if (!onResetDataRef) return;
    onResetDataRef.current = resetAllData;
    return () => {
      onResetDataRef.current = null;
    };
  }, [onResetDataRef, resetAllData]);

  /** Validates the form, creates the video on the backend and reports the new ID. */
  const handleSubmit = async () => {
    if (isSubmitting) return;

    // 1. Validate title and YouTube link, scrolling to the first invalid field
    const nextTitleError = title.trim() ? "" : "Title is required.";
    const nextYoutubeError = validateYouTubeUrl(youtubeUrl);
    setTitleError(nextTitleError);
    setYoutubeError(nextYoutubeError);
    if (nextTitleError || nextYoutubeError) {
      (nextTitleError ? titleRef : youtubeRef).current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    // 2. Persist; the backend stores the YouTube link in the video's `fileUrl`
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const created = await contentApi.createVideo({
        title: title.trim(),
        description: description.trim() || undefined,
        youtubeUrl: youtubeUrl.trim(),
        courseId: courseId || undefined,
        isPublic,
      });
      alert(`"${created.title}" created successfully!`);

      // 3. Reset the form before handing the real backend ID to the parent
      resetAllData();
      onSuccess(created.id);
    } catch (err) {
      setSubmitError(toErrorMessage(err, "Failed to create the video. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-10 max-w-4xl mx-auto">
      <Card className="p-8 rounded-[20px] shadow-md space-y-6">
        <div className="space-y-2" ref={titleRef}>
          <Label>
            Title <span style={{ color: "red" }}>*</span>
          </Label>
          <Input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (e.target.value.trim()) setTitleError("");
            }}
            className={`h-[60px] rounded-[12px] ${titleError ? "border-red-500" : ""}`}
            placeholder="Enter video title"
            data-testid="video-title-input"
          />
          {titleError && (
            <p style={{ color: "red" }} data-testid="video-title-error">
              {titleError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-[150px] rounded-[12px]"
            placeholder="Describe your video..."
            data-testid="video-description-input"
          />
        </div>

        <VisibilityToggle checked={isPublic} onChange={setIsPublic} courseId={courseId} disabled={isSubmitting} testIdPrefix="video" />

        <div ref={youtubeRef}>
          <YouTubeUrlField
            value={youtubeUrl}
            error={youtubeError}
            onChange={(value) => {
              setYoutubeUrl(value);
              if (value.trim()) setYoutubeError("");
            }}
          />
        </div>

        {submitError && (
          <p role="alert" className="text-sm text-center" style={{ color: "red" }} data-testid="video-submit-error">
            {submitError}
          </p>
        )}

        <Button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="h-[60px] mx-auto block rounded-[12px] bg-[#e63946] hover:bg-[#c72736] cursor-pointer"
          data-testid="video-submit-button"
        >
          {isSubmitting ? "Creating..." : "Create Video"}
        </Button>
      </Card>
    </div>
  );
}
