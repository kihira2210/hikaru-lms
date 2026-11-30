/**
 * Identity Service user-profile client (/api/v1/user/me).
 */
import { apiRequest } from './httpClient';

/** Current user profile returned by GET/PATCH /user/me (password hash stripped). */
export interface UserProfileDto {
  id: string;
  username: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  role: string;
  isSystemAdmin: boolean;
  status: string;
  language: string;
  createdAt: string;
  updatedAt: string;
}

/** Body of PATCH /user/me accepted by the MVP settings screen. */
export interface UpdateMePayload {
  fullName: string;
}

/**
 * Human-readable role label for a profile.
 * @param user - Profile (only `role` and `isSystemAdmin` are read).
 * @returns "System Admin", "Organization Admin", "Instructor" or "Student".
 */
export const formatUserRole = (user: Pick<UserProfileDto, 'role' | 'isSystemAdmin'>): string => {
  if (user.isSystemAdmin || user.role === 'SYS_ADMIN') return 'System Admin';
  if (user.role === 'ORG_ADMIN') return 'Organization Admin';
  if (user.role === 'TEACHER') return 'Instructor';
  return 'Student';
};

/**
 * Platform-level account label for the two-workspace model (`Admin` / `User`).
 * Contextual course roles (Owner, Co-Instructor, Student) are shown per course instead.
 * @param user - Profile (only `role` and `isSystemAdmin` are read).
 * @returns "Admin" for platform administrators, otherwise "User".
 */
export const formatAccountRole = (user: Pick<UserProfileDto, 'role' | 'isSystemAdmin'>): string =>
  user.isSystemAdmin || user.role === 'SYS_ADMIN' ? 'Admin' : 'User';

export const userApi = {
  /** Fetches the signed-in user's profile. */
  getMe: () => apiRequest<UserProfileDto>('/user/me'),

  /**
   * Updates the signed-in user's profile.
   * @param payload - Fields to change.
   * @returns The updated profile.
   */
  updateMe: (payload: UpdateMePayload) =>
    apiRequest<UserProfileDto>('/user/me', { method: 'PATCH', body: JSON.stringify(payload) }),
};
