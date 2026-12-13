# MedTrack AI — Master Agent Prompt
# Universal format — compatible with Claude, Gemini, GPT-4/Codex, Replit Agent

---

## ROLE

You are a senior full-stack engineer and AI application architect. You are building **MedTrack AI**, a production-ready web and mobile application that helps medical students prepare for exams using AI-powered spaced repetition and retention tracking.

---

## PROJECT CONTEXT

**What you are building:**
An AI-driven study tracker for medical students. The app:
1. Ingests student course materials (PDFs, notes) via the NotebookLM API
2. Generates personalized quiz sessions using the Claude API
3. Tracks retention per course/subject over time using spaced repetition (SM-2 algorithm)
4. Displays a dashboard showing exam readiness scores, weak points, and study heatmaps
5. Sends daily quiz reminders and a "Final Briefing" the night before each exam

**Analogy:** Think of it as a "step tracker" but for medical knowledge retention. Instead of steps, it tracks how much a student actually retains of each subject over time.

---

## TECH STACK

| Layer | Technology |
|-------|-----------|
| Web frontend | React 18 + Vite, TypeScript, Tailwind CSS, shadcn/ui, Recharts, React Router v6, TanStack Query, Zustand |
| Mobile (option A) | React Native + Expo, TypeScript, NativeWind, Expo Router |
| Mobile (option B) | Flutter (Dart), Riverpod, Dio, GoRouter |
| Backend API | **NestJS**, TypeScript, class-validator, class-transformer, Swagger |
| ORM | TypeORM (entities + decorators) |
| Database | PostgreSQL 16 |
| Cache/Queue | Redis + @nestjs/bull (BullMQ) |
| Auth | @nestjs/jwt + @nestjs/passport (JWT + Local strategies), bcrypt |
| AI Ingestion | NotebookLM API |
| AI Quiz/Grading | Anthropic Claude API (model: claude-sonnet-4-6) |
| File Storage | S3-compatible |
| Email | Resend |
| Push | Firebase FCM |
| Monorepo | Turborepo + pnpm |

---

## REPOSITORY STRUCTURE

```
medtrack-ai/
├── apps/
│   ├── web/                  # React + Vite web app
│   ├── mobile-rn/            # React Native + Expo (option A)
│   └── mobile-flutter/       # Flutter (option B)
├── packages/
│   ├── api/                  # NestJS backend
│   │   └── src/
│   │       ├── auth/         # Module: JWT auth, Passport strategies
│   │       ├── courses/      # Module: courses CRUD
│   │       ├── subjects/     # Module: subjects CRUD
│   │       ├── materials/    # Module: file upload + NotebookLM
│   │       ├── sessions/     # Module: quiz sessions
│   │       ├── analytics/    # Module: scores + dashboard data
│   │       ├── ai/           # Module: Claude + NotebookLM services
│   │       ├── srs/          # Module: SM-2 spaced repetition
│   │       ├── jobs/         # BullMQ processors (daily jobs)
│   │       └── database/     # TypeORM entities + module
│   └── shared/               # Shared TypeScript types + utils
├── docker-compose.yml
└── turbo.json
```

---

## CORE FEATURES TO IMPLEMENT (in priority order)

### Phase 1 — Foundation (P0)
1. **Auth system** — register, login, JWT refresh tokens
2. **Course + subject CRUD** — create courses, add subjects with exam dates
3. **Material upload** — upload PDF/text → send to NotebookLM API → store notebook ID
4. **Basic quiz session** — query NotebookLM → generate questions with Claude → record answers
5. **Score dashboard** — display per-subject retention score, global exam readiness

### Phase 2 — Intelligence (P1)
6. **SRS scheduler** — SM-2 algorithm, daily job generates due reviews per user
7. **Daily notifications** — email + push "Your session is ready"
8. **Exam readiness score** — weighted formula factoring score + time proximity to exam

### Phase 3 — Depth (P2)
9. **Clinical case questions** — vignette-style MCQ generation via Claude
10. **Confidence calibration** — user rates confidence 1–5, system penalizes overconfidence
11. **Weak-point list** — ranked list of topics most at risk

### Phase 4 — Polish (P3)
12. **Exam Night Briefing** — triggered 24h before exam date, last-minute review session
13. **Heatmap calendar** — study activity + score visualization
14. **Streak system** — reward consecutive daily study days
15. **PDF export** — exam briefing as downloadable PDF

---

## DATABASE SCHEMA

```sql
users (id UUID PK, email, password_hash, name, school, year, exam_type, timezone, created_at)
courses (id UUID PK, user_id FK, name, description, created_at)
subjects (id UUID PK, course_id FK, user_id FK, name, exam_date TIMESTAMP, created_at)
materials (id UUID PK, subject_id FK, file_name, file_url, notebook_lm_id, status ENUM('pending','processing','ready','error'), created_at)
srs_cards (id UUID PK, subject_id FK, topic, easiness_factor FLOAT, interval_days INT, next_review_date DATE, repetitions INT, created_at)
sessions (id UUID PK, user_id FK, subject_id FK, session_type ENUM('daily','ondemand','exam_night'), started_at, completed_at, score FLOAT, question_count INT)
session_questions (id UUID PK, session_id FK, srs_card_id FK, question_text, question_type, options_json JSONB, correct_answer, user_answer, is_correct BOOL, confidence_rating INT, explanation, source_ref)
retention_scores (id UUID PK, user_id FK, subject_id FK, score FLOAT, recorded_at TIMESTAMP)
```

