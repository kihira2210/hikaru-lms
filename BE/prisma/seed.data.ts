/**
 * Static demo dataset for the Hikaru LMS thesis defense video.
 * Consumed by `prisma/seed.ts`; every record is keyed by a stable natural key
 * (email, slug, invite code, or course + title) so the seed stays idempotent.
 */

/** Shared demo password for every seeded account. */
export const DEMO_PASSWORD = 'Password123!';

/** Demo accounts. `role` is the platform role; course roles are contextual (owner / member). */
export const DEMO_USERS = {
  admin: {
    email: 'admin@hikaru.edu.vn',
    username: 'admin',
    fullName: 'System Administrator',
    role: 'SYS_ADMIN',
    isSystemAdmin: true,
    quota: { dailyRequestLimit: 200, monthlyTokenLimit: 2_000_000 },
  },
  lecturer: {
    email: 'lecturer@hikaru.edu.vn',
    username: 'lecturer',
    fullName: 'TS. Nguyễn Văn Giảng',
    role: 'STUDENT', // Regular "User" platform role; ownership is derived from Organization/Course
    isSystemAdmin: false,
    quota: { dailyRequestLimit: 100, monthlyTokenLimit: 1_000_000 },
  },
  student: {
    email: 'student@hikaru.edu.vn',
    username: 'student',
    fullName: 'Trần Thị Học',
    role: 'STUDENT',
    isSystemAdmin: false,
    quota: { dailyRequestLimit: 50, monthlyTokenLimit: 500_000 },
  },
} as const;

export const DEMO_ORGANIZATION = {
  slug: 'hcmut-cse',
  name: 'Đại học Bách Khoa - Khoa KH&KT Máy tính',
  description: 'Khoa Khoa học và Kỹ thuật Máy tính, Trường Đại học Bách Khoa - ĐHQG TP.HCM.',
  website: 'https://cse.hcmut.edu.vn',
};

export const DEMO_COURSE = {
  inviteCode: 'HIKARU26',
  title: 'Công nghệ Phần mềm & Kiểm thử AI',
  description:
    'Quy trình phát triển phần mềm hiện đại, kiểm thử tự động và các kỹ thuật đảm bảo độ tin cậy cho hệ thống tích hợp AI (RAG, guardrails, LLM-as-a-Judge).',
  category: 'Software Engineering',
};

/** Source text grounding both the document and the demo quiz evidence quotes. */
const RAG_TEXT = [
  'Semantic chunking splits a document at topic boundaries instead of fixed character counts, so each chunk carries one coherent idea.',
  'Adjacent sentences are embedded and compared; a new chunk starts when the cosine similarity between neighbours drops below a threshold.',
  'Retrieval-Augmented Generation (RAG) retrieves the most relevant chunks and injects them into the prompt as context for the language model.',
  'Grounding requires every generated answer to cite a verbatim source quote from the retrieved context; answers without a supporting quote are rejected as hallucinations.',
  'Chunk overlap preserves context that spans a boundary, but too much overlap wastes tokens and duplicates retrieval results.',
].join(' ');

export const DEMO_DOCUMENT = {
  title: 'Semantic Chunking & RAG Grounding',
  description: 'Tài liệu nền tảng về chia đoạn theo ngữ nghĩa, truy hồi tăng cường (RAG) và kỹ thuật grounding chống ảo giác.',
  // External reference only: the lecture text itself is stored in `extractedText`
  fileUrl: 'https://en.wikipedia.org/wiki/Retrieval-augmented_generation',
  fileType: 'PDF',
  extractedText: RAG_TEXT,
  /** Course-internal material ("Course Only"). */
  isPublic: false,
};

/** Shared reference document outside any course, visible to everyone in the Library ("Public"). */
export const DEMO_PUBLIC_DOCUMENT = {
  title: 'MDN Web Docs: JavaScript Data Types',
  description: 'Tài liệu tham khảo công khai về kiểu dữ liệu và cấu trúc dữ liệu trong JavaScript.',
  fileUrl: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Data_structures',
  fileType: 'PDF',
  extractedText:
    'JavaScript has seven primitive types (string, number, bigint, boolean, undefined, symbol, null) and objects. ' +
    'Variables are dynamically typed: the same variable can hold values of different types over time.',
  isPublic: true,
};

