# MedTrack AI

**An AI-powered exam-prep platform for medical students. It tracks how well you actually know each subject, the way a fitness tracker counts steps.**

Students upload their course notes. MedTrack generates quizzes from them, schedules reviews with spaced repetition, and keeps a live **exam-readiness score** for every subject, so the night before an exam they know exactly where they're weak.

> **Status:** working prototype, built as a startup experiment and currently paused. Web app, mobile app and backend all run locally. Screenshots below use demo data.

![Landing page](docs/screenshots/landing.png)

## Screenshots

| Dashboard: exam readiness, subjects, weak topics | Subject detail: retention history, sessions, materials |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Subject detail](docs/screenshots/subject-detail.png) |

**Clinical case simulation:** the AI generates a realistic patient case from the student's notes, and the student submits a diagnosis that gets graded.

![Clinical case simulation](docs/screenshots/simulation-case.png)

## Features

- **Courses → subjects → materials.** Notes can be pasted as text or uploaded as PDFs (text is extracted automatically).
- **AI quiz sessions.** Claude generates questions from the student's own material and grades short answers with an explanation for each one. Sessions can be on demand, scheduled, or a longer **Exam Night** run.
- **Spaced repetition.** An SM-2 scheduler runs as a background job queue (Bull + Redis) and decides what to review next.
- **Retention & readiness scoring.** Each subject gets a time-decayed retention score, and an overall exam-readiness score weights subjects by how close their exam is. See [`packages/shared/src`](packages/shared/src).
- **Recite mode.** The student explains a topic out loud. The audio is transcribed (Deepgram or OpenAI Whisper, with live streaming over WebSockets), and the AI evaluates what they remembered against the source material.
- **Clinical case simulations.** The AI writes a patient case with vitals, exam findings and investigations. The correct diagnosis stays on the server until the student submits their answer, so it can't be read from the API response.
- **Study calendar**, **Google OAuth + JWT with refresh-token rotation**, and **English/French** throughout.
- **Mobile app** (React Native / Expo) using the same API and shared logic.

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    W[Web app<br/>React + Vite]
    M[Mobile app<br/>React Native / Expo]
  end
  subgraph API[NestJS API]
    A[Auth<br/>JWT + Google OAuth]
    S[Courses · Subjects · Materials]
    Q[Sessions · Analytics]
    R[Recitations · STT gateway]
    C[Case simulations]
    SRS[SRS scheduler]
  end
  W & M -->|REST / WebSocket| API
  API --> PG[(PostgreSQL)]
  SRS <--> RD[(Redis · Bull queue)]
  Q & R & C --> LLM[Claude API]
  R --> STT[Deepgram / Whisper]
  W & M -.-> SH[[packages/shared<br/>types · SM-2 · scoring]]
  API -.-> SH
```

This is a **pnpm monorepo**:

```
apps/
  web/          React 18 + Vite + Tailwind, TanStack Query, Zustand, Recharts, i18next
  mobile-rn/    Expo Router + NativeWind
packages/
  api/          NestJS 10, TypeORM (Postgres), Bull (Redis), Passport, Swagger
  shared/       Shared TypeScript types, SM-2 algorithm, scoring functions
docs/           Product & technical design docs, agent prompts
```

## Running locally

Prerequisites: Node 20+, pnpm, Docker.

```bash
cp .env.example .env                 # add your ANTHROPIC_API_KEY (+ optional Google OAuth / STT keys)
cp apps/mobile-rn/.env.example apps/mobile-rn/.env
pnpm install
./dev.sh                             # starts Postgres + Redis (docker compose), API, web and Expo
./dev.sh --no-mobile                 # web + API only
```

Once it's running, the web app is at `http://localhost:5000` and the API at `http://localhost:3001/api`.

## How it was built

I designed the product and system first: PRD, learning-science rationale, architecture, UI/UX plan and a phased roadmap, all in [`docs/`](docs). I then built the app with AI coding agents working from that spec (the prompts are in [`docs/agent-prompts`](docs/agent-prompts)). My role was architecture, infrastructure (Docker, local dev tooling, environment and secrets handling) and reviewing and integrating each feature branch.

| Doc | What's in it |
|---|---|
| [Project overview](docs/PROJECT_OVERVIEW.md) | Vision, users, success metrics |
| [PRD](docs/PRD.md) | Features and user stories |
| [Technical architecture](docs/TECHNICAL_ARCHITECTURE.md) | Stack, schema, services |
| [Pedagogy](docs/PEDAGOGY.md) | Learning science behind each feature |
| [UI/UX plan](docs/UI_UX_PLAN.md) | Design system and screens |
| [Roadmap](docs/ROADMAP.md) | Phased task plan |

## License

© Souheil Ben Slama. All rights reserved. The source is public to view only; please ask before reusing it.
