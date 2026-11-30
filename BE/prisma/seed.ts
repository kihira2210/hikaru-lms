import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  DEMO_COURSE,
  DEMO_DECK,
  DEMO_DOCUMENT,
  DEMO_ORGANIZATION,
  DEMO_PASSWORD,
  DEMO_PUBLIC_DOCUMENT,
  DEMO_QUIZ,
  DEMO_USERS,
} from './seed.data';
import { cleanupDuplicateMembers } from './cleanup-duplicate-members';
import { planMembershipMerge } from '../src/modules/organization/modules/membershipMerge';

const prisma = new PrismaClient();

type DemoUser = (typeof DEMO_USERS)[keyof typeof DEMO_USERS];

/**
 * Returns a username that is not taken by another account (appends a numeric suffix if needed).
 * @param base - Preferred username.
 */
async function resolveFreeUsername(base: string): Promise<string> {
  for (let i = 0; ; i++) {
    const candidate = i === 0 ? base : `${base}${i}`;
    const taken = await prisma.user.findUnique({ where: { username: candidate }, select: { id: true } });
    if (!taken) return candidate;
  }
}

/**
 * Creates or refreshes a demo account keyed by email (password, role and quota are reset on every run).
 * @param user - Demo account definition.
 * @param passwordHash - Pre-computed bcrypt hash of the demo password.
 */
async function upsertUser(user: DemoUser, passwordHash: string) {
  const profile = { fullName: user.fullName, role: user.role, isSystemAdmin: user.isSystemAdmin, status: 'ACTIVE', passwordHash };
  const existing = await prisma.user.findUnique({ where: { email: user.email } });
  const saved = existing
    ? await prisma.user.update({ where: { id: existing.id }, data: profile })
    : await prisma.user.create({ data: { ...profile, email: user.email, username: await resolveFreeUsername(user.username) } });

  await prisma.userQuota.upsert({
    where: { userId: saved.id },
    update: { ...user.quota, isBlocked: false },
    create: { userId: saved.id, ...user.quota },
  });
  return saved;
}

/**
 * Ensures exactly one membership row exists for (user, org, course) and removes legacy duplicates.
 * @param data - Membership key and role.
 */
async function ensureSingleMembership(data: { userId: string; orgId: string; courseId: string | null; role: string }) {
  const rows = await prisma.member.findMany({
    where: { userId: data.userId, orgId: data.orgId, courseId: data.courseId },
  });
  const { keep, removeIds } = planMembershipMerge(rows);
  if (removeIds.length > 0) await prisma.member.deleteMany({ where: { id: { in: removeIds } } });
  if (keep) {
    return prisma.member.update({ where: { id: keep.id }, data: { role: data.role, status: 'ACTIVE' } });
  }
  return prisma.member.create({ data: { ...data, status: 'ACTIVE' } });
}

/**
 * Creates or refreshes the RAG study document of the demo course (keyed by course + title).
 * @param courseId - Demo course ID.
 * @param creatorId - Lecturer ID.
 */
async function upsertDocument(courseId: string, creatorId: string) {
  const data = { ...DEMO_DOCUMENT, creatorId, orderIndex: 0, fileSizeBytes: BigInt(DEMO_DOCUMENT.extractedText.length) };
  const existing = await prisma.document.findFirst({ where: { courseId, title: DEMO_DOCUMENT.title } });
  return existing
    ? prisma.document.update({ where: { id: existing.id }, data })
    : prisma.document.create({ data: { ...data, courseId } });
}

/**
 * Creates or refreshes the testing flashcard deck (cards are replaced to keep content in sync).
 * @param courseId - Demo course ID.
 * @param creatorId - Lecturer ID.
 */
async function upsertDeck(courseId: string, creatorId: string) {
  const { cards, ...meta } = DEMO_DECK;
  const cardRows = cards.map((c, i) => ({ frontContent: c.front, backContent: c.back, orderIndex: i + 1 }));
  const existing = await prisma.flashcardDeck.findFirst({ where: { courseId, title: DEMO_DECK.title } });
  if (!existing) {
    return prisma.flashcardDeck.create({
      data: { ...meta, courseId, creatorId, orderIndex: 1, cards: { create: cardRows } },
    });
  }
  await prisma.flashcard.deleteMany({ where: { deckId: existing.id } });
  return prisma.flashcardDeck.update({
    where: { id: existing.id },
    data: { ...meta, creatorId, cards: { create: cardRows } },
  });
}

/**
 * Creates or refreshes the public reference document (personal content of the lecturer, no course).
 * @param creatorId - Lecturer ID.
 */
async function upsertPublicDocument(creatorId: string) {
  const data = { ...DEMO_PUBLIC_DOCUMENT, creatorId, courseId: null, fileSizeBytes: BigInt(DEMO_PUBLIC_DOCUMENT.extractedText.length) };
  const existing = await prisma.document.findFirst({ where: { creatorId, courseId: null, title: DEMO_PUBLIC_DOCUMENT.title } });
  return existing ? prisma.document.update({ where: { id: existing.id }, data }) : prisma.document.create({ data });
}

