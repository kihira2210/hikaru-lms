import React, { useState, useRef, useCallback, useEffect } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { X } from "lucide-react";
import { v4 as uuidv4 } from "uuid";

type UnsavedCheckFunction = () => boolean;
type ResetFunction = () => void;

interface DocumentProps {
  onBack: () => void;
  onCheckUnsavedDataRef: React.MutableRefObject<UnsavedCheckFunction | null> | null;
  onResetDataRef: React.MutableRefObject<ResetFunction | null> | null;
  onSuccess: (contentId: string) => void;
}

// Utility: Convert File to Base64
const convertFileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
};

export default function Document({
  onBack,
  onCheckUnsavedDataRef,
  onResetDataRef,
  onSuccess,
}: DocumentProps) {
  // --- STATE & REFS ---
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState("");
  const titleRef = useRef<HTMLDivElement | null>(null);
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const fileUploadRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileKey, setFileKey] = useState(0);

  // --- HANDLERS ---

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFile = e.target.files[0];
      // Check file size (approx 4MB limit for localStorage safety)
      if (selectedFile.size > 4 * 1024 * 1024) {
        setFileError("File is too large for LocalStorage demo (Max 4MB).");
        return;
      }
      setFile(selectedFile);
      setFileError("");
    }
  };

  const clearFile = useCallback(() => {
    if (
      file &&
      (file.type === "application/pdf" || file.type.startsWith("image/"))
    ) {
      URL.revokeObjectURL(URL.createObjectURL(file));
    }
    setFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setFileKey((prev) => prev + 1);
  }, [file]);

  const resetAllData = useCallback(() => {
    setTitle("");
    setTitleError("");
    setDescription("");
    setFileError("");
    clearFile();
  }, [clearFile]);

  const checkUnsavedData = useCallback(() => {
    return !!title.trim() || !!description.trim() || !!file;
  }, [title, description, file]);

  useEffect(() => {
    if (onCheckUnsavedDataRef) {
      onCheckUnsavedDataRef.current = checkUnsavedData;
      return () => {
        onCheckUnsavedDataRef.current = null;
      };
    }
  }, [onCheckUnsavedDataRef, checkUnsavedData]);

  useEffect(() => {
    if (onResetDataRef) {
      onResetDataRef.current = resetAllData;
      return () => {
        onResetDataRef.current = null;
      };
    }
  }, [onResetDataRef, resetAllData]);

  // --- SUBMISSION ---

  const handleSubmit = async () => {
    let valid = true;

    if (!title.trim()) {
      setTitleError("Title is required.");
      titleRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      valid = false;
    } else {
      setTitleError("");
    }

    if (!file) {
      setFileError("Please upload a file.");
      fileUploadRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      valid = false;
    } else {
      setFileError("");
    }

    if (!valid) return;

    try {
      // Convert file to Base64 before saving
      let fileBase64 = "";
      if (file) {
        fileBase64 = await convertFileToBase64(file);
      }

      const existingDataJSON = localStorage.getItem("documents_sets");
      const existingSets = existingDataJSON ? JSON.parse(existingDataJSON) : [];

      const newDocumentSet = {
        id: uuidv4(),
        title: title.trim(),
        description: description.trim(),
        fileName: file?.name,
        fileType: file?.type,
        fileSize: file?.size,
        fileContent: fileBase64, // Save file content
        createdAt: new Date().toISOString(),
      };

      const updatedSets = [newDocumentSet, ...existingSets];
      localStorage.setItem("documents_sets", JSON.stringify(updatedSets));

      alert(`"${newDocumentSet.title}" has been successfully created!`);
      onSuccess(newDocumentSet.id);
    } catch (e) {
      console.error("Error saving to LocalStorage:", e);
      // Catch QuotaExceededError
      if (e instanceof DOMException && e.name === "QuotaExceededError") {
        alert("Error: File is too large to save in LocalStorage.");
      } else {
        alert("Error: Could not save document.");
      }
    }
    
    resetAllData();
  };

  return (
    <div className="p-10 max-w-4xl mx-auto">
      <Card className="p-8 rounded-[20px] shadow-md space-y-6">
        {/* Title */}
        <div className="space-y-2" ref={titleRef}>
          <Label>Title <span style={{ color: "red" }}>*</span></Label>
          <Input
            placeholder="Enter document title"
            className={`h-[60px] rounded-[12px] ${titleError ? "border-red-500" : ""}`}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (e.target.value.trim()) setTitleError("");
            }}
          />
          {titleError && <p style={{ color: "red" }}>{titleError}</p>}
        </div>

        {/* Description */}
        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea
            placeholder="Describe your document..."
            className="min-h-[150px] rounded-[12px]"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* Upload */}
        <div className="space-y-2" ref={fileUploadRef}>
          <Label>Upload File <span style={{ color: "red" }}>*</span></Label>
          <div className="flex items-center gap-3">
            <Input
              key={fileKey}
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.png,.jpg,.jpeg"
              onChange={(e) => {
                onFileChange(e);
                if (e.target.files?.length) setFileError("");
              }}
              className={`h-[45px] w-[200px] rounded-[12px] cursor-pointer ${fileError ? "border-red-500" : ""}`}
            />
            {file && (
              <button onClick={clearFile} className="text-black hover:text-gray-600">
                <X className="w-5 h-5 cursor-pointer" />
              </button>
            )}
          </div>
          {fileError && <p style={{ color: "red" }}>{fileError}</p>}
        </div>

        {/* Preview */}
        {file && (
          <div className="p-4 border rounded-[12px] bg-gray-50">
            <div className="flex items-center justify-between">
              <p className="font-medium">File selected: <strong>{file.name}</strong></p>
            </div>
            {/* PDF Preview */}
            {file.type === "application/pdf" && (
              <div className="mt-4 rounded-[12px] border h-[80vh] overflow-hidden">
                <iframe src={URL.createObjectURL(file)} className="w-full h-full" style={{ minHeight: "80vh" }} />
              </div>
            )}
            {/* Image Preview */}
            {file.type.startsWith("image/") && (
              <img src={URL.createObjectURL(file)} alt="preview" className="w-64 mt-4 rounded-[12px]" />
            )}
            {/* Other */}
            {!file.type.startsWith("image/") && file.type !== "application/pdf" && (
               <p className="mt-4 text-gray-600">No preview available for this file type.</p>
            )}
          </div>
        )}

        <Button onClick={handleSubmit} className="h-[60px] mx-auto block rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c] cursor-pointer">
          Create Document
        </Button>
      </Card>
    </div>
  );
}