# Current Task — Agent Work Order

> This file is updated each time a new implementation task is assigned.
> The AI agent reads this file to know what to build next.

---

## TASK ID: TASK-001

## Title: Project Scaffolding & Foundation

## Status: READY

## Description

Set up the complete monorepo structure for MedTrack AI with all dependencies installed and configured. This is the foundation task — all subsequent tasks depend on it.

## Acceptance Criteria

- [ ] Turborepo monorepo initialized with pnpm workspaces
- [ ] `apps/web` — React + Vite with TypeScript + Tailwind CSS + shadcn/ui initialized
- [ ] `apps/mobile-rn` — Expo 51 project initialized with TypeScript + NativeWind
- [ ] `apps/mobile-flutter` — Flutter project initialized (optional, scaffold only)
- [ ] `packages/api` — NestJS app with TypeScript, class-validator, Swagger
- [ ] `packages/shared` — shared types and utilities package
- [ ] TypeORM entities defined for all tables (`packages/api/src/database/entities/`)
- [ ] Redis + @nestjs/bull configured in API
- [ ] Docker Compose file with PostgreSQL + Redis services
- [ ] Environment variables validated with @nestjs/config + Joi at startup
- [ ] `turbo.json` configured with build, dev, lint pipelines
- [ ] All packages have correct TypeScript configs
- [ ] `pnpm install` runs without errors

## Files to Create

```
medtrack-ai/
├── package.json                    (root, pnpm workspaces config)
├── turbo.json
├── pnpm-workspace.yaml
├── docker-compose.yml
├── .env.example
├── apps/
│   ├── web/
│   │   ├── package.json
│   │   ├── vite.config.ts
│   │   ├── tailwind.config.ts
│   │   ├── tsconfig.json
│   │   ├── index.html
│   │   └── src/
│   │       ├── main.tsx
│   │       ├── App.tsx
│   │       └── router.tsx          (React Router v6 placeholder routes)
│   └── mobile-rn/
│       ├── package.json
│       ├── app.json
│       ├── tsconfig.json
│       └── app/
│           └── index.tsx           (placeholder home screen)
└── packages/
    ├── api/
    │   ├── package.json
    │   ├── tsconfig.json
    │   └── src/
    │       ├── main.ts             (NestJS bootstrap, Swagger setup)
    │       ├── app.module.ts       (root module, imports all feature modules)
    │       └── database/
    │           ├── database.module.ts
    │           └── entities/       (all TypeORM entities)
    └── shared/
        ├── package.json
        ├── tsconfig.json
        └── src/
            ├── index.ts
            ├── types/index.ts
            ├── srs.ts
            └── scoring.ts
```

## Dependencies to Install

### Root
```json
{ "devDependencies": { "turbo": "^2.0.0" } }
```

### apps/web
```json
{
  "dependencies": {
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "react-router-dom": "^6.26.0",
    "@tanstack/react-query": "^5.56.0",
    "axios": "^1.7.0",
    "recharts": "^2.12.0",
    "zustand": "^4.5.0",
    "date-fns": "^3.6.0",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "vite": "^5.4.0",
    "@vitejs/plugin-react": "^4.3.0",
    "typescript": "^5.5.0",
    "tailwindcss": "^3.4.0",
    "@types/react": "^18.3.0"
  }
}
```

### packages/api
```json
{
  "dependencies": {
    "@nestjs/common": "^10.4.0",
    "@nestjs/core": "^10.4.0",
    "@nestjs/platform-fastify": "^10.4.0",
    "@nestjs/typeorm": "^10.0.0",
    "@nestjs/jwt": "^10.2.0",
    "@nestjs/passport": "^10.0.0",
    "@nestjs/bull": "^10.2.0",
    "@nestjs/config": "^3.2.0",
    "@nestjs/swagger": "^7.4.0",
    "passport": "^0.7.0",
    "passport-jwt": "^4.0.1",
    "passport-local": "^1.0.0",
    "typeorm": "^0.3.20",
    "pg": "^8.12.0",
    "bull": "^4.16.0",
    "ioredis": "^5.4.0",
    "class-validator": "^0.14.1",
    "class-transformer": "^0.5.1",
    "bcryptjs": "^2.4.3",
    "@anthropic-ai/sdk": "^0.27.0",
    "date-fns": "^3.6.0",
    "joi": "^17.13.0"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.4.0",
    "@nestjs/testing": "^10.4.0",
    "@types/passport-jwt": "^4.0.1",
    "@types/passport-local": "^1.0.38",
    "@types/bcryptjs": "^2.4.6",
    "@types/pg": "^8.11.0",
    "typescript": "^5.5.0",
    "ts-node": "^10.9.0"
  }
}
```

## Notes for Agent

- Backend is **NestJS**, not Fastify. Use `@nestjs/platform-fastify` as the underlying adapter for performance, but expose NestJS module/controller/service patterns.
- Frontend is **React + Vite**, not Next.js. Use React Router v6 for routing.
- Mobile is **React Native (Expo)** as the primary choice; Flutter is optional/alternative.
- Use **TypeORM entities** (not Drizzle) — see the entity pattern in `TECHNICAL_ARCHITECTURE.md`
- Use the SM-2 algorithm from `GEMINI_PROMPT.md` as the reference implementation for `packages/shared/src/srs.ts`
- Use the scoring formulas from `GEMINI_PROMPT.md` for `packages/shared/src/scoring.ts`
- The Docker Compose should expose PostgreSQL on port 5432 and Redis on port 6379
- The NestJS server should start on port 3001
- Enable Swagger at `/api/docs` in `main.ts`
- The Next.js web app starts on port 3000

---

## NEXT TASKS (do not implement yet)

- TASK-002: Authentication (register, login, JWT refresh)
- TASK-003: Course & Subject CRUD API
- TASK-004: Material Upload + NotebookLM Ingestion
- TASK-005: Quiz Session Generation + Answer Submission
- TASK-006: SRS Scheduling Daily Job
- TASK-007: Retention Scoring + Dashboard API
- TASK-008: Web Dashboard UI
- TASK-009: Mobile Home + Session UI
- TASK-010: Exam Night Briefing