/**
 * Clears legacy relative `fileUrl` values (e.g. "/files/x.pdf") that would open the SPA instead of a resource.
 * @returns Number of documents fixed.
 */
async function clearRelativeFileUrls() {
  const { count } = await prisma.document.updateMany({
    where: { AND: [{ fileUrl: { not: '' } }, { NOT: { fileUrl: { startsWith: 'http' } } }] },
    data: { fileUrl: '', fileType: 'TEXT' },
  });
  return count;
}

/**
 * Creates the demo quiz once. An existing quiz is left untouched so recorded attempts stay valid.
 * @param courseId - Demo course ID.
 * @param creatorId - Lecturer ID.
 */
async function ensureQuiz(courseId: string, creatorId: string) {
  const existing = await prisma.quiz.findFirst({ where: { courseId, title: DEMO_QUIZ.title } });
  // Only the visibility is refreshed on an existing quiz (questions stay untouched for attempt history)
  if (existing) return prisma.quiz.update({ where: { id: existing.id }, data: { isPublic: DEMO_QUIZ.isPublic } });
  return prisma.quiz.create({
    data: {
      courseId,
      creatorId,
      title: DEMO_QUIZ.title,
      description: DEMO_QUIZ.description,
      subject: DEMO_QUIZ.subject,
      gradeLevel: 'University',
      timeLimitMinutes: 10,
      passingScore: 70,
      isPublic: DEMO_QUIZ.isPublic,
      isPublished: true,
      questions: {
        create: DEMO_QUIZ.questions.map((q, qi) => ({
          content: q.content,
          difficulty: q.difficulty,
          explanation: q.explanation,
          evidenceQuote: q.evidenceQuote,
          orderIndex: qi + 1,
          options: { create: q.options.map((o, oi) => ({ ...o, orderIndex: oi })) },
        })),
      },
    },
  });
}

/**
 * Idempotent demo seed for the thesis defense: safe to re-run without creating duplicates.
 */
async function main() {
  console.log('[Seed] Seeding Hikaru LMS demo data...');
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const admin = await upsertUser(DEMO_USERS.admin, passwordHash);
  const lecturer = await upsertUser(DEMO_USERS.lecturer, passwordHash);
  const student = await upsertUser(DEMO_USERS.student, passwordHash);

  const { slug, ...orgProfile } = DEMO_ORGANIZATION;
  const org = await prisma.organization.upsert({
    where: { slug },
    update: { ...orgProfile, ownerId: lecturer.id, status: 'ACTIVE', isVerified: true },
    create: { ...orgProfile, slug, ownerId: lecturer.id, status: 'ACTIVE', isVerified: true },
  });

  const { inviteCode, ...courseProfile } = DEMO_COURSE;
  const course = await prisma.course.upsert({
    where: { inviteCode },
    update: { ...courseProfile, organizationId: org.id, createdBy: lecturer.id, status: 'PUBLISHED' },
    create: { ...courseProfile, inviteCode, organizationId: org.id, createdBy: lecturer.id, status: 'PUBLISHED' },
  });

  // Org-level owner row (mirrors OrganizationRepository.createOrganizationWithOwner) + course enrollment
  await ensureSingleMembership({ userId: lecturer.id, orgId: org.id, courseId: null, role: 'ORG_ADMIN' });
  await ensureSingleMembership({ userId: student.id, orgId: org.id, courseId: course.id, role: 'STUDENT' });

  // Merge any legacy duplicate memberships left by earlier runs or old join/add logic
  const cleanup = await cleanupDuplicateMembers(prisma);
  console.log(`[Seed] Member cleanup: ${cleanup.duplicatesRemoved} duplicate(s) removed, ${cleanup.orgIdRealigned} realigned.`);

  const document = await upsertDocument(course.id, lecturer.id);
  const deck = await upsertDeck(course.id, lecturer.id);
  const quiz = await ensureQuiz(course.id, lecturer.id);
  const publicDoc = await upsertPublicDocument(lecturer.id);
  const fixedUrls = await clearRelativeFileUrls();
  console.log(`[Seed] Public document=${publicDoc.id}; relative fileUrl values cleared: ${fixedUrls}`);

  console.log('[Seed] Done.');
  console.table([
    { account: admin.email, role: 'SYS_ADMIN' },
    { account: lecturer.email, role: 'Owner of org & course' },
    { account: student.email, role: 'STUDENT in course' },
  ]);
  console.log(`[Seed] Password: ${DEMO_PASSWORD} | Course "${course.title}" (invite code ${inviteCode})`);
  console.log(`[Seed] Materials: document=${document.id}, deck=${deck.id}, quiz=${quiz.id}`);
}

main()
  .catch((e) => {
    console.error('[Seed] Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
