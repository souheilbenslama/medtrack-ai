# MedTrack AI — Development Roadmap

## How to Use This Roadmap with AI Agents

1. Pick a task from the current phase
2. Update `agent-prompts/CURRENT_TASK.md` with the task details
3. Run the appropriate agent using the prompt file for your agent type
4. Mark task as done when complete
5. Move to next task

---

> Status legend: ✅ done · 🟡 partial (working but gaps) · ⬜ not started

## Phase 1 — Foundation (Week 1–2)

| Task | Description | Status | Notes |
|------|-------------|--------|-------|
| TASK-001 | Monorepo scaffolding, Drizzle schema, Docker Compose | 🟡 | pnpm monorepo + apps/web + apps/mobile-rn + packages/api + packages/shared stood up. **TypeORM used, not Drizzle.** No `docker-compose.yml`; `dev.sh` runs Postgres via `docker run` only. |
| TASK-002 | Auth: register, login, JWT refresh, Google OAuth | 🟡 | `/auth/register`, `/auth/login`, `/auth/me` work with JWT. **No refresh token flow. No Google OAuth.** |
| TASK-003 | Course + Subject CRUD (API + Web UI) | ✅ | Full CRUD on web and mobile. |
| TASK-004 | Material upload (S3) + NotebookLM ingestion pipeline | 🟡 | Materials CRUD + PDF text extraction shipped. **No S3 (files not stored, only extracted text). NotebookLM replaced by Claude (`AiService.generateQuestions`).** |
| TASK-005 | Quiz session: create, submit answer, complete | ✅ | `POST /sessions`, `POST /sessions/:id/answer`, `POST /sessions/:id/complete`. |
| TASK-006 | Dashboard API: scores, weak points, exam readiness | ✅ | `AnalyticsService.getDashboard` returns subject cards, weak points, readiness gauge, streak. |
| TASK-007 | Dashboard Web UI (gauges, subject cards, weak points) | ✅ | `apps/web/src/pages/Dashboard.tsx`. |

## Phase 2 — Intelligence (Week 3–4)

| Task | Description | Status | Notes |
|------|-------------|--------|-------|
| TASK-008 | SRS daily job: generate due review lists per user | 🟡 | `SrsService` + `srs_cards` table exist; SM-2 update on answer. **No scheduler / daily queue job.** |
| TASK-009 | Retention scoring: time-decay formula, score history | 🟡 | `calculateRetentionScore` shipped. **Decay is rank-based (0.85^index), not calendar-time. Confidence + difficulty not weighted.** |
| TASK-010 | Daily email + push notification system | ⬜ | No `notifications` module. |
| TASK-011 | Confidence calibration: quality score mapping | ⬜ | Per-question confidence (1–5) is captured but only feeds SRS quality; never rolled into readiness. |
| TASK-012 | Danger Zone detection: low score + exam proximity | ✅ | `weakPoints` in analytics sorted by `(100 − score) × (1/log2(daysUntilExam+2))`. |
| TASK-013 | Mobile app: Home + Session screens | ✅ | Expo RN: dashboard home + session flow shipped. |

## Phase 3 — Depth (Week 5–6)

| Task | Description | Status | Notes |
|------|-------------|--------|-------|
| TASK-014 | Clinical case question type (vignette MCQ) | ✅ | `simulations` module on API + web page + mobile tab. |
| TASK-015 | Short-answer grading via Claude API | ✅ | `AiService.gradeShortAnswer` + `AiService.evaluateDiagnosis`. |
| TASK-016 | Analytics: retention heatmap, forgetting curve chart | ⬜ | No chart/heatmap UI; endpoint `getSubjectHistory` returns raw series but nothing visualizes it. |
| TASK-017 | Exam Night Briefing: trigger, UI, final review session | 🟡 | `apps/web/src/pages/exam-night/ExamNight.tsx` exists. **No proximity-based trigger; not verified as a full final-review session flow.** |
| TASK-018 | Streak system + gamification (badges, streaks) | 🟡 | Streak calculated (`AnalyticsService.calculateStreak`). **No badges.** |
| TASK-019 | Mobile: Stats + Courses screens | 🟡 | Courses tab ✅. **No dedicated Stats screen on mobile.** |

## Phase 4 — Polish (Week 7–8)

| Task | Description | Status | Notes |
|------|-------------|--------|-------|
| TASK-020 | PDF export of Exam Night Briefing | ⬜ | |
| TASK-021 | Offline mode for mobile (cached session) | ⬜ | |
| TASK-022 | Onboarding wizard (4-step) | ⬜ | No onboarding route found. |
| TASK-023 | Landing page with feature highlights | ✅ | `apps/web/src/pages/Landing.tsx`. |
| TASK-024 | Performance optimization + caching | ⬜ | Redis + `@nestjs/bull` were called out in TASK-001 but neither is wired. |
| TASK-025 | E2E tests (Playwright web, Detox mobile) | ⬜ | No test files present. |

## Shipped, not on the original roadmap

- Voice recitation (record → STT → Claude evaluation) — `recitations` module on API, screens on web and mobile, live STT WebSocket gateway.
- Multi-provider STT layer (Whisper, Deepgram streaming, AWS Transcribe).
- Calendar with full CRUD (create/edit/delete custom events + edit/clear exam dates on subjects) — web and mobile.
- Full FR/EN i18n with runtime language switch.
- Mobile bottom-tab nav (home, courses, simulations, calendar, profile).

---

## Task Template for CURRENT_TASK.md

When assigning a new task, copy this template:

```markdown
## TASK ID: TASK-XXX

## Title: [Feature Name]

## Status: READY

## Description
[What needs to be built and why]

## Acceptance Criteria
- [ ] criterion 1
- [ ] criterion 2

## Files to Create/Modify
- `path/to/file.ts` — description

## Dependencies
- Requires: TASK-XXX (must be complete first)

## Notes for Agent
[Any specific implementation guidance, edge cases, or constraints]
```

---

## Agent Selection Guide

| Scenario | Recommended Agent |
|----------|------------------|
| New to codebase, needs exploration | Claude Code (CLAUDE_PROMPT.md) |
| Full app from scratch, visual builder | Replit Agent (REPLIT_PROMPT.md) |
| Google Cloud / Firebase deployment | Gemini (GEMINI_PROMPT.md) |
| GitHub Copilot Workspace | Codex (CODEX_PROMPT.md) |
| Any agent, complex task | MASTER_PROMPT.md |
