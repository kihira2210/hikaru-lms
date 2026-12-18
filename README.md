# Hikaru — AI-Powered Online Learning Platform with Personalized Quizzes

> *Nền tảng học trực tuyến với hệ thống trắc nghiệm* — Graduation Thesis, Semester HK261
> Faculty of Computer Science and Engineering, Ho Chi Minh City University of Technology (HCMUT), VNU-HCM
>
> **Student:** Mai Quốc Bình (2252080) · **Supervisor:** Dr. Trương Tuấn Anh

Hikaru is a multi-organization learning management system built around a **Closed-Loop Adaptive AI Quiz**.
The loop runs in two directions:

1. **Controlled quiz generation:** instructors turn lecture text into multiple-choice questions at three
   Bloom levels. Every question must quote its source verbatim, and it is checked before a human reviews it.
2. **Adaptive learning advisor:** after a learner submits an attempt, the system diagnoses knowledge gaps
   from the wrong answers, recommends real course materials for review and generates targeted practice
   questions.

---

## Live Deployment & Demo Accounts

| Service | URL |
|---|---|
| Web App (Vercel) | https://hikaru-lms.vercel.app |
| Backend Health Check (Render, Oregon; kept warm by UptimeRobot every 5 minutes) | https://hikaru-lms-us.onrender.com/health |

All demo accounts share the password **`Password123!`**.

| Email | Platform role | Seeded context |
|---|---|---|
| `lecturer@hikaru.edu.vn` | User | Owner of the sample organization and course |
| `student@hikaru.edu.vn` | User | Student enrolled in the sample course |
| `admin@hikaru.edu.vn` | Admin | System administrator |

> These accounts and their content are **demonstration data** created by `npm run seed`. Do not store
> personal information in them; the demo database may be reset at any time.

---

## Key Features

### Controlled Bloom-level quiz generation
- Three difficulty levels mapped to Bloom's Taxonomy: `EASY` (Recall), `NORMAL` (Application) and `HARD` (Synthesis).
- **Sentence-boundary chunking with overlap** (up to 1,800 words per chunk, 1 overlapping sentence) and
  **parallel micro-batching** (up to 5 questions per batch).
- **Timeout guardrails:** `AbortController` enforces 20 s per Gemini call within a 30 s request budget, so no request ends in a gateway `504`.
- **4-step JSON sanitization and recovery** on top of forced `application/json` output.
- **Evidence grounding:** each `evidence_quote` must appear verbatim in the source text and contain at least 3 meaningful words.
- **Jaccard deduplication:** questions with similarity `>= 0.75` are dropped.
- **3-tier fallback:** primary LLM call, then a fast retry on compressed context, then deterministic placeholder questions (no LLM call).
- **Human-in-the-loop Draft View:** nothing is published until the author has reviewed and edited it.
- **Asynchronous LLM-as-a-Judge** (`temperature = 0`) scores each generation without adding latency for the user.

### Server-side grading and immutable snapshots
- **2-step server-side grading:** `isAnswer` is stripped from the quiz payload sent for taking, and answers are graded only on the server.
- **Immutable quiz snapshot:** each attempt stores `snapshotData` with `responses[]`, so later quiz edits never change past results.

### Closed-loop adaptive learning advisor
- Diagnoses knowledge gaps from the incorrect answers in the attempt snapshot.
- Recommends only materials that really exist in the course; links are verified to prevent hallucinated references.
- Generates 3 targeted practice questions.
- **Read-through caching:** the diagnosis is stored in `aiAnalysisJson`, so re-opening it skips the LLM call and consumes no additional tokens.

### Organizations, roles and content
- **Contextual RBAC:** `Owner`, `Co-Instructor` and `Student` are scoped per organization or course, on top of the global `User` / `Admin` roles.
- **4 learning material formats:** Quiz, Flashcard, Document and YouTube Video.
- **Admin oversight:** platform statistics, user locking and role changes, organization verification, content reports, system logs, and per-user AI quota (`UserQuota`, `AILog`).

---

## System Architecture & Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite 6, Tailwind CSS, shadcn/ui (Radix UI) |
| Backend | Node.js 20+, Express 5, TypeScript. Service-based architecture with **5 domains** (`identity`, `organization`, `content`, `ai`, `admin`) and **3 layers** (Controller → Module → Repository) |
| Database | MySQL / MariaDB via Prisma ORM 6 (**23 tables**) |
| AI Engine | Google Gemini API (`gemini-3.5-flash-lite`) via `@google/generative-ai` |
| Auth | JWT (access + refresh tokens), bcryptjs |
| Cloud Production | Vercel (static CDN) + Render Web Service (Oregon) + Aiven for MySQL (North America) + UptimeRobot |

```
Browser ──► Vercel (React SPA) ──HTTPS/JSON──► Render (Express API) ──TLS──► Aiven MySQL
                                                     │
                                                     └──► Google Gemini API
```

---

## Repository Structure

