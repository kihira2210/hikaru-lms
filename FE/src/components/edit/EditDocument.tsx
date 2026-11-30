import React, { useState, useEffect, useCallback, useRef } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Trash2, Save, Undo2, AlertTriangle } from "lucide-react";
import { contentApi } from "../../services/contentApi";
import type { MaterialDto } from "../../types/content";
import { toErrorMessage } from "../create/quiz/quizApiMappers";
import VisibilityToggle from "../shared/VisibilityToggle";
import DocumentContentFields, {
  type DocumentFieldErrors,
  validateDocumentFields,
} from "../create/document/DocumentContentFields";

interface DocumentEditorProps {
  contentId: string;
  onBack: () => void;
  /** Called after a successful save (and after a delete when `onDeleted` is omitted). */
  onSuccess: () => void;
  /** Called after the document was deleted; defaults to `onSuccess`. */
  onDeleted?: () => void;
  /** Ref the parent fills with this editor's unsaved-changes check. */
  onCheckUnsavedRef?: React.MutableRefObject<(() => boolean) | null>;
}

/** Editable document fields. */
interface DocumentForm {
  title: string;
  description: string;
  content: string;
  fileUrl: string;
  isPublic: boolean;
  /** Read-only course binding (helper text of the visibility switch; never sent). */
  courseId: string | null;
}

/** Maps a backend document (text stored in `extractedText`) to form values. */
const toForm = (dto: MaterialDto): DocumentForm => ({
  title: dto.title,
  description: dto.description ?? "",
  content: dto.extractedText ?? "",
  fileUrl: dto.fileUrl ?? "",
  isPublic: dto.isPublic,
  courseId: dto.courseId,
});

/** Serializes trimmed form values for unsaved-change detection. */
const snapshot = (form: DocumentForm) =>
  JSON.stringify({
    title: form.title.trim(),
    description: form.description.trim(),
    content: form.content,
    fileUrl: form.fileUrl.trim(),
    isPublic: form.isPublic,
  });

/**
 * Document editor backed by GET/PUT /content/material/:id and DELETE /content/:id.
 * @param props - Document ID, navigation callbacks and the parent's unsaved-check ref.
 */