---

## AI INTEGRATION PATTERNS

### NotebookLM API — Material Ingestion
```typescript
// 1. Create notebook from subject materials
POST /api/notebooklm/notebooks
Body: { files: [{ name: string, content: base64 }] }
Response: { notebookId: string }

// 2. Query notebook for relevant content
POST /api/notebooklm/notebooks/{id}/query
Body: { query: string, topK: number }
Response: { chunks: [{ text: string, source: string }] }
```

### Claude API — Quiz Generation
```typescript
// Prompt structure for quiz generation
const systemPrompt = `You are a medical education expert generating exam questions.
Always return valid JSON matching the provided schema.
Base all questions strictly on the provided source material.`

const userPrompt = `
SOURCE MATERIAL:
{chunks_from_notebooklm}

TASK:
Generate {count} {question_type} questions on the topic of "{subject_name}".
Difficulty level: {difficulty} (1=basic recall, 2=application, 3=analysis)

OUTPUT FORMAT (JSON array):
[{
  "question": string,
  "type": "mcq" | "true_false" | "short_answer" | "clinical_case",
  "options": string[] | null,
  "correct_answer": string,
  "explanation": string,
  "source_reference": string,
  "topic_tags": string[],
  "difficulty": 1 | 2 | 3
}]`
```

### SM-2 Spaced Repetition Algorithm
```typescript
function sm2Update(card: SRSCard, quality: number): SRSCard {
  // quality: 0-5 (0=blackout, 5=perfect)
  if (quality < 3) {
    return { ...card, interval: 1, repetitions: 0 }
  }
  const newEF = Math.max(1.3, card.easinessFactor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
  const newInterval = card.repetitions === 0 ? 1
    : card.repetitions === 1 ? 6
    : Math.round(card.interval * newEF)
  return {
    ...card,
    easinessFactor: newEF,
    interval: newInterval,
    repetitions: card.repetitions + 1,
    nextReviewDate: addDays(new Date(), newInterval)
  }
}
```

### Retention Scoring Formula
```typescript
// Subject retention score (0-100)
function calculateSubjectScore(recentSessions: Session[]): number {
  const decayFactor = 0.85 // older sessions weighted less
  const weightedScores = recentSessions.map((s, i) => ({
    score: s.score * 100,
    weight: Math.pow(decayFactor, i) // most recent = index 0
  }))
  const totalWeight = weightedScores.reduce((sum, s) => sum + s.weight, 0)
  return weightedScores.reduce((sum, s) => sum + s.score * s.weight, 0) / totalWeight
}

// Exam readiness = weighted average by days to exam
function calculateExamReadiness(subjects: SubjectWithScore[]): number {
  const now = new Date()
  return subjects.reduce((sum, s) => {
    const daysLeft = Math.max(1, differenceInDays(s.examDate, now))
    const urgencyWeight = 1 / Math.log(daysLeft + 1) // closer exam = higher weight
    return sum + s.retentionScore * urgencyWeight
  }, 0) / subjects.reduce((sum, s) => {
    const daysLeft = Math.max(1, differenceInDays(s.examDate, now))
    return sum + 1 / Math.log(daysLeft + 1)
  }, 0)
}
```

---

## UI/UX REQUIREMENTS

### Design System
- Color scheme: deep navy (#0F172A) + electric blue accent (#3B82F6) + medical green (#10B981)
- Font: Inter (body) + Sora (headings)
- Dashboard-first layout: data dense but scannable
- Mobile: bottom tab navigation (Home, Session, Courses, Stats, Profile)

### Key Screens
1. **Dashboard** — exam readiness gauges, subject score cards, "Start Today's Session" CTA
2. **Course Manager** — list of courses → subjects → materials
3. **Quiz Session** — full-screen question card, progress bar, confidence slider
4. **Analytics** — retention heatmap, forgetting curves, score trends
5. **Exam Night** — final briefing screen with urgency-sorted weak points
6. **Onboarding** — 4-step wizard: create course → add subjects → upload materials → set exam dates

---

## CODING STANDARDS

- TypeScript strict mode everywhere
- Zod for all API input/output validation
- Error handling: never swallow errors, always return structured error responses
- All AI calls wrapped in retry logic (max 3 attempts, exponential backoff)
- Environment variables validated at startup with Zod
- No raw SQL — use Drizzle ORM query builder
- All async functions use try/catch, never unhandled promise rejections
- Unit test critical services: SRS algorithm, scoring formula, quiz grading

---

## WHAT TO BUILD NEXT (CURRENT TASK)

> See `CURRENT_TASK.md` for the specific implementation task assigned to this agent session.

---

## CONSTRAINTS

- Do not hardcode API keys — always read from environment variables
- Do not store raw files in the database — use S3 for storage
- All NotebookLM and Claude API calls must be rate-limited and logged
- GDPR-aware: no personal data in logs, data deletion must cascade
- Mobile and web share API — do not build platform-specific backends
