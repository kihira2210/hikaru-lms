import React, { useState, useEffect, useCallback, useRef } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import {
  Trash2,
  Save,
  Undo2,
  AlertTriangle,
  X,
  FileText,
} from "lucide-react";

// --- INTERFACES ---
interface DocumentSet {
  id: string;
  title: string;
  description: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  fileContent?: string; // Base64 string
  createdAt: string;
}

interface DocumentEditorProps {
  contentId: string;
  onBack: () => void;
  onSuccess: () => void;
  // Ref passed from parent
  onCheckUnsavedRef?: React.MutableRefObject<(() => boolean) | null>;
}

// --- UTILITY FUNCTIONS ---
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const deepEqual = (obj1: any, obj2: any) => {
  try { return JSON.stringify(obj1) === JSON.stringify(obj2); } catch (e) { return false; }
};

const convertFileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
};

// --- COMPONENT ---
export default function DocumentEditor({
  contentId,
  onBack,
  onSuccess,
  onCheckUnsavedRef,
}: DocumentEditorProps) {
  // --- STATE ---
  const [isLoading, setIsLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  // existingFile contains contentUrl (base64)
  const [existingFile, setExistingFile] = useState<{
    name: string;
    type: string;
    contentUrl?: string;
  } | null>(null);

  const [newFile, setNewFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);

  const [titleError, setTitleError] = useState("");
  const [fileError, setFileError] = useState("");

  const titleRef = useRef<HTMLDivElement>(null);
  const fileUploadRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const initialDataRef = useRef<{ title: string; description: string } | null>(null);

  // --- EFFECTS: LOAD DATA ---
  useEffect(() => {
    const data = localStorage.getItem("documents_sets");
    if (data) {
      try {
        const allSets: DocumentSet[] = JSON.parse(data);
        const targetSet = allSets.find((set) => set.id === contentId);

        if (targetSet) {
          setTitle(targetSet.title);
          setDescription(targetSet.description);
          setExistingFile({
            name: targetSet.fileName,
            type: targetSet.fileType,
            contentUrl: targetSet.fileContent, // Retrieve Base64 string
          });

          initialDataRef.current = {
            title: targetSet.title,
            description: targetSet.description,
          };
        } else {
          alert("Document not found.");
          onBack();
        }
      } catch (error) {
        console.error("Loading error:", error);
        onBack();
      }
    } else {
      onBack();
    }
    setIsLoading(false);
  }, [contentId, onBack]);

  // --- LOGIC: UNSAVED CHANGES ---
  const hasUnsavedChanges = useCallback(() => {
    if (!initialDataRef.current) return false;
    const currentData = { title: title.trim(), description: description.trim() };
    return !deepEqual(currentData, initialDataRef.current) || newFile !== null;
  }, [title, description, newFile]);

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
  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const f = e.target.files[0];
      if (f.size > 4 * 1024 * 1024) {
        setFileError("File too large for LocalStorage (>4MB).");
        return;
      }
      setNewFile(f);
      setFileError("");
    }
  };

  const clearNewFile = useCallback(() => {
    setNewFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setFileKey((prev) => prev + 1);
  }, []);

  const handleDelete = () => {
    if (!window.confirm("Permanently delete this Document?")) return;
    try {
      const data = localStorage.getItem("documents_sets");
      if (data) {
        const allSets: DocumentSet[] = JSON.parse(data);
        const newSets = allSets.filter((set) => set.id !== contentId);
        localStorage.setItem("documents_sets", JSON.stringify(newSets));
        initialDataRef.current = null;
        alert("Document deleted.");
        onBack();
      }
    } catch (e) { alert("Delete failed."); }
  };

  const handleSave = async () => {
    if (!hasUnsavedChanges()) { alert("No changes."); return; }
    
    let valid = true;
    if (!title.trim()) {
      setTitleError("Required");
      titleRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      valid = false;
    }
    if (!newFile && !existingFile) {
      setFileError("File required.");
      fileUploadRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      valid = false;
    }
    if (!valid) return;

    try {
      const data = localStorage.getItem("documents_sets");
      const allSets: DocumentSet[] = data ? JSON.parse(data) : [];
      const idx = allSets.findIndex((s) => s.id === contentId);

      if (idx > -1) {
        let newFileBase64 = allSets[idx].fileContent; // Default to old content
        if (newFile) {
          newFileBase64 = await convertFileToBase64(newFile); // Convert if new file
        }

        const updatedSet = {
          ...allSets[idx],
          title: title.trim(),
          description: description.trim(),
          fileName: newFile ? newFile.name : allSets[idx].fileName,
          fileType: newFile ? newFile.type : allSets[idx].fileType,
          fileSize: newFile ? newFile.size : allSets[idx].fileSize,
          fileContent: newFileBase64,
        };

        allSets[idx] = updatedSet;
        localStorage.setItem("documents_sets", JSON.stringify(allSets));
        alert("Saved!");
        onSuccess();
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "QuotaExceededError") {
        alert("Error: File too large for storage.");
      } else {
        alert("Save failed.");
      }
    }
  };

  if (isLoading) return <div className="p-10 text-center">Loading...</div>;

  // --- RENDER LOGIC ---
  const previewUrl = newFile ? URL.createObjectURL(newFile) : existingFile?.contentUrl;
  const previewType = newFile ? newFile.type : existingFile?.type;
  const previewName = newFile ? newFile.name : existingFile?.name;
  const isNew = !!newFile; 

  return (
    <div className="p-10 max-w-4xl mx-auto">
      <h2 className="text-3xl font-bold mb-6 text-[#2f327d]">Edit Document</h2>
      
      <Card className="p-8 rounded-[20px] shadow-md space-y-6">
        {/* Title & Description inputs */}
        <div className="space-y-2" ref={titleRef}>
          <Label className="font-semibold">Title <span style={{ color: "red" }}>*</span>
          </Label>
          <Input 
          placeholder="Enter document title"
          value={title} onChange={(e) => setTitle(e.target.value)} className={`h-[60px] rounded-[12px] ${titleError ? "border-red-500" : ""}`} />
          {titleError && <p style={{ color: "red" }}>{titleError}</p>}
        </div>
        <div className="space-y-2">
          <Label className="font-semibold">Description</Label>
          <Textarea 
          placeholder="Describe your document..."
          value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[150px] rounded-[12px]" />
        </div>

        {/* Upload & Preview */}
        <div className="space-y-4" ref={fileUploadRef}>
          <div className="flex items-center gap-3">
            <Input
              key={fileKey} ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,.txt,.png,.jpg"
              onChange={onFileChange}
              className="h-[45px] w-[250px] rounded-[12px] cursor-pointer text-sm file:mr-4 file:bg-[#49bbbd] file:text-white"
            />
            {newFile && <X className="w-6 h-6 cursor-pointer text-gray-500 hover:text-red-500" onClick={clearNewFile} />}
          </div>
          {fileError && <p style={{ color: "red" }}>{fileError}</p>}

          <div className="p-4 border rounded-[12px] bg-gray-50">
            <div className="flex items-center justify-between mb-2">
               <div className="flex items-center gap-2">
                 <p className="font-medium text-[#49bbbd]">
                   {isNew ? "New file selected:" : "Current Saved File:"} <strong>{previewName}</strong>
                 </p>
                 {isNew && <Badge className="bg-[#f48c06] px-4 py-1">Not Saved Yet</Badge>}
               </div>
            </div>

            {/* PREVIEW AREA */}
            {previewUrl ? (
              <>
                {previewType === "application/pdf" && (
                  <div className="mt-4 rounded-[12px] border h-[80vh] overflow-hidden">
                    <iframe src={previewUrl} className="w-full h-full" title="Preview" style={{ minHeight: "80vh" }}/>
                  </div>
                )}
                {previewType?.startsWith("image/") && (
                  <img src={previewUrl} alt="preview" className="w-full max-w-md mt-4 rounded-[12px] border shadow-sm object-contain" />
                )}
                {!previewType?.startsWith("image/") && previewType !== "application/pdf" && (
                   <div className="mt-4 flex items-center gap-3 p-4 bg-white rounded-lg border">
                     <FileText className="w-10 h-10 text-gray-400" />
                     <p className="text-sm text-gray-500">Preview not available for this file type.</p>
                   </div>
                )}
              </>
            ) : (
               <p className="text-red-500">No file content found in storage.</p>
            )}
          </div>
        </div>
      </Card>

      {/* Footer Buttons */}
      <div className="flex justify-between items-center mt-8">
        <Button onClick={handleDelete} variant="destructive" className="h-[50px] px-6 rounded-[12px] cursor-pointer font-semibold">
          <Trash2 className="w-5 h-5 mr-2" /> Delete Document
        </Button>
        <div className="flex items-center gap-3">
          {hasUnsavedChanges() && (
            <span className="font-medium flex items-center gap-1 mr-2" style={{ color: "#f59e0b" }}>
              <AlertTriangle className="w-5 h-5" /> Unsaved Changes
            </span>
          )}
          <Button onClick={() => { if(!hasUnsavedChanges() || window.confirm("Discard changes?")) onBack(); }} variant="outline" className="h-[50px] px-6 rounded-[12px] cursor-pointer">
            <Undo2 className="w-5 h-5 mr-2" /> Back
          </Button>
          <Button onClick={handleSave} className="h-[50px] px-6 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c] cursor-pointer">
            <Save className="w-5 h-5 mr-2" /> Save Changes
          </Button>
        </div>
      </div>
    </div>
  );
}

// Badge Component
function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full text-xs font-medium text-white ${className}`}>
      {children}
    </span>
  );
}