export default function DocumentEditor({ contentId, onBack, onSuccess, onDeleted, onCheckUnsavedRef }: DocumentEditorProps) {
  const [form, setForm] = useState<DocumentForm>({ title: "", description: "", content: "", fileUrl: "", isPublic: false, courseId: null });
  const [titleError, setTitleError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<DocumentFieldErrors>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const initialRef = useRef<string | null>(null);
  const titleRef = useRef<HTMLDivElement>(null);

  /** Applies a backend document to the form and resets the change baseline. */
  const applyDto = useCallback((dto: MaterialDto) => {
    const next = toForm(dto);
    initialRef.current = snapshot(next);
    setForm(next);
  }, []);

  // 1. Load the document whenever the target ID changes
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);
    initialRef.current = null;

    const load = async () => {
      try {
        const dto = await contentApi.getMaterialById(contentId);
        if (cancelled) return;
        if (dto.type !== "DOCUMENT") setLoadError("This content is not a document.");
        else applyDto(dto);
      } catch (err) {
        if (!cancelled) setLoadError(toErrorMessage(err, "Failed to load the document."));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void load();

    return () => {
      cancelled = true;
    };
  }, [contentId, applyDto]);

  const hasUnsavedChanges = useCallback(
    () => initialRef.current !== null && snapshot(form) !== initialRef.current,
    [form]
  );

  // 2. Register the unsaved-changes check with the parent
  useEffect(() => {
    if (onCheckUnsavedRef) onCheckUnsavedRef.current = hasUnsavedChanges;
    return () => {
      if (onCheckUnsavedRef) onCheckUnsavedRef.current = null;
    };
  }, [hasUnsavedChanges, onCheckUnsavedRef]);

  // 3. Warn before closing the browser tab with pending changes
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

  /** Updates one form field and clears the related validation error. */
  const updateField = (field: "title" | "description" | "content" | "fileUrl", value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (field === "title") setTitleError("");
    else setFieldErrors({});
  };

  /** Validates the form and applies a partial update (`courseId` is never sent, so it stays untouched). */
  const handleSave = async () => {
    if (!hasUnsavedChanges()) {
      alert("No changes to save.");
      return;
    }

    // 1. Validate title and require either content or an external link
    const nextTitleError = form.title.trim() ? "" : "Title is required.";
    const nextFieldErrors = validateDocumentFields(form.content, form.fileUrl);
    setTitleError(nextTitleError);
    setFieldErrors(nextFieldErrors);
    if (nextTitleError || nextFieldErrors.content || nextFieldErrors.fileUrl) {
      if (nextTitleError) titleRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    // 2. Persist; the backend maps `content` to the document's `extractedText` column
    setIsSaving(true);
    setActionError(null);
    try {
      const updated = await contentApi.updateMaterial(contentId, {
        title: form.title.trim(),
        description: form.description.trim(),
        content: form.content,
        fileUrl: form.fileUrl.trim(),
        isPublic: form.isPublic,
      });
      applyDto(updated);
      alert("Changes saved successfully!");
      onSuccess();
    } catch (err) {
      setActionError(toErrorMessage(err, "Failed to save the document."));
    } finally {
      setIsSaving(false);
    }
  };

  /** Confirms and deletes the document on the backend. */
  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this document?")) return;
    setIsSaving(true);
    setActionError(null);
    try {
      await contentApi.deleteContent(contentId);
      initialRef.current = null; // Prevents a stale "unsaved changes" prompt after deletion
      alert("Document deleted successfully.");
      (onDeleted ?? onSuccess)();
    } catch (err) {
      setActionError(toErrorMessage(err, "Failed to delete the document."));
    } finally {
      setIsSaving(false);
    }
  };

  /** Leaves the editor, confirming first when there are pending changes. */
  const handleDiscard = () => {
    if (hasUnsavedChanges() && !window.confirm("Discard changes?")) return;
    onBack();
  };

  if (isLoading) return <div className="p-10 text-center text-[#2f327d] font-medium" data-testid="document-edit-loading">Loading document...</div>;

  if (loadError) {
    return (
      <div className="p-10 text-center space-y-4">
        <p role="alert" style={{ color: "red" }} data-testid="document-edit-load-error">{loadError}</p>
        <Button variant="outline" onClick={onBack} className="cursor-pointer" data-testid="document-edit-back-button">
          <Undo2 className="w-5 h-5 mr-2" /> Back
        </Button>
      </div>
    );
  }

  return (
    <div className="p-10 max-w-4xl mx-auto">
      <h2 className="text-3xl font-bold mb-6 text-[#2f327d]">Edit Document</h2>
      <Card className="p-8 rounded-[20px] shadow-md space-y-6">
        <div className="space-y-2" ref={titleRef}>
          <Label>Title <span style={{ color: "red" }}>*</span></Label>
          <Input value={form.title} onChange={(e) => updateField("title", e.target.value)} className={`h-[60px] rounded-[12px] ${titleError ? "border-red-500" : ""}`} placeholder="Enter document title" data-testid="document-title-input" />
          {titleError && <p role="alert" style={{ color: "red" }} data-testid="document-title-error">{titleError}</p>}
        </div>

        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea value={form.description} onChange={(e) => updateField("description", e.target.value)} className="min-h-[120px] rounded-[12px]" placeholder="Describe your document..." data-testid="document-description-input" />
        </div>

        <VisibilityToggle
          checked={form.isPublic}
          onChange={(isPublic) => setForm((prev) => ({ ...prev, isPublic }))}
          courseId={form.courseId}
          disabled={isSaving}
          testIdPrefix="document"
        />

        <DocumentContentFields
          content={form.content}
          fileUrl={form.fileUrl}
          errors={fieldErrors}
          onContentChange={(value) => updateField("content", value)}
          onFileUrlChange={(value) => updateField("fileUrl", value)}
        />
      </Card>

      {actionError && <p role="alert" className="mt-6 text-sm text-center" style={{ color: "red" }} data-testid="document-edit-error">{actionError}</p>}

      <div className="flex justify-between items-center mt-8">
        <Button onClick={handleDelete} disabled={isSaving} variant="destructive" className="h-[50px] px-6 rounded-[12px] font-semibold cursor-pointer" data-testid="document-delete-button">
          <Trash2 className="w-5 h-5 mr-2" /> Delete Document
        </Button>
        <div className="flex items-center gap-3">
          {hasUnsavedChanges() && <span className="font-medium flex items-center gap-1" style={{ color: "#f59e0b" }}><AlertTriangle className="w-5 h-5" /> Unsaved Changes</span>}
          <Button onClick={handleDiscard} variant="outline" className="h-[50px] px-6 rounded-[12px] cursor-pointer" data-testid="document-discard-button">
            <Undo2 className="mr-2 w-5 h-5" /> Back
          </Button>
          <Button onClick={handleSave} disabled={isSaving} className="h-[50px] px-6 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c] cursor-pointer" data-testid="document-save-button">
            <Save className="mr-2 w-5 h-5" /> {isSaving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}
