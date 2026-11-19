import React, { useState, useRef, useMemo } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import { AlertCircle, Search, Filter, Layers } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Alert, AlertDescription } from "../ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { tokenStorage } from "../../services/apiClient";
import type { ContentKind } from "../../types/content";
import { useContentLibrary, type LibraryItem } from "../shared/useContentLibrary";
import MyContentCard from "./MyContentCard";
import MyAttemptsList from "./MyAttemptsList";
import HistoryContentPanel from "./HistoryContentPanel";

interface UserHistoryProps {
  onNavigate: (page: string) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

/** The history screen shows either the list or one item in an editor/viewer. */
type HistoryView = { mode: "list" } | { mode: "edit" | "view"; id: string; kind: ContentKind };

/**
 * Learner history screen: the user's own content (GET /content/list filtered by creator)
 * and completed quiz attempts (GET /content/attempts/my), with inline edit/view panels.
 */
export default function UserHistory({ onNavigate, onSignOut, currentUser }: UserHistoryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [view, setView] = useState<HistoryView>({ mode: "list" });

  // Only the signed-in user's own content belongs to "My Content"
  const ownerId = useMemo(() => tokenStorage.getStoredUser()?.id ?? null, []);
  const { items, isLoading, error, reload, deleteItem } = useContentLibrary({ query: searchQuery, ownerId });

  // Ref passed to child editors to register their unsaved-data check
  const unsavedCheckRef = useRef<(() => boolean) | null>(null);

  // --- NAVIGATION ---
  /**
   * Asks for confirmation when an editor reports unsaved changes.
   * @param action - Wording used in the confirmation dialog.
   * @returns True when it is safe to leave the current view.
   */
  const confirmLeave = (action: string) => {
    if (view.mode !== "edit" || !unsavedCheckRef.current?.()) return true;
    return window.confirm(`You have unsaved changes. Are you sure you want to ${action}? Your changes will be lost.`);
  };

  const handleInternalNavigate = (page: string) => {
    if (!confirmLeave("leave")) return;
    unsavedCheckRef.current = null;
    onNavigate(page);
  };

  const handleInternalSignOut = () => {
    if (!confirmLeave("sign out")) return;
    unsavedCheckRef.current = null;
    onSignOut?.();
  };

  // --- CONTENT MANAGEMENT ---
  /** Confirms and deletes a content item through DELETE /content/:id. */
  const handleDeleteContent = async (item: LibraryItem) => {
    if (!window.confirm("Are you sure you want to delete this content?")) return;
    await deleteItem(item.id);
  };

  const openPanel = (mode: "edit" | "view", id: string, kind: ContentKind) => {
    unsavedCheckRef.current = null; // Reset the ref when switching panels
    setView({ mode, id, kind });
  };

  /** Returns to the list and reloads it so edits and deletions are reflected. */
  const handleGoBackToListView = () => {
    unsavedCheckRef.current = null;
    setView({ mode: "list" });
    void reload();
  };

  // --- RENDER ---
  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader
        onNavigate={handleInternalNavigate}
        onSignOut={handleInternalSignOut}
        currentPage="history"
        currentUser={currentUser ?? { name: "User", email: "" }}
        isAdmin={false}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {view.mode === "list" ? (
          <>
            <div className="mb-12">
              <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">My History</h1>
              <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
                View your created content and learning progress
              </p>
            </div>

            <div className="flex gap-4 mb-8">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 size-5 text-[#696984]" />
                <Input
                  placeholder="Search your content..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-[60px] pl-12 rounded-[80px]"
                  data-testid="history-search-input"
                />
              </div>
              <Button variant="outline" className="h-[60px] px-8 rounded-[80px]">
                <Filter className="size-5 mr-2" />
                Filter
              </Button>
            </div>

            <Tabs defaultValue="my-content" className="w-full">
              <TabsList className="mb-8">
                <TabsTrigger value="my-content" className="cursor-pointer">My Content</TabsTrigger>
                <TabsTrigger value="completed" className="cursor-pointer">Completed</TabsTrigger>
                <TabsTrigger value="in-progress" className="cursor-pointer">In Progress</TabsTrigger>
              </TabsList>

              <TabsContent value="my-content">
                {error && (
                  <Alert variant="destructive" className="mb-6" data-testid="history-error">
                    <AlertCircle />
                    <AlertDescription className="flex items-center justify-between gap-4">
                      <span>{error}</span>
                      <Button variant="outline" size="sm" onClick={() => void reload()} data-testid="history-retry-btn">
                        Retry
                      </Button>
                    </AlertDescription>
                  </Alert>
                )}

                {isLoading ? (
                  <div className="py-10 text-center text-gray-500" data-testid="history-loading">Loading your content...</div>
                ) : items.length === 0 && !error ? (
                  <Card className="p-12 rounded-[20px] shadow-md text-center border-dashed" data-testid="history-empty">
                    <div className="p-4 bg-[#f48c06] bg-opacity-10 rounded-full w-fit mx-auto mb-4">
                      <Layers className="size-12 text-[#f48c06]" />
                    </div>
                    <h3 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-2">
                      {searchQuery.trim() ? "No Matching Content" : "No Content Created Yet"}
                    </h3>
                    <p className="font-['Poppins',sans-serif] text-[18px] text-[#696984] mb-6">
                      Go to Quick Create to start building your study materials.
                    </p>
                    <Button
                      onClick={() => onNavigate("quick-create")}
                      className="h-[60px] px-8 rounded-[12px] bg-[#f48c06] hover:bg-[#d67b05] cursor-pointer"
                      data-testid="history-create-btn"
                    >
                      Create Content
                    </Button>
                  </Card>
                ) : (
                  <div className="grid grid-cols-3 gap-6">
                    {items.map((item) => (
                      <MyContentCard
                        key={item.id}
                        item={item}
                        onEdit={(row) => openPanel("edit", row.id, row.kind)}
                        onView={(row) => openPanel("view", row.id, row.kind)}
                        onDelete={(row) => void handleDeleteContent(row)}
                      />
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="completed">
                <MyAttemptsList onOpenQuiz={(quizId) => openPanel("view", quizId, "quiz")} />
              </TabsContent>
              <TabsContent value="in-progress">
                <div className="text-gray-500 text-center py-10">Placeholder for In-progress content</div>
              </TabsContent>
            </Tabs>
          </>
        ) : (
          <HistoryContentPanel
            mode={view.mode}
            kind={view.kind}
            contentId={view.id}
            onBack={handleGoBackToListView}
            onEdit={(id, kind) => openPanel("edit", id, kind)}
            unsavedCheckRef={unsavedCheckRef}
            onNavigate={handleInternalNavigate}
            onSignOut={handleInternalSignOut}
          />
        )}
      </div>
    </div>
  );
}
