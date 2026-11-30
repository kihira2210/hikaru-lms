import { ACTIVE_STATUS } from '../organization.types';

/** Minimal membership row shape needed to pick the surviving duplicate. */
export interface MembershipRow {
  id: string;
  userId: string;
  orgId: string;
  courseId: string | null;
  role: string;
  status: string;
  enrollAt: Date;
}

/** Priority of `Member.role` values when merging duplicates (higher wins). */
const ROLE_RANK: Record<string, number> = { ORG_ADMIN: 3, TEACHER: 2, STUDENT: 1 };

/**
 * Ranks a membership role (unknown roles rank lowest).
 * @param role - Raw `Member.role` value.
 */
export function roleRank(role: string): number {
  return ROLE_RANK[role] ?? 0;
}

/**
 * Builds the natural key of a membership: one row per (user, organization, course).
 * @param row - Membership identity fields.
 */
export function membershipKey(row: Pick<MembershipRow, 'userId' | 'orgId' | 'courseId'>): string {
  return `${row.userId}|${row.orgId}|${row.courseId ?? ''}`;
}

/**
 * Picks the row to keep among duplicates of one membership key:
 * ACTIVE rows first, then the highest role, then the earliest enrollment.
 * @param rows - Rows sharing the same (userId, orgId, courseId).
 * @returns The surviving row (null when empty) and the IDs of rows to delete.
 */
export function planMembershipMerge<T extends MembershipRow>(rows: T[]): { keep: T | null; removeIds: string[] } {
  if (rows.length === 0) return { keep: null, removeIds: [] };
  const sorted = [...rows].sort((a, b) => {
    const activeDiff = Number(b.status === ACTIVE_STATUS) - Number(a.status === ACTIVE_STATUS);
    if (activeDiff !== 0) return activeDiff;
    const roleDiff = roleRank(b.role) - roleRank(a.role);
    if (roleDiff !== 0) return roleDiff;
    return a.enrollAt.getTime() - b.enrollAt.getTime();
  });
  return { keep: sorted[0], removeIds: sorted.slice(1).map((row) => row.id) };
}

/**
 * Collapses rows to one per membership key using `planMembershipMerge`.
 * @param rows - Any membership rows.
 * @returns The surviving rows (input order of first occurrence) and all IDs to delete.
 */
export function dedupeMemberships<T extends MembershipRow>(rows: T[]): { kept: T[]; removeIds: string[] } {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = membershipKey(row);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const kept: T[] = [];
  const removeIds: string[] = [];
  for (const group of groups.values()) {
    const plan = planMembershipMerge(group);
    if (plan.keep) kept.push(plan.keep);
    removeIds.push(...plan.removeIds);
  }
  return { kept, removeIds };
}
