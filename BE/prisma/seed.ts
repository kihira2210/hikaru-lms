import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

/**
 * Seeds initial Hikaru LMS database with sample users, organizations, courses, and materials
 * matching the UI screens in the thesis report (Tech Academy, JavaScript Mastery, Lina).
 */
async function main() {
  console.log('Start seeding Hikaru LMS database...');

  const passwordHash = await bcrypt.hash('123456', 10);

  // 1. Create System Admin, Organization Admin (Teacher), and Student (Lina)
  const sysAdmin = await prisma.user.upsert({
    where: { username: 'sysadmin' },
    update: {},
    create: {
      username: 'sysadmin',
      email: 'admin@hikaru.edu.vn',
      passwordHash,
      fullName: 'System Administrator',
      role: 'SYS_ADMIN',
      isSystemAdmin: true,
    },
  });

  const teacher = await prisma.user.upsert({
    where: { username: 'teacher' },
    update: {},
    create: {
      username: 'teacher',
      email: 'teacher@hikaru.edu.vn',
      passwordHash,
      fullName: 'John Doe',
      role: 'ORG_ADMIN',
      quota: {
        create: { dailyRequestLimit: 100, monthlyTokenLimit: 1000000 },
      },
    },
  });

  const student = await prisma.user.upsert({
    where: { username: 'lina' },
    update: {},
    create: {
      username: 'lina',
      email: 'student@example.com',
      passwordHash,
      fullName: 'Lina Nguyen',
      bio: 'Aspiring developer learning web technologies',
      role: 'STUDENT',
      quota: {
        create: { dailyRequestLimit: 50, monthlyTokenLimit: 500000 },
      },
    },
  });

  // 2. Create Organization "Tech Academy" (matching Fig. 27 & Fig. 32 in Thesis)
  const techAcademy = await prisma.organization.upsert({
    where: { slug: 'tech-academy' },
    update: {},
    create: {
      name: 'Tech Academy',
      slug: 'tech-academy',
      description: 'Premier technology education institution',
      ownerId: teacher.id,
      isVerified: true,
      status: 'ACTIVE',
    },
  });

  // 3. Create Course "JavaScript Mastery" (matching Fig. 32, 33, 34, 35)
  const jsCourse = await prisma.course.upsert({
    where: { inviteCode: 'JS2026' },
    update: {},
    create: {
      organizationId: techAcademy.id,
      createdBy: teacher.id,
      title: 'JavaScript Mastery',
      description: 'From fundamentals to advanced concepts: become a JavaScript pro',
      category: 'Programming',
      inviteCode: 'JS2026',
      status: 'PUBLISHED',
    },
  });

  // 4. Create Memberships
  await prisma.member.createMany({
    data: [
      { userId: teacher.id, orgId: techAcademy.id, courseId: jsCourse.id, role: 'TEACHER', status: 'ACTIVE' },
      { userId: student.id, orgId: techAcademy.id, courseId: jsCourse.id, role: 'STUDENT', status: 'ACTIVE' },
    ],
  });

  // 5. Create Sample Study Document & Flashcard Deck (for Related Study Material in Fig. 34)
  const doc = await prisma.document.create({
    data: {
      courseId: jsCourse.id,
      creatorId: teacher.id,
      title: 'Variable Declaration Guide (PDF)',
      description: 'A comprehensive guide to var, let, and const in ES6+',
      fileUrl: '/files/variable-declaration-guide.pdf',
      fileType: 'PDF',
      extractedText:
        'In JavaScript, users can declare a variable using 3 keywords: var, let, and const. The var statement declares a function-scoped or globally-scoped variable. The let statement declares a block-scoped local variable. The const declaration creates a read-only reference to a value; the variable identifier cannot be reassigned.',
      isPublic: true,
    },
  });

  await prisma.flashcardDeck.create({
    data: {
      courseId: jsCourse.id,
      creatorId: teacher.id,
      title: 'Core JavaScript Concepts',
      description: 'Essential flashcards for variable scope and hoisting',
      topicTag: 'JavaScript',
      isPublic: true,
      cards: {
        create: [
          {
            frontContent: 'Hoisting',
            backContent: 'JavaScript mechanism where variables and function declarations are moved to the top of their scope before code execution.',
            orderIndex: 1,
          },
          {
            frontContent: 'const vs let',
            backContent: 'Both are block-scoped, but const cannot be reassigned after initialization.',
            orderIndex: 2,
          },
        ],
      },
    },
  });

  // 6. Create Sample Quiz "JavaScript Mastery Final Quiz" (matching Fig. 34)
  await prisma.quiz.create({
    data: {
      courseId: jsCourse.id,
      creatorId: teacher.id,
      title: 'JavaScript Mastery Final Quiz',
      description: 'Test your knowledge on JavaScript fundamentals',
      subject: 'Computer Science',
      gradeLevel: 'University',
      timeLimitMinutes: 15,
      passingScore: 70,
      isPublic: true,
      questions: {
        create: [
          {
            content: 'Which keyword is used to declare a variable that cannot be reassigned in JavaScript?',
            difficulty: 'EASY',
            explanation: 'The const declaration creates a read-only reference to a value, meaning the identifier cannot be reassigned.',
            evidenceQuote: 'The const declaration creates a read-only reference to a value; the variable identifier cannot be reassigned.',
            orderIndex: 1,
            options: {
              create: [
                { content: 'var', isAnswer: false, orderIndex: 0 },
                { content: 'let', isAnswer: false, orderIndex: 1 },
                { content: 'const', isAnswer: true, orderIndex: 2 },
                { content: 'define', isAnswer: false, orderIndex: 3 },
              ],
            },
          },
        ],
      },
    },
  });

  console.log('Seed completed successfully! Sample accounts (password: 123456): sysadmin, teacher, lina');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });