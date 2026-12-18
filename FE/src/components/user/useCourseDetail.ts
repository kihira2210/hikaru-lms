import { useCallback, useEffect, useRef, useState } from "react";
import { contentApi } from "../../services/contentApi";
import { orgApi, type CourseDto } from "../../services/orgApi";
import { mapSummaryToLibraryItem, type LibraryItem } from "../shared/useContentLibrary";
import { errorMessage } from "../shared/ModalShell";
import { isAccessDenied } from "../../services/httpClient";

/** Maximum number of course materials loaded at once (no pagination UI yet). */
const COURSE_PAGE_SIZE = 100;

/**
 * Resolves the organization of a course when the caller did not pass it
 * (e.g. older navigation entries), using the user's own course list.
 * @param courseId - Course ID.
 * @returns The organization ID, or null when the course is not among the user's courses.
 */
async function resolveOrgId(courseId: string): Promise<string | null> {
  const mine = await orgApi.getMyOrganizations();
  return mine.courses.find((c) => c.id === courseId)?.organizationId ?? null;
}

/**
 * Loads everything CourseDetail renders: fresh course metadata with the caller's `myRole`
 * (GET /org/:id/course/:cid), the course materials and the learner's attempted quizzes.
 * @param courseId - Course ID (null when no course is selected).
 * @param orgIdHint - Organization ID passed by the opening screen, if known.
 * @param onAccessDenied - Called instead of showing an error when the course is missing or forbidden.
 * @returns Course metadata, materials, attempted quiz IDs, status flags and helpers.
 */
export function useCourseDetail(courseId: string | null, orgIdHint?: string, onAccessDenied?: () => void) {
  const accessDeniedRef = useRef(onAccessDenied);
  accessDeniedRef.current = onAccessDenied;
  const [meta, setMeta] = useState<CourseDto | null>(null);
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [attemptedQuizIds, setAttemptedQuizIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    // 1. Without a course there is nothing to fetch
    if (!courseId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      // 2. Fetch materials, attempts and the organization reference together
      const [catalog, attempts, orgId] = await Promise.all([
        contentApi.listContent({ courseId, limit: COURSE_PAGE_SIZE }),
        contentApi.getMyAttempts({ page: 1, limit: COURSE_PAGE_SIZE }),
        orgIdHint ? Promise.resolve(orgIdHint) : resolveOrgId(courseId),
      ]);
      setItems(catalog.items.map(mapSummaryToLibraryItem));
      setAttemptedQuizIds(new Set(attempts.items.map((a) => a.quizId)));
      // 3. Fresh metadata keeps myRole/inviteCode accurate (unknown org = read-only view)
      setMeta(orgId ? await orgApi.getCourseDetail(orgId, courseId) : null);
    } catch (err) {
      console.error("Failed to load course", err);
      // 4. A missing or forbidden course (e.g. a stale deep link) is handed to the screen
      if (isAccessDenied(err) && accessDeniedRef.current) {
        accessDeniedRef.current();
        return;
      }
      setError(errorMessage(err, "Failed to load course content."));
    } finally {
      setIsLoading(false);
    }
  }, [courseId, orgIdHint]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Removes a deleted material from the list without reloading. */
  const removeItem = (id: string) => setItems((prev) => prev.filter((i) => i.id !== id));

  return { meta, items, attemptedQuizIds, isLoading, error, reload: load, removeItem };
}
