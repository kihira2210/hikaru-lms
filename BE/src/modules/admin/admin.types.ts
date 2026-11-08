/**
 * Shared DTOs for the Admin Service (aligned with admin-service-specs.md and the Prisma schema).
 */

/** Account statuses an administrator can assign. */
export const USER_STATUSES = ['ACTIVE', 'LOCKED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

/** System roles an administrator can assign (values stored in User.role). */
export const SYSTEM_ROLES = ['STUDENT', 'TEACHER', 'ORG_ADMIN', 'SYS_ADMIN'] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

/** Lifecycle statuses of a violation report. */
export const REPORT_STATUSES = ['PENDING', 'RESOLVED', 'DISMISSED'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** Pagination window passed to the repository. */
export interface PageWindow {
  skip: number;
  take: number;
}

/** Filter for GET /admin/users. */
export interface UserListFilter extends PageWindow {
  q?: string;
  role?: string;
  status?: string;
}

/** Filter for GET /admin/orgs. */
export interface OrgListFilter extends PageWindow {
  q?: string;
}

/** Filter for GET /admin/content/reports. */
export interface ReportListFilter extends PageWindow {
  status?: string;
}

/** Filter for GET /admin/system/logs. */
export interface LogFilter extends PageWindow {
  from?: Date;
  to?: Date;
  /** `system` = SystemLog only, `ai` = AILog only, `all` = both. */
  source: 'system' | 'ai' | 'all';
  /** AILog only: filter by success flag (failed calls = error severity). */
  isSuccess?: boolean;
}

/** Audit entry written to SystemLog for every administrative mutation. */
export interface AuditEntry {
  actorId: string;
  action: string;
  targetEntity: string;
  oldValue?: string | null;
  newValue?: string | null;
  ipAddress?: string;
}
