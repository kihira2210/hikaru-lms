import { useEffect, useRef } from "react";
import {
  LOGIN_PATH,
  buildUrlFromRoute,
  defaultRoute,
  parseUrlToRoute,
  writeUrl,
  type RouteState,
  type Workspace,
} from "../../services/urlRouter";

/** App navigation state that the address bar mirrors. */
export interface NavigationSnapshot {
  workspace: Workspace;
  page: string;
  selectedOrganization: { id: string } | null;
  selectedCourse: { id: string | number; orgId?: string } | null;
  selectedContentId: string | null;
  quickCreateCourseId: string | null;
  materialReturn: { page: string; contentId: string } | null;
}

/**
 * Derives the URL-encodable route from the App navigation state.
 * @param state - Current navigation state.
 * @returns The route whose canonical URL should be shown.
 */
export function routeFromSnapshot(state: NavigationSnapshot): RouteState {
  const { workspace, page, selectedOrganization, selectedCourse, quickCreateCourseId, materialReturn } = state;
  return {
    workspace,
    page,
    orgId: page === "organization-courses" ? selectedOrganization?.id : selectedCourse?.orgId,
    courseId:
      page === "quick-create"
        ? quickCreateCourseId ?? undefined
        : selectedCourse?.id != null ? String(selectedCourse.id) : undefined,
    contentId: state.selectedContentId ?? undefined,
    fromAttempt: materialReturn?.page === "view-attempt" ? materialReturn.contentId : undefined,
  };
}

interface HistorySyncOptions {
  /** False while the stored session is being restored: the URL must not be touched. */
  active: boolean;
  isAuthenticated: boolean;
  workspace: Workspace;
  /** Canonical URL of the current navigation state. */
  url: string;
  /** Applies a route read from the address bar (Back/Forward) to the App state. */
  onPopRoute: (route: RouteState) => void;
}

/**
 * Keeps the address bar and the App navigation state in sync: in-app navigation pushes a
 * history entry, signed-out states rewrite the URL to `/login`, and Back/Forward re-applies
 * the URL to the state without pushing again.
 * @param options - Sync flags, the current URL and the popstate handler.
 */
export function useHistorySync({ active, isAuthenticated, workspace, url, onPopRoute }: HistorySyncOptions): void {
  // Latest values for the popstate listener, which is registered once
  const latest = useRef({ isAuthenticated, workspace, onPopRoute });
  latest.current = { isAuthenticated, workspace, onPopRoute };

  // Mirror state changes into the address bar (no-op when the URL is already current)
  useEffect(() => {
    // 1. Never overwrite a deep link while the session is still being restored
    if (!active) return;
    // 2. Signed out: the sign-in screen always lives at /login
    if (!isAuthenticated) writeUrl(LOGIN_PATH, "replace");
    // 3. Signed in: a changed URL means in-app navigation, so add a history entry
    else writeUrl(url, "push");
  }, [active, isAuthenticated, url]);

  // Re-apply the URL when the user presses Back/Forward
  useEffect(() => {
    const onPopState = () => {
      const { isAuthenticated: signedIn, workspace: current, onPopRoute: apply } = latest.current;
      // 1. A signed-out user stays on /login whatever entry was restored
      if (!signedIn) {
        writeUrl(LOGIN_PATH, "replace");
        return;
      }
      // 2. Unknown or other-workspace URLs fall back to the landing page
      const route = parseUrlToRoute(window.location.pathname, window.location.search, current) ?? defaultRoute(current);
      apply(route);
      // 3. Normalize the restored entry in place (never push from popstate)
      writeUrl(buildUrlFromRoute(route), "replace");
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
}
