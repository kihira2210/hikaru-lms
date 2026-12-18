/**
 * Restores a signed-in session after a full page reload (F5) by verifying the
 * stored tokens against `GET /user/me`.
 */
import { apiRequest, tokenStorage, type HikaruUser } from './httpClient';
import { isPlatformAdmin } from './permissions';
import type { Workspace } from './urlRouter';

export type { Workspace } from './urlRouter';

/** Verified session: the fresh profile and the workspace matching its current role. */
export interface RestoredSession {
  user: HikaruUser;
  workspace: Workspace;
}

/**
 * Maps a profile to its workspace (`admin` only for platform administrators).
 * @param user - Profile with `role` and `isSystemAdmin`.
 * @returns The workspace to open.
 */
export function workspaceOf(user: Pick<HikaruUser, 'role' | 'isSystemAdmin'>): Workspace {
  return user.isSystemAdmin || isPlatformAdmin(user.role) ? 'admin' : 'user';
}

/**
 * Verifies the stored session and refreshes the cached profile.
 * An expired access token is renewed transparently by `apiRequest`; a locked account
 * or a dead refresh token revokes the session there (with its own toast).
 * @returns The restored session, or null when there is nothing valid to restore.
 */
export async function restoreSession(): Promise<RestoredSession | null> {
  // 1. Nothing stored: the user must sign in
  if (!tokenStorage.hasStoredSession()) return null;

  try {
    // 2. Fetch the latest profile so role changes made by an admin apply at once
    const profile = await apiRequest<HikaruUser & { avatarUrl?: string | null }>('/user/me', { method: 'GET' });
    const user: HikaruUser = { ...profile, avatarUrl: profile.avatarUrl ?? undefined };
    tokenStorage.setUser(user);
    return { user, workspace: workspaceOf(user) };
  } catch (error) {
    // 3. Any verification failure leaves no half-valid session behind
    console.warn('[Session] Unable to restore the stored session:', error);
    tokenStorage.clearSession();
    return null;
  }
}
