import React, { useRef, useState } from "react";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Textarea } from "../../ui/textarea";

/** Maximum size of a local text file that may be loaded into the editor (2 MB). */
const MAX_TEXT_FILE_BYTES = 2 * 1024 * 1024;

/** File extensions accepted by the client-side text loader. */
const ACCEPTED_EXTENSIONS = [".txt", ".md"];

/** Validation errors produced by {@link validateDocumentFields}. */
export interface DocumentFieldErrors {
  content?: string;
  fileUrl?: string;
}

/**
 * Validates the document body: at least one of `content` / `fileUrl` is required,
 * and a non-empty `fileUrl` must be an absolute http(s) link.
 * @param content - Lecture notes or text typed by the user.
 * @param fileUrl - Optional external resource link.
 * @returns Field errors; an empty object means the fields are valid.
 */
export const validateDocumentFields = (content: string, fileUrl: string): DocumentFieldErrors => {
  const url = fileUrl.trim();
  // Relative paths such as "/files/x.pdf" would open the app itself instead of a resource
  if (url && !/^https?:\/\/\S+$/i.test(url)) {
    return {
      fileUrl: url.startsWith("/")
        ? "Relative paths are not supported. Enter a full URL (https://...) or leave the field empty."
        : "Enter a full URL starting with http:// or https:// (no spaces), or leave the field empty.",
    };
  }
  if (!content.trim() && !url) {
    return { content: "Please enter the document content or provide an external link." };
  }
  return {};
};

interface DocumentContentFieldsProps {
  content: string;
  fileUrl: string;
  errors?: DocumentFieldErrors;
  onContentChange: (value: string) => void;
  onFileUrlChange: (value: string) => void;
}

/**
 * Shared document body inputs used by the create and edit flows: a text area for
 * lecture notes, a local `.txt` / `.md` loader that fills the text area, and an
 * optional external link.
 * @param props - Controlled values, validation errors and change callbacks.
 */
export default function DocumentContentFields({
  content,
  fileUrl,
  errors = {},
  onContentChange,
  onFileUrlChange,
}: DocumentContentFieldsProps) {
  const [fileError, setFileError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  /** Reads the selected text file and replaces the current content with it. */
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 1. Reset the input so the same file can be selected again later
    if (fileInputRef.current) fileInputRef.current.value = "";

    // 2. Validate extension and size before reading
    const name = file.name.toLowerCase();
    if (!ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext))) {
      setFileError("Only .txt and .md files are supported.");
      return;
    }
    if (file.size > MAX_TEXT_FILE_BYTES) {
      setFileError("The file is too large (max 2 MB).");
      return;
    }

    // 3. Read as plain text and populate the content field
    const reader = new FileReader();
    reader.onload = () => {
      setFileError("");
      onContentChange(typeof reader.result === "string" ? reader.result : "");
    };
    reader.onerror = () => setFileError("Could not read the selected file.");
    reader.readAsText(file);
  };

  return (
    <>
      <div className="space-y-2">
        <Label>
          Content <span style={{ color: "red" }}>*</span>
        </Label>
        <Textarea
          value={content}
          onChange={(e) => onContentChange(e.target.value)}
          placeholder="Paste or type your lecture notes here..."
          className={`rounded-[12px] ${errors.content ? "border-red-500" : ""}`}
          style={{ minHeight: "260px" }}
          data-testid="document-content-input"
        />
        {errors.content && <p role="alert" style={{ color: "red" }} data-testid="document-content-error">{errors.content}</p>}
      </div>

      <div className="space-y-2">
        <Label>Load from a text file (.txt, .md)</Label>
        <Input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS.join(",")}
          onChange={handleFileSelect}
          className="h-[45px] rounded-[12px] cursor-pointer"
          style={{ maxWidth: "320px" }}
          data-testid="document-file-input"
        />
        {fileError && <p role="alert" style={{ color: "red" }} data-testid="document-file-error">{fileError}</p>}
      </div>

      <div className="space-y-2">
        <Label>External link (optional)</Label>
        <Input
          value={fileUrl}
          onChange={(e) => onFileUrlChange(e.target.value)}
          placeholder="https://example.com/resource"
          className={`h-[50px] rounded-[12px] ${errors.fileUrl ? "border-red-500" : ""}`}
          data-testid="document-url-input"
        />
        {errors.fileUrl && <p role="alert" style={{ color: "red" }} data-testid="document-url-error">{errors.fileUrl}</p>}
      </div>
    </>
  );
}
