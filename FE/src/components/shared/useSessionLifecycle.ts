import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ACCOUNT_LOCKED_MESSAGE, SESSION_REVOKED_EVENT, tokenStorage } from "../../services/httpClient";
import { restoreSession, type RestoredSession } from "../../services/sessionRestore";
import { parseUrlToRoute, type RouteState } from "../../services/urlRouter";

interface SessionLifecycleOptions {
  /** Opens the restored workspace, on the reload's deep link when it is valid there. */
  onRestored: (session: RestoredSession, route: RouteState | null) => void;
  /** Drops the signed-in UI state after the backend revoked the session. */
  onRevoked: () => void;
}

/**
 * Restores the stored session once on mount (F5) and signs out when any API call
 * revokes it (locked account, dead refresh token).
 * @param options - Callbacks for a restored and a revoked session.
 * @returns True while the stored session is still being verified.
 */
export function useSessionLifecycle({ onRestored, onRevoked }: SessionLifecycleOptions): boolean {
  // True while stored tokens are verified after a reload, to avoid flashing AuthPage
  const [isRestoringSession, setIsRestoringSession] = useState(() => tokenStorage.hasStoredSession());
  const latest = useRef({ onRestored, onRevoked });
  latest.current = { onRestored, onRevoked };

  // Restore the stored session (refreshes an expired access token if needed)
  useEffect(() => {
    if (!isRestoringSession) return;
    let cancelled = false;
    restoreSession().then((restored) => {
      if (cancelled) return;
      // 1. Read the deep link only now, so it is never lost while verifying
      if (restored) {
        const { pathname, search } = window.location;
        latest.current.onRestored(restored, parseUrlToRoute(pathname, search, restored.workspace));
      }
      // 2. Leaving the restoring state lets the URL sync run (to /login on failure)
      setIsRestoringSession(false);
    });
    return () => { cancelled = true; };
  }, []);

  // Sign out at once when the account is locked or the refresh token is no longer valid
  useEffect(() => {
    const onSessionRevoked = (event: Event) => {
      const message = (event as CustomEvent<{ message?: string }>).detail?.message || ACCOUNT_LOCKED_MESSAGE;
      latest.current.onRevoked();
      // A fixed toast id collapses parallel 403 responses into a single notification
      toast.error(message, { id: SESSION_REVOKED_EVENT });
    };
    window.addEventListener(SESSION_REVOKED_EVENT, onSessionRevoked);
    return () => window.removeEventListener(SESSION_REVOKED_EVENT, onSessionRevoked);
  }, []);

  return isRestoringSession;
}
