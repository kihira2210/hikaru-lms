import { useCallback, useEffect, useState } from "react";
import { contentApi } from "../../services/contentApi";
import { toContentKind } from "../../services/contentMappers";
import type { ContentKind, ContentSummaryDto } from "../../types/content";

/** Page size used by the library screens (no pagination UI yet). */
const LIBRARY_PAGE_SIZE = 100;

/** Delay before a keyword change triggers a backend search. */
const SEARCH_DEBOUNCE_MS = 300;

/** Content row model shared by the library and history screens. */
export interface LibraryItem {
  id: string;
  kind: ContentKind;
  title: string;
  description: string | null;
  isPublic: boolean;
  createdAt: string;
  creatorId: string;
  creatorName: string | null;
  /** Course the item is attached to (null for personal content). */
  courseId: string | null;
  courseTitle: string | null;
  /** Backend edit permission of the viewer (see `canEditContent`). */
  canEdit?: boolean;
  /** Question count (quiz) or card count (flashcard); null for other kinds. */
  itemCount: number | null;
}

/**
 * Maps a catalog row from the Content Service to the library row model.
 * @param dto - Row returned by GET /content/list or /content/search.
 * @returns The Frontend library item.
 */
export const mapSummaryToLibraryItem = (dto: ContentSummaryDto): LibraryItem => ({
  id: dto.id,
  kind: toContentKind(dto.type),
  title: dto.title,
  description: dto.description,
  isPublic: dto.isPublic,
  createdAt: dto.createdAt,
  creatorId: dto.creatorId,
  creatorName: dto.creatorName,
  courseId: dto.courseId,
  courseTitle: dto.courseTitle,
  canEdit: dto.canEdit,
  itemCount: dto.questionCount,
});

interface UseContentLibraryOptions {
  /** Keyword; a non-empty value switches to GET /content/search. */
  query?: string;
  /**
   * When provided, only items created by this user are kept (e.g. "My Content").
   * `null` (no signed-in user) yields an empty list.
   */
  ownerId?: string | null;
}

/**
 * Loads the content catalog from the backend with debounced keyword search
 * and exposes a delete action that keeps the local list in sync.
 * @param options - Optional search keyword and owner filter.
 * @returns Items, loading/error state and the `reload` / `deleteItem` actions.
 */
export function useContentLibrary({ query = "", ownerId }: UseContentLibraryOptions = {}) {
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const keyword = query.trim();

  /** Fetches the catalog (or search results when a keyword is present). */
  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      // 1. The list endpoint ignores `q`, so keyword searches use the search endpoint
      const params = { page: 1, limit: LIBRARY_PAGE_SIZE };
      const response = keyword
        ? await contentApi.searchContent({ ...params, q: keyword })
        : await contentApi.listContent(params);

      // 2. Map rows and apply the optional owner filter
      const mapped = response.items.map(mapSummaryToLibraryItem);
      setItems(ownerId === undefined ? mapped : mapped.filter((item) => item.creatorId === ownerId));
    } catch (err) {
      console.error("Failed to load content library", err);
      setError(err instanceof Error && err.message ? err.message : "Failed to load content.");
    } finally {
      setIsLoading(false);
    }
  }, [keyword, ownerId]);

  // Debounce keyword changes; the initial load also goes through here
  useEffect(() => {
    const timer = setTimeout(() => void reload(), keyword ? SEARCH_DEBOUNCE_MS : 0);
    return () => clearTimeout(timer);
  }, [reload, keyword]);

  /**
   * Deletes a content item in the backend and removes it from the local list.
   * @param id - Content ID.
   * @returns True when the deletion succeeded.
   */
  const deleteItem = useCallback(async (id: string): Promise<boolean> => {
    try {
      await contentApi.deleteContent(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      return true;
    } catch (err) {
      console.error("Failed to delete content", err);
      alert(err instanceof Error && err.message ? err.message : "Failed to delete content.");
      return false;
    }
  }, []);

  return { items, isLoading, error, reload, deleteItem };
}
