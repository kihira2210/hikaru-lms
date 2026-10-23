import React, { useState, useEffect } from "react";
import { Card } from "../ui/card";
import NavigationHeader from "../shared/NavigationHeader";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { 
  Undo2, 
  Edit, 
  Download, 
  FileText, 
  Image as ImageIcon 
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

interface DocumentViewerProps {
  contentId: string;
  onBack: () => void;
  onEdit: (id: string) => void;
  onNavigate?: (page: string, data?: any) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email?: string; avatar?: string };
  isAdmin?: boolean;
}

export default function DocumentViewer({
  contentId,
  onBack,
  onEdit,
  onNavigate,
  onSignOut,
  currentUser,
  isAdmin = false,
}: DocumentViewerProps) {
  const [data, setData] = useState<DocumentSet | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [fileChecked, setFileChecked] = useState(false);

  // --- LOAD DATA ---
  useEffect(() => {
    const run = async () => {
      const localData = localStorage.getItem("documents_sets");
      console.debug("ViewDocument: contentId=", contentId);
      if (!localData) {
        console.warn("No documents_sets found in localStorage");
        setData(null);
        setIsLoading(false);
        return;
      }
      try {
        const allSets: DocumentSet[] = JSON.parse(localData);
        console.debug("ViewDocument: loaded document sets", allSets.length, allSets.map(s => s.id));
        const foundSet = allSets.find((set) => set.id === contentId);
        console.debug("ViewDocument: foundSet=", foundSet);
        if (foundSet) {
          // If the document lacks embedded file content, attempt to detect whether
          // the frontend public file or the backend file endpoint is available.
          if (!foundSet.fileContent && foundSet.fileName) {
            const encodedName = encodeURIComponent(foundSet.fileName);
            const publicUrl = `/files/${encodedName}`;
            const backendUrl = `/api/auth/files/${encodedName}`;

            const chooseWorkingUrl = async () => {
              try {
                // Try public path first
                const head = await fetch(publicUrl, { method: "HEAD" });
                if (head && head.status === 200) {
                  foundSet.fileContent = publicUrl;
                  setData({ ...foundSet });
                  return;
                }
              } catch (e) {
                console.debug("Public file HEAD failed, trying backend", e);
              }
              try {
                const head2 = await fetch(backendUrl, { method: "HEAD" });
                if (head2 && head2.status === 200) {
                  foundSet.fileContent = backendUrl;
                  setData({ ...foundSet });
                  return;
                }
              } catch (e) {
                console.debug("Backend file HEAD failed", e);
              }
              // None worked; still set the publicUrl so the iframe will attempt to load it
              foundSet.fileContent = publicUrl;
              setData({ ...foundSet });
            };

            // await the check so we don't render a premature 'not found' UI
            await chooseWorkingUrl();
            setFileChecked(true);
          } else {
            setData(foundSet);
          }
        } else {
          console.warn("Document not found for id:", contentId);
          setData(null);
          setIsLoading(false);
          return;
        }
      } catch (error) {
        console.error("Error loading document:", error);
        onBack();
      }
      setIsLoading(false);
    };
    run();
  }, [contentId, onBack]);

  // --- DOWNLOAD HANDLER ---
  const handleDownload = () => {
    if (!data?.fileContent) return;
    const link = document.createElement("a");
    link.href = data.fileContent;
    link.download = data.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (isLoading) return <div className="p-10 text-center">Loading document...</div>;
  if (!data) return (
    <div className="p-10 text-center">
      <p className="text-red-500 text-lg">Document not found.</p>
      <p className="text-sm text-gray-600 mt-2">Please verify localStorage key `documents_sets` contains the sample id, or check backend availability in the console.</p>
      <div className="mt-6">
        <Button onClick={onBack} variant="outline" className="h-[50px] px-8 rounded-[12px]">Back</Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <NavigationHeader
        onNavigate={onNavigate ?? (() => {})}
        onSignOut={onSignOut ?? (() => {})}
        currentPage={"view-document"}
        currentUser={currentUser ?? { name: "Anonymous" }}
        isAdmin={isAdmin}
      />

      <div className="flex-1 p-10 max-w-[1200px] mx-auto w-full">
        {/* HEADER */}
        <div className="flex justify-between items-start mb-6">
          <div className="text-left">
            <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">{data.fileName}</h1>
            <p className="text-lg text-gray-600 font-medium mb-1 font-['Poppins',sans-serif]">{data.title}</p>
            <p className="text-gray-500 text-sm">
              Created: {new Date(data.createdAt).toLocaleDateString()} • Size: {(data.fileSize / 1024).toFixed(2)} KB
            </p>
          </div>
          <Button 
            onClick={() => onEdit(data.id)}
            className="bg-[#49bbbd] hover:bg-[#3a9a9c] text-white rounded-[12px] cursor-pointer"
          >
            <Edit className="w-4 h-4 mr-2" /> Edit Document
          </Button>
        </div>

        {/* Back to Course Button */}
        <div className="mb-6">
          <Button
            onClick={onBack}
            variant="outline"
            className="h-[50px] px-8 rounded-[12px] border-gray-400 text-gray-600 hover:bg-gray-100 cursor-pointer"
          >
            <Undo2 className="w-5 h-5 mr-2" /> Back to Course
          </Button>
        </div>

        <Card className="p-8 rounded-[20px] shadow-md space-y-8 w-full max-w-full">
        {/* DESCRIPTION */}
        {data.description && (
          <div className="space-y-2">
            <Label className="font-semibold text-sm text-[#252641]">Description</Label>
            <div className="p-6 bg-gray-50 rounded-[12px] text-gray-700 whitespace-pre-wrap border border-gray-100 text-sm text-left font-['Poppins',sans-serif]">
              {data.description}
            </div>
          </div>
        )}

        {/* FILE PREVIEW SECTION */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
             <Label className="font-semibold text-lg text-[#252641]">File Content: {data.fileName}</Label>
             
             {/* Download Button */}
             <Button 
                variant="outline" 
                onClick={handleDownload}
                className="h-[35px] text-sm border-[#49bbbd] text-[#49bbbd] hover:bg-[#49bbbd] hover:text-white transition-colors cursor-pointer"
             >
               <Download className="w-4 h-4 mr-2" /> Download File
             </Button>
          </div>

          <div className="p-1 border rounded-[12px] bg-gray-100 overflow-hidden">
            {data.fileContent ? (
              <>
                {/* PDF View */}
                {data.fileType === "application/pdf" && (
                  <iframe
                    src={data.fileContent}
                    className="w-full h-[80vh] rounded-[8px] bg-white"
                    title="PDF Viewer"
                    style={{ minHeight: "80vh" }}
                  />
                )}

                {/* Image View */}
                {data.fileType.startsWith("image/") && (
                  <div className="flex justify-center bg-white rounded-[8px] p-4 min-h-[400px] items-center">
                    <img
                      src={data.fileContent}
                      alt="Document Preview"
                      className="max-w-full max-h-[80vh] object-contain shadow-sm"
                    />
                  </div>
                )}

                {/* Fallback for other files */}
                {!data.fileType.startsWith("image/") && data.fileType !== "application/pdf" && (
                  <div className="flex flex-col items-center justify-center h-[300px] bg-white rounded-[8px]">
                     <FileText className="w-16 h-16 text-[#49bbbd] mb-4" />
                     <p className="text-lg font-medium text-gray-700">{data.fileName}</p>
                     <p className="text-gray-500 mb-6">Preview not supported for this file type.</p>
                     <Button onClick={handleDownload}>Download to View</Button>
                  </div>
                )}
              </>
            ) : (
              <div className="p-10 text-center text-red-500">
                File content is missing or damaged.
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  </div>
  );
}