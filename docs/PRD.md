# MedTrack AI — Product Requirements Document (PRD)

## 1. User Stories

### Onboarding
- As a student, I can create an account and set my exam date(s) so the system knows how much time I have
- As a student, I can define my courses/subjects (e.g., Cardiology, Pharmacology, Anatomy)
- As a student, I can upload PDFs, notes, or paste text for each subject → ingested by NotebookLM API

### Daily Study Loop
- As a student, I receive a daily "Study Session" notification with a curated set of questions across due subjects
- As a student, I answer questions (MCQ, open-ended, case-based) and get instant AI feedback
- As a student, I rate my confidence per answer (1–5); the system adjusts scheduling
- As a student, I complete a session in 15–30 minutes on mobile or web

### Dashboard & Analytics
- As a student, I see a per-subject "Readiness Score" (0–100%) updated after each session
- As a student, I see a global "Exam Readiness" gauge for each upcoming exam
- As a student, I see a heatmap of retention over time per subject
- As a student, I see "Danger Zones" — topics with low scores and little time before exam
- As a student, I see a recommended priority list for my next study session

### Evaluation Engine
- As a student, I can trigger an on-demand full evaluation for a subject
- As a student, I can choose question format: MCQ, True/False, Fill-in-the-blank, Clinical case
- As a student, I see detailed explanations for wrong answers with source references from my notes

### Spaced Repetition
- As a student, due review cards are surfaced automatically — I never have to decide what to study next
- As a student, topics I answer correctly move further out in schedule; wrong answers come back sooner
- As a student, I can see my "forgetting curve" per subject visually

### Exam Night View
- As a student, the night before an exam I get a "Final Briefing" — top 10 weak points, readiness score, and a focused last-minute review session

---

## 2. Functional Requirements

### FR-01: Authentication & Profiles
- Email/password + OAuth (Google)
- Profile: name, medical school, year, country, exam type (USMLE / ECN / custom)
- Timezone stored for correct scheduling

### FR-02: Course & Subject Management
- CRUD for courses and nested subjects
- Each subject has: name, description, exam date, uploaded materials
- Subjects can belong to multiple courses (e.g., "Heart Failure" → Cardiology + Pathophysiology)

### FR-03: Material Ingestion (NotebookLM API)
- Upload: PDF, DOCX, TXT, or paste text
- Material is sent to NotebookLM API → returns indexed notebook
- Notebook ID stored per subject in DB
- Status: pending / processing / ready / error

### FR-04: Quiz Generation Engine
- On session trigger (scheduled or on-demand):
  1. Query NotebookLM API with subject notebook ID for relevant content chunks
  2. Send chunks to Claude API with quiz generation prompt
  3. Return 5–15 questions depending on session type
- Question types: MCQ (4 options), True/False, Short answer, Clinical vignette
- Each question tagged with: subject, topic, difficulty (1–3), source reference

### FR-05: Answer Evaluation & Feedback
- MCQ: automatic grading
- Short answer: Claude API grades and provides detailed explanation
- Feedback includes: correct answer, explanation, source passage, related topics to review

### FR-06: Spaced Repetition Scheduler (SRS)
- SM-2 algorithm per card/topic
- Inputs: correctness (0/1), confidence rating (1–5)
- Outputs: next review date, easiness factor, interval
- Daily job generates each user's due review list at 6 AM local time

### FR-07: Retention Scoring
- Per-subject score = weighted average of recent quiz performance
  - Weight decays with time (recent sessions matter more)
  - Confidence calibration penalty (overconfident + wrong = heavier penalty)
- Global exam readiness = weighted average of subjects by exam proximity

### FR-08: Notifications & Scheduling
- Daily push notification + email: "Your study session is ready"
- Exam countdown reminders at 7 days, 3 days, 1 day
- "Streak" notifications to reinforce daily habit

### FR-09: Dashboard & Visualization
- Readiness gauge per exam (0–100%, color-coded: red/orange/green)
- Subject cards with sparkline trend + current score
- Weak-point list ordered by (low score × proximity to exam)
- Heatmap calendar showing study activity and scores
- Session history log

### FR-10: Exam Night Briefing
- Triggered automatically 24h before exam date
- Summary card: global score, top 5 strengths, top 5 weaknesses
- Express review session: 20 questions on weak topics only
- PDF export of briefing for offline reference

---

## 3. Non-Functional Requirements

| Requirement | Target |
|-------------|--------|
| Response time (quiz load) | < 3 seconds |
| Uptime | 99.5% |
| Mobile performance | Smooth 60 fps on mid-range Android/iOS |
| AI call latency (quiz gen) | < 8 seconds |
| Data privacy | GDPR/HIPAA-aware: no PHI, user data encrypted at rest |
| Offline support | Cached pending sessions available offline |

---

## 4. Out of Scope (v1)

- Peer collaboration / group study
- Instructor/teacher admin panel
- Video content ingestion
- Real-time multiplayer quiz
- Custom flashcard import (Anki)

These are planned for v2+.

---

## 5. Feature Priority

| Priority | Feature |
|----------|---------|
| P0 | Auth, course setup, material upload, basic quiz session, score dashboard |
| P1 | SRS scheduling, daily notifications, exam readiness score |
| P2 | Clinical case questions, confidence calibration, weak-point list |
| P3 | Exam night briefing, heatmap, PDF export, streak system |
| P4 | Offline mode, social sharing of readiness score |