```
.
├── BE/                          # Backend REST API (Node.js + Express + TypeScript)
│   ├── prisma/
│   │   ├── schema.prisma        # 23 Prisma models (MySQL)
│   │   ├── seed.ts              # Idempotent demo-data seeder
│   │   └── seed.data.ts         # Demo accounts, organization, course and materials
│   ├── src/
│   │   ├── server.ts            # App bootstrap, CORS, health checks, route mounting
│   │   ├── config/              # Prisma client
│   │   ├── middlewares/         # JWT authentication
│   │   ├── utils/               # HTTP helpers
│   │   └── modules/
│   │       ├── identity/        # Auth, users, tokens
│   │       ├── organization/    # Organizations, courses, members, roles
│   │       ├── content/         # Quizzes, attempts, flashcards, documents, videos
│   │       ├── ai/              # Quiz generation, attempt analysis, LLM judge, quota & logs
│   │       └── admin/           # Platform statistics, user & content management
│   ├── tests/                   # node:test unit tests (ai, content, identity, organization)
│   └── .env.example
└── FE/                          # Frontend SPA (React 18 + Vite + TypeScript)
    ├── src/
    │   ├── components/
    │   │   ├── admin/           # System and organization admin views
    │   │   ├── create/          # Quiz, document, flashcard and video creation flows
    │   │   ├── edit/            # Editing flows for materials and quizzes
    │   │   ├── user/            # Dashboard, organizations, history, account settings
    │   │   ├── view/            # Quiz taking, results & analysis, viewers
    │   │   ├── shared/ ui/      # Layout and shadcn/ui primitives
    │   │   └── AuthPage.tsx, SignInPage.tsx
    │   ├── services/            # apiClient.ts (JWT Bearer) and per-domain API wrappers
    │   ├── types/  utils/
    │   └── main.tsx, App.tsx
    ├── vercel.json              # SPA rewrites for Vercel
    ├── vite.config.ts
    └── .env.example
```

---

## Getting Started (Local Development)

### Prerequisites
- Node.js **20+**
- MySQL **8.0+** or MariaDB **10.4+**
- A Google Gemini API key

### 1. Backend (`BE/`)

```bash
cd BE
cp .env.example .env        # then fill in DATABASE_URL, JWT secrets and GEMINI_API_KEY
npm install
npm run db:push             # sync the Prisma schema to the database
npm run seed                # load demo data (idempotent, safe to re-run)
npm run dev                 # starts the API at http://localhost:5000 (tsx watch)
```

Other scripts: `npm run build` (runs `prisma generate` then `tsc`), `npm start` (serves `dist/src/server.js`),
`npm run typecheck` and `npm test`.

### 2. Frontend (`FE/`)

```bash
cd FE
cp .env.example .env        # VITE_API_URL points to the backend
npm install
npm run dev                 # starts Vite at http://localhost:3000
```

`npm run build` writes the production bundle to `FE/build/`.

### Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | BE | MySQL connection string, e.g. `mysql://root:password@localhost:3306/hikaru_lms`. On Aiven, append `?sslaccept=accept_invalid_certs&connect_timeout=30&connection_limit=5` |
| `JWT_SECRET` | BE | Access-token signing secret (use a long random string in production) |
| `JWT_REFRESH_SECRET` | BE | Refresh-token signing secret, separate from `JWT_SECRET` |
| `GEMINI_API_KEY` | BE | Google Gemini API key (server-side only) |
| `PORT` | BE | HTTP port, default `5000` (injected automatically by Render) |
| `CORS_ORIGIN` | BE | Comma-separated allowed origins, no trailing slash. `localhost:3000` and `localhost:5173` are always allowed outside production |
| `NODE_ENV` | BE | `development` locally, `production` on Render |
| `VITE_API_URL` | FE | Backend base URL including `/api/v1`, e.g. `http://localhost:5000/api/v1`. It is inlined at build time, so never put secrets in it |

> Never commit real `.env` files. Use the `.env.example` templates and set production values in the
> Render and Vercel dashboards.

---

## Automated Testing

```bash
cd BE
npm test                    # tsx --test "tests/**/*.test.ts"
```

The backend suite uses the built-in **`node:test`** runner: **110/110 tests in 30 suites across 11 files**, all passing.
Repositories and the Gemini client are injected as dependencies, so the suite runs fully offline, with no
database or network access.

| Area | Test files |
|---|---|
| `ai` | Input guards, content generator, deduplication, attempt analysis, usage & quota |
| `content` | Attempt integrity, content permissions, answer-key validation (exactly one correct option), quiz update plan |
| `identity` | Authentication guards |
| `organization` | Membership rules |

### API overview

The API exposes **50 business endpoints + 2 health endpoints** (`GET /health`, `GET /api/v1/health`) across 5 domains.

| Domain | Base path | Endpoints | Highlights |
|---|---|---|---|
| identity | `/api/v1/auth`, `/api/v1/user` | 5 | Register, login, refresh token, get/update profile |
| organization | `/api/v1/org` | 15 | Organization & course CRUD, invite codes, join by code, member management |
| content | `/api/v1/content` | 16 | Quiz / flashcard / document / video CRUD, search, quiz attempts & history |
| ai | `/api/v1/ai` | 4 | Quiz generation, distractor suggestions, attempt analysis, quota status |
| admin | `/api/v1/admin` | 10 | Platform statistics, user status & role, organization verification, content reports, system logs |

All endpoints except register, login, refresh and health require a JWT `Authorization: Bearer <token>` header.