export const DEMO_DECK = {
  /** Course-internal material ("Course Only"). */
  isPublic: false,
  title: 'Software Testing & AI Guardrails',
  description: 'Bộ thẻ ghi nhớ về kiểm thử phần mềm và các lớp bảo vệ (guardrails) cho đầu ra của LLM.',
  topicTag: 'Software Testing',
  cards: [
    { front: 'Unit Test', back: 'Tests a single function or class in isolation, replacing external dependencies with mocks or stubs.' },
    { front: 'Integration Test', back: 'Verifies that several modules (e.g. Controller -> Service -> Repository -> DB) work correctly together.' },
    { front: 'E2E Test (Playwright)', back: 'Drives the real UI in a browser to validate a complete user journey from login to result.' },
    { front: 'Structured Output Guardrail', back: 'Forces the LLM to return JSON matching a schema, then validates it before the data reaches the client.' },
    { front: 'Timeout Guardrail', back: 'Aborts an LLM call after a fixed deadline to avoid 504 gateway errors and return a graceful fallback.' },
    { front: 'LLM-as-a-Judge', back: 'Uses a second model with a rubric to score generated content, flagging low-quality items for human review.' },
  ],
};

type DemoQuestion = {
  content: string;
  difficulty: 'EASY' | 'NORMAL' | 'HARD';
  explanation: string;
  evidenceQuote: string;
  options: { content: string; isAnswer: boolean }[];
};

export const DEMO_QUIZ: {
  title: string;
  description: string;
  subject: string;
  isPublic: boolean;
  questions: DemoQuestion[];
} = {
  /** Course-internal material ("Course Only"). */
  isPublic: false,
  title: 'Kiểm tra nhanh: RAG Grounding & Kiểm thử AI',
  description: 'Bài kiểm tra 4 câu theo thang Bloom để minh họa luồng phân tích kết quả và gợi ý tài liệu ôn tập bằng AI.',
  subject: 'Software Engineering',
  questions: [
    {
      content: 'What triggers the start of a new chunk in semantic chunking?',
      difficulty: 'EASY',
      explanation: 'Semantic chunking cuts where the meaning shifts, measured by embedding similarity between neighbouring sentences.',
      evidenceQuote: 'a new chunk starts when the cosine similarity between neighbours drops below a threshold.',
      options: [
        { content: 'A fixed number of characters is reached', isAnswer: false },
        { content: 'Cosine similarity between neighbouring sentences drops below a threshold', isAnswer: true },
        { content: 'A new page begins in the PDF', isAnswer: false },
        { content: 'The token limit of the model is exceeded', isAnswer: false },
      ],
    },
    {
      content: 'In a grounded RAG pipeline, how should a generated answer without a supporting source quote be handled?',
      difficulty: 'NORMAL',
      explanation: 'Grounding requires a verbatim quote from the retrieved context; unsupported answers are treated as hallucinations.',
      evidenceQuote: 'answers without a supporting quote are rejected as hallucinations.',
      options: [
        { content: 'Accept it if the model is confident', isAnswer: false },
        { content: 'Reject it as a hallucination', isAnswer: true },
        { content: 'Retrieve more chunks and append them to the answer', isAnswer: false },
        { content: 'Show it to the student with a warning icon', isAnswer: false },
      ],
    },
    {
      content: 'Which guardrail directly prevents 504 gateway errors when the LLM provider responds slowly?',
      difficulty: 'NORMAL',
      explanation: 'A timeout guardrail aborts the call after a deadline and returns a graceful fallback instead of hanging the request.',
      evidenceQuote: 'Aborts an LLM call after a fixed deadline to avoid 504 gateway errors and return a graceful fallback.',
      options: [
        { content: 'Structured Output Guardrail', isAnswer: false },
        { content: 'LLM-as-a-Judge', isAnswer: false },
        { content: 'Timeout Guardrail', isAnswer: true },
        { content: 'Unit Test with mocks', isAnswer: false },
      ],
    },
    {
      content: 'A team wants to verify Controller -> Service -> Repository -> DB together for the quiz submission flow. Which test type fits best?',
      difficulty: 'HARD',
      explanation: 'Integration tests validate that multiple layers cooperate correctly, unlike isolated unit tests.',
      evidenceQuote: 'Verifies that several modules (e.g. Controller -> Service -> Repository -> DB) work correctly together.',
      options: [
        { content: 'Unit Test', isAnswer: false },
        { content: 'Integration Test', isAnswer: true },
        { content: 'Snapshot Test', isAnswer: false },
        { content: 'Load Test', isAnswer: false },
      ],
    },
  ],
};
