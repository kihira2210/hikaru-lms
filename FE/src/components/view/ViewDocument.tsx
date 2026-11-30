import { useState, useEffect, useCallback } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { Undo2, ExternalLink, FileText } from "lucide-react";
import NavigationHeader from "../shared/NavigationHeader";
import EditContentButton from "../shared/EditContentButton";
import { canEditContent } from "../../services/permissions";
import { contentApi } from "../../services/contentApi";
import type { MaterialDto } from "../../types/content";
import { toErrorMessage } from "../create/quiz/quizApiMappers";

interface DocumentViewerProps {
  contentId: string;
  onBack: () => void;
  /** Opens the full-screen document editor (shown only to users allowed to edit). */
  onEdit?: (id: string) => void;
  onNavigate?: (page: string, data?: unknown) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email?: string; avatar?: string };
  isAdmin?: boolean;
}

/**
 * Document reading page backed by GET /content/material/:id. Shows the stored
 * lecture text (`extractedText`), an optional external resource link (`fileUrl`, http/https only)
 * and an Edit action that opens the full-screen editor.
 * @param props - Document ID plus navigation, sign-out and current user info for the header.
 */
export default function DocumentViewer({
  contentId,
  onBack,
  onEdit,
  onNavigate,
  onSignOut,
  currentUser,
  isAdmin = false,
}: DocumentViewerProps) {
  const [doc, setDoc] = useState<MaterialDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  /** Fetches the document from the backend and rejects non-document materials. */
  const loadDocument = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const dto = await contentApi.getMaterialById(contentId);
      if (dto.type !== "DOCUMENT") throw new Error("This content is not a document.");
      setDoc(dto);
    } catch (err) {
      setLoadError(toErrorMessage(err, "Failed to load the document."));
    } finally {
      setIsLoading(false);
    }
  }, [contentId]);

  useEffect(() => {
    void loadDocument();
  }, [loadDocument]);

  if (isLoading && !doc) {
    return <div className="p-10 text-center text-[#2f327d] font-medium" data-testid="document-view-loading">Loading document...</div>;
  }

  if (!doc) {
    return (
      <div className="p-10 text-center space-y-4">
        <p role="alert" style={{ color: "red" }} data-testid="document-view-error">{loadError ?? "Document not found."}</p>
        <Button variant="outline" onClick={onBack} className="cursor-pointer" data-testid="document-view-back-button">
          <Undo2 className="w-5 h-5 mr-2" /> Back to Course
        </Button>
      </div>
    );
  }

  const text = doc.extractedText?.trim() ? doc.extractedText : "";
  // Only absolute external links are opened; plain-text/Markdown documents never get a resource button
  const rawUrl = doc.fileUrl?.trim() ?? "";
  const resourceUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : "";

  return (
    <>
      <div className="min-h-screen bg-white flex flex-col">
        <NavigationHeader
          onNavigate={onNavigate ?? (() => {})}
          onSignOut={onSignOut ?? (() => {})}
          currentPage="view-document"
          currentUser={currentUser ?? { name: "Anonymous" }}
          isAdmin={isAdmin}
        />

        <div className="flex-1 p-10 max-w-[1200px] mx-auto w-full">
          {/* Header: title, metadata and edit action */}
          <div className="flex justify-between items-start mb-6">
            <div className="text-left">
              <h1 className="font-['Poppins',sans-serif] text-[40px] text-[#2f327d] mb-2" data-testid="document-view-title">{doc.title}</h1>
              <p className="text-gray-500 text-sm">Created: {new Date(doc.createdAt).toLocaleDateString()}</p>
            </div>
            {onEdit && canEditContent(doc) && (
              <EditContentButton onClick={() => onEdit(doc.id)} label="Edit Document" testId="document-edit-button" />
            )}
          </div>

          <div className="mb-6">
            <Button
              onClick={onBack}
              variant="outline"
              className="h-[50px] px-8 rounded-[12px] border-gray-400 text-gray-600 hover:bg-gray-100 cursor-pointer"
              data-testid="document-view-back-button"
            >
              <Undo2 className="w-5 h-5 mr-2" /> Back to Course
            </Button>
          </div>

          <Card className="p-8 rounded-[20px] shadow-md space-y-8 w-full max-w-full">
            {doc.description && (
              <div className="space-y-2">
                <Label className="font-semibold text-sm text-[#252641]">Description</Label>
                <div className="p-6 bg-gray-50 rounded-[12px] text-gray-700 whitespace-pre-wrap border border-gray-100 text-sm text-left">
                  {doc.description}
                </div>
              </div>
            )}

            {/* Lecture text in a bounded scroll area */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <Label className="font-semibold text-lg text-[#252641]">Content</Label>
                {resourceUrl && (
                  <a
                    href={resourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center px-4 py-2 rounded-[10px] border border-[#49bbbd] text-[#49bbbd] text-sm font-medium hover:bg-[#49bbbd] hover:text-white"
                    data-testid="document-open-resource-link"
                  >
                    <ExternalLink className="w-4 h-4 mr-2" /> Open Resource
                  </a>
                )}
              </div>

              {text ? (
                <div
                  className="p-6 bg-gray-50 rounded-[12px] border border-gray-100 text-gray-800 text-left whitespace-pre-wrap"
                  style={{ maxHeight: "70vh", overflowY: "auto", lineHeight: 1.7, wordBreak: "break-word" }}
                  data-testid="document-view-content"
                >
                  {text}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-10 bg-gray-50 rounded-[12px] border border-gray-100" data-testid="document-view-empty">
                  <FileText className="w-12 h-12 text-[#49bbbd] mb-3" />
                  <p className="text-gray-500">
                    {resourceUrl ? "This document is hosted externally. Use \"Open Resource\" to view it." : "This document has no text content."}
                  </p>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

    </>
  );
}
