import React, { useState, useRef, useCallback, useEffect } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { contentApi } from "../../services/contentApi";
import { toErrorMessage } from "./quiz/quizApiMappers";
import VisibilityToggle, { useCreateVisibility } from "../shared/VisibilityToggle";
import DocumentContentFields, { type DocumentFieldErrors, validateDocumentFields } from "./document/DocumentContentFields";

interface DocumentProps {
  onBack: () => void;
  onCheckUnsavedDataRef: React.MutableRefObject<(() => boolean) | null> | null;
  onResetDataRef: React.MutableRefObject<(() => void) | null> | null;
  /** Receives the backend ID of the newly created document. */
  onSuccess: (contentId: string) => void;
  /** Optional course the new document is attached to. */
  courseId?: string;
}

/**
 * Document creation form backed by POST /content/document. A document holds
 * lecture text (`content`) and/or an external resource link (`fileUrl`).
 * @param props - Navigation callbacks and the parent's unsaved-check/reset refs.
 */
export default function Document({ onCheckUnsavedDataRef, onResetDataRef, onSuccess, courseId }: DocumentProps) {
  const [isPublic, setIsPublic] = useCreateVisibility(courseId);
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [fieldErrors, setFieldErrors] = useState<DocumentFieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const titleRef = useRef<HTMLDivElement | null>(null);

  /** Clears the whole form. */
  const resetAllData = useCallback(() => {
    setIsPublic(false);
    setTitle("");
    setTitleError("");
    setDescription("");
    setContent("");
    setFileUrl("");
    setFieldErrors({});
    setSubmitError(null);
  }, []);

  /** Reports whether the user typed anything that would be lost on navigation. */
  const checkUnsavedData = useCallback(
    () => !!title.trim() || !!description.trim() || !!content.trim() || !!fileUrl.trim(),
    [title, description, content, fileUrl]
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

  /** Validates the form, creates the document on the backend and reports the new ID. */
  const handleSubmit = async () => {
    if (isSubmitting) return;

    // 1. Validate title and require either content or an external link
    const nextTitleError = title.trim() ? "" : "Title is required.";
    const nextFieldErrors = validateDocumentFields(content, fileUrl);
    setTitleError(nextTitleError);
    setFieldErrors(nextFieldErrors);
    if (nextTitleError || nextFieldErrors.content || nextFieldErrors.fileUrl) {
      if (nextTitleError) titleRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    // 2. Persist the document; empty optional fields are omitted
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const created = await contentApi.createDocument({
        title: title.trim(),
        description: description.trim() || undefined,
        content: content.trim() ? content : undefined,
        fileUrl: fileUrl.trim() || undefined,
        courseId: courseId || undefined,
        isPublic,
      });
      alert(`"${created.title}" created successfully!`);

      // 3. Reset the form before handing the real backend ID to the parent
      resetAllData();
      onSuccess(created.id);
    } catch (err) {
      setSubmitError(toErrorMessage(err, "Failed to create the document. Please try again."));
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
            placeholder="Enter document title"
            data-testid="document-title-input"
          />
          {titleError && (
            <p role="alert" style={{ color: "red" }} data-testid="document-title-error">
              {titleError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-[120px] rounded-[12px]"
            placeholder="Describe your document..."
            data-testid="document-description-input"
          />
        </div>

        <VisibilityToggle checked={isPublic} onChange={setIsPublic} courseId={courseId} disabled={isSubmitting} testIdPrefix="document" />

        <DocumentContentFields
          content={content}
          fileUrl={fileUrl}
          errors={fieldErrors}
          onContentChange={(value) => {
            setContent(value);
            setFieldErrors({});
          }}
          onFileUrlChange={(value) => {
            setFileUrl(value);
            setFieldErrors({});
          }}
        />

        {submitError && (
          <p role="alert" className="text-sm text-center" style={{ color: "red" }} data-testid="document-submit-error">
            {submitError}
          </p>
        )}

        <Button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="h-[60px] mx-auto block rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c] cursor-pointer"
          data-testid="document-submit-button"
        >
          {isSubmitting ? "Creating..." : "Create Document"}
        </Button>
      </Card>
    </div>
  );
}
