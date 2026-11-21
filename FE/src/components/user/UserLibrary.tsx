import { useRef, useState } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import { AlertCircle, Filter, Search } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Alert, AlertDescription } from "../ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import type { ContentKind } from "../../types/content";
import { CONTENT_TYPE_META } from "../shared/contentTypeMeta";
import { useContentLibrary, type LibraryItem } from "../shared/useContentLibrary";
import LibraryContentCard from "../shared/LibraryContentCard";
import HistoryContentPanel from "./HistoryContentPanel";
import { getCurrentUserId, getCurrentUserRole, isPlatformAdmin } from "../../services/permissions";

interface UserLibraryProps {
  onNavigate: (page: string, data?: any) => void;
  onSignOut: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
}

/** Tabs rendered below "All Content", each filtering by one content kind. */
const KIND_TABS: ContentKind[] = ["quiz", "document", "video", "flashcard"];

/**
 * Content library of the User workspace, backed by the Content Service catalog
 * (GET /content/list, GET /content/search, DELETE /content/:id). Edit/delete actions are
 * offered on the user's own content only; editors are rendered inline.
 */
export default function UserLibrary({ currentUser, onNavigate, onSignOut }: UserLibraryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const { items, isLoading, error, reload, deleteItem } = useContentLibrary({ query: searchQuery });
  const [editing, setEditing] = useState<{ id: string; kind: ContentKind } | null>(null);
  // Filled by the active editor with its unsaved-changes check
  const unsavedCheckRef = useRef<(() => boolean) | null>(null);
  const currentUserId = getCurrentUserId();
  /** Only creators (and platform admins) may edit/delete an item from the library. */
  const canModify = (item: LibraryItem) => item.creatorId === currentUserId || isPlatformAdmin(getCurrentUserRole());

  /** Leaves the inline editor, asking first when it reports unsaved changes. */
  const guardedNavigate = (page: string, data?: any) => {
    if (editing && unsavedCheckRef.current?.()) {
      if (!window.confirm("You have unsaved changes. Are you sure you want to leave? Your changes will be lost.")) return;
    }
    unsavedCheckRef.current = null;
    onNavigate(page, data);
  };

  /** Closes the inline editor and reloads the list so edits/deletions are reflected. */
  const closeEditor = () => {
    unsavedCheckRef.current = null;
    setEditing(null);
    void reload();
  };

  /** Opens the inline editor for a content item. */
  const handleEdit = (id: string, kind: ContentKind) => {
    unsavedCheckRef.current = null;
    setEditing({ id, kind });
  };

  /** Opens the viewer matching the content kind. */
  const handleOpen = (item: LibraryItem) => onNavigate(CONTENT_TYPE_META[item.kind].viewRoute, item.id);

  /** Confirms and deletes a content item through the backend. */
  const handleDeleteContent = async (item: LibraryItem) => {
    if (!window.confirm(`Are you sure you want to delete "${item.title}"? This cannot be undone.`)) return;
    await deleteItem(item.id);
  };

  /** Renders the card grid (or a status message) for the given rows. */
  const renderGrid = (rows: LibraryItem[]) => {
    if (isLoading) return <div className="py-10 text-center text-gray-500" data-testid="library-loading">Loading content...</div>;
    if (rows.length === 0) {
      return (
        <div className="py-10 text-center text-gray-500" data-testid="library-empty">
          {searchQuery.trim() ? "No content matches your search." : "No content yet."}
        </div>
      );
    }
    return (
      <div className="grid grid-cols-3 gap-6">
        {rows.map((item) => (
          <LibraryContentCard
            key={item.id}
            item={item}
            onOpen={handleOpen}
            onEdit={canModify(item) ? (row) => handleEdit(row.id, row.kind) : undefined}
            onDelete={canModify(item) ? (row) => void handleDeleteContent(row) : undefined}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-white">
      <NavigationHeader
        onNavigate={guardedNavigate}
        onSignOut={onSignOut}
        currentPage="library"
        isAdmin={false}
        currentUser={currentUser ?? { name: "User" }}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] py-16">
        {editing ? (
          <HistoryContentPanel
            mode="edit"
            kind={editing.kind}
            contentId={editing.id}
            onBack={closeEditor}
            onEdit={handleEdit}
            unsavedCheckRef={unsavedCheckRef}
            onNavigate={guardedNavigate}
            onSignOut={onSignOut}
          />
        ) : (
        <>
        {/* Header */}
        <div className="flex items-center justify-between mb-12">
          <div>
            <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">Content Library</h1>
            <p className="font-['Poppins',sans-serif] text-[20px] text-[#696984]">
              Browse shared study materials and manage your own
            </p>
          </div>
          <Button
            className="h-[60px] px-8 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
            onClick={() => onNavigate("quick-create")}
            data-testid="library-create-btn"
          >
            Create Content
          </Button>
        </div>

        {/* Search and Filter */}
        <div className="flex gap-4 mb-8">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 size-5 text-[#696984]" />
            <Input
              placeholder="Search content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-[60px] pl-12 rounded-[80px]"
              data-testid="library-search-input"
            />
          </div>
          <Button variant="outline" className="h-[60px] px-8 rounded-[80px]">
            <Filter className="size-5 mr-2" />
            Filter
          </Button>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-8" data-testid="library-error">
            <AlertCircle />
            <AlertDescription className="flex items-center justify-between gap-4">
              <span>{error}</span>
              <Button variant="outline" size="sm" onClick={() => void reload()} data-testid="library-retry-btn">
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Content Tabs */}
        <Tabs defaultValue="all" className="w-full">
          <TabsList className="mb-8">
            <TabsTrigger value="all">All Content</TabsTrigger>
            <TabsTrigger value="quiz">Quizzes</TabsTrigger>
            <TabsTrigger value="document">Documents</TabsTrigger>
            <TabsTrigger value="video">Videos</TabsTrigger>
            <TabsTrigger value="flashcard">Flashcards</TabsTrigger>
          </TabsList>

          <TabsContent value="all">{renderGrid(items)}</TabsContent>
          {KIND_TABS.map((kind) => (
            <TabsContent key={kind} value={kind}>
              {renderGrid(items.filter((item) => item.kind === kind))}
            </TabsContent>
          ))}
        </Tabs>
        </>
        )}
      </div>
    </div>
  );
}
