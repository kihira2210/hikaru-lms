/**
 * One-off, idempotent maintenance script that merges duplicate `Member` rows.
 *
 * For every (userId, orgId, courseId) key it keeps a single row (ACTIVE first, then the
 * highest role, then the oldest enrollment) and hard-deletes the others. Course rows whose
 * `orgId` disagrees with their course's organization are realigned first.
 *
 * Usage (from BE/):
 *   npx tsx prisma/cleanup-duplicate-members.ts --dry-run   # report only
 *   npx tsx prisma/cleanup-duplicate-members.ts             # apply
 * The target database is the one in DATABASE_URL (local MySQL or Aiven).
 */
import { PrismaClient } from '@prisma/client';
import { dedupeMemberships } from '../src/modules/organization/modules/membershipMerge';

/** Outcome of a cleanup run. */
export interface MemberCleanupReport {
  scanned: number;
  orgIdRealigned: number;
  duplicatesRemoved: number;
  dryRun: boolean;
}

/**
 * Realigns mismatched course rows and deletes duplicate memberships.
 * @param db - Prisma client bound to the target database.
 * @param options - `dryRun` reports without writing.
 * @returns Counts of scanned, realigned and removed rows.
 */
export async function cleanupDuplicateMembers(db: PrismaClient, options: { dryRun?: boolean } = {}): Promise<MemberCleanupReport> {
  const dryRun = options.dryRun === true;
  const rows = await db.member.findMany({ include: { course: { select: { organizationId: true } } } });

  // 1. A course-level row must belong to the course's organization
  const misaligned = rows.filter((r) => r.course && r.course.organizationId !== r.orgId);
  if (!dryRun) {
    for (const row of misaligned) {
      await db.member.update({ where: { id: row.id }, data: { orgId: row.course!.organizationId } });
    }
  }
  const normalized = rows.map((r) => (r.course ? { ...r, orgId: r.course.organizationId } : r));

  // 2. Keep one row per (userId, orgId, courseId)
  const { removeIds } = dedupeMemberships(normalized);
  if (!dryRun && removeIds.length > 0) {
    await db.member.deleteMany({ where: { id: { in: removeIds } } });
  }

  return { scanned: rows.length, orgIdRealigned: misaligned.length, duplicatesRemoved: removeIds.length, dryRun };
}

/** CLI entry point. */
async function main(): Promise<void> {
  const db = new PrismaClient();
  try {
    const report = await cleanupDuplicateMembers(db, { dryRun: process.argv.includes('--dry-run') });
    console.log('[Member Cleanup]', JSON.stringify(report));
  } finally {
    await db.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error('[Member Cleanup] Failed:', error);
    process.exit(1);
  });
}
