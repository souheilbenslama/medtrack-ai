# MedTrack AI — Technical Architecture

## Stack Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                           CLIENTS                                │
│   React Web App (Vite)        React Native / Flutter Mobile      │
│   (Vercel / self-host)        (Expo RN  OR  Flutter + Dart)      │
└───────────────────┬──────────────────────────────────────────────┘
                    │ HTTPS / REST + WebSocket
┌───────────────────▼──────────────────────────────────────────────┐
│                    NestJS API (port 3001)                        │
│         Modules: Auth · Courses · Sessions · Analytics           │
│         Guards (JWT) · Interceptors · Pipes (class-validator)    │
└───┬──────────────────┬──────────────────────┬────────────────────┘
    │                  │                      │
┌───▼───┐    ┌─────────▼──────┐    ┌──────────▼──────┐
│  DB   │    │   Job Queue    │    │   AI Service    │
│Postgres│   │ @nestjs/bull   │    │   Module        │
│+Redis │    │ + BullMQ       │    └──────────┬───────┘
└───────┘    └─────────┬──────┘              │
                       │           ┌──────────▼──────────┐
                  Scheduled        │  NotebookLM API      │
                  daily jobs       │  Claude API          │
                                   └─────────────────────┘
```

## Directory Structure

```
medtrack-ai/
├── apps/
│   ├── web/                          # React + Vite web app
│   │   ├── src/
│   │   │   ├── pages/
│   │   │   │   ├── auth/             # Login, signup
│   │   │   │   ├── Dashboard.tsx
│   │   │   │   ├── Courses.tsx
│   │   │   │   ├── SubjectDetail.tsx
│   │   │   │   ├── Session.tsx
│   │   │   │   └── ExamNight.tsx
│   │   │   ├── components/
│   │   │   │   ├── ui/               # shadcn/ui base components
│   │   │   │   ├── charts/           # Recharts wrappers
│   │   │   │   └── quiz/             # Question components
│   │   │   ├── hooks/                # Custom React hooks
│   │   │   ├── store/                # Zustand slices
│   │   │   ├── api/                  # TanStack Query + axios client
│   │   │   └── router.tsx            # React Router v6 routes
│   │   ├── index.html
│   │   └── vite.config.ts
│   │
│   ├── mobile-rn/                    # React Native (Expo) — option A
│   │   ├── app/                      # Expo Router file-based
│   │   │   ├── (tabs)/
│   │   │   │   ├── index.tsx         # Dashboard
│   │   │   │   ├── session.tsx
│   │   │   │   ├── courses.tsx
│   │   │   │   └── stats.tsx
│   │   │   └── session/[id].tsx
│   │   ├── components/
│   │   └── lib/
│   │
│   └── mobile-flutter/               # Flutter — option B
│       ├── lib/
│       │   ├── main.dart
│       │   ├── screens/
│       │   │   ├── dashboard_screen.dart
│       │   │   ├── session_screen.dart
│       │   │   ├── courses_screen.dart
│       │   │   └── exam_night_screen.dart
│       │   ├── widgets/
│       │   ├── providers/            # Riverpod state
│       │   └── services/             # API client (Dio)
│       └── pubspec.yaml
│
├── packages/
│   ├── api/                          # NestJS backend
│   │   └── src/
│   │       ├── main.ts               # Bootstrap + Swagger
│   │       ├── app.module.ts
│   │       ├── auth/
│   │       │   ├── auth.module.ts
│   │       │   ├── auth.controller.ts
│   │       │   ├── auth.service.ts
│   │       │   ├── jwt.strategy.ts
│   │       │   └── dto/
│   │       ├── courses/
│   │       │   ├── courses.module.ts
│   │       │   ├── courses.controller.ts
│   │       │   ├── courses.service.ts
│   │       │   └── dto/
│   │       ├── subjects/
│   │       ├── materials/
│   │       ├── sessions/
│   │       │   ├── sessions.module.ts
│   │       │   ├── sessions.controller.ts
│   │       │   ├── sessions.service.ts
│   │       │   └── dto/
│   │       ├── analytics/
│   │       ├── ai/
│   │       │   ├── ai.module.ts
│   │       │   ├── notebookLM.service.ts
│   │       │   ├── claude.service.ts
│   │       │   └── prompts/          # Versioned prompt templates
│   │       ├── srs/
│   │       │   ├── srs.module.ts
│   │       │   └── srs.service.ts
│   │       ├── jobs/
│   │       │   ├── jobs.module.ts
│   │       │   ├── daily-session.processor.ts  # @nestjs/bull processor
│   │       │   └── exam-briefing.processor.ts
│   │       └── database/
│   │           ├── database.module.ts
│   │           └── entities/         # TypeORM entities
│   │               ├── user.entity.ts
│   │               ├── course.entity.ts
│   │               ├── subject.entity.ts
│   │               ├── material.entity.ts
│   │               ├── srs-card.entity.ts
│   │               ├── session.entity.ts
│   │               ├── session-question.entity.ts
│   │               └── retention-score.entity.ts
│   │
│   └── shared/                       # Shared TypeScript types + utils
│       ├── types/
│       │   ├── course.ts
│       │   ├── session.ts
│       │   ├── quiz.ts
│       │   └── analytics.ts
│       └── utils/
│           ├── srs.ts                # SM-2 algorithm
│           └── scoring.ts
│
├── docker-compose.yml
├── turbo.json                        # Turborepo config
└── package.json
```

## Database Schema (PostgreSQL)

```sql
-- Users
users (id, email, password_hash, name, school, year, exam_type, timezone, created_at)

-- Courses & Subjects
courses (id, user_id, name, description, created_at)
subjects (id, course_id, user_id, name, description, exam_date, created_at)

-- Materials
materials (id, subject_id, file_name, file_url, notebook_lm_id, status, created_at)

-- SRS Cards (one per topic/concept extracted from materials)
srs_cards (id, subject_id, topic, question_hint, easiness_factor, interval_days, next_review_date, repetitions, created_at)

-- Quiz Sessions
sessions (id, user_id, subject_id, session_type, started_at, completed_at, score, question_count)

-- Session Questions
session_questions (id, session_id, srs_card_id, question_text, question_type, options_json, correct_answer, user_answer, is_correct, confidence_rating, explanation, source_ref)

-- Retention Scores (time series)
retention_scores (id, user_id, subject_id, score, recorded_at)

-- Notifications
notification_schedule (id, user_id, type, scheduled_at, sent_at, payload_json)
```

## Key Services

### NotebookLM Service
```typescript
interface NotebookLMService {
  createNotebook(subjectId: string, files: Buffer[]): Promise<string>
  queryNotebook(notebookId: string, query: string): Promise<ContentChunk[]>
  getNotebookStatus(notebookId: string): Promise<'pending'|'ready'|'error'>
}
```

### Quiz Generation Service (Claude API)
```typescript
interface QuizService {
  generateQuestions(chunks: ContentChunk[], options: QuizOptions): Promise<Question[]>
  gradeAnswer(question: Question, answer: string): Promise<GradingResult>
  generateExplanation(question: Question, userAnswer: string): Promise<string>
}
```

### SRS Service (SM-2 Algorithm)
```typescript
interface SRSService {
  getDueCards(userId: string, date: Date): Promise<SRSCard[]>
  updateCard(cardId: string, quality: number): Promise<SRSCard>
  scheduleNextReview(card: SRSCard, quality: number): SRSCard
}

// SM-2 quality mapping:
// 0 = Blackout, complete failure
// 1 = Wrong, but remembered after hint
// 2 = Wrong, easy to recall on seeing answer
// 3 = Correct with difficulty
// 4 = Correct with hesitation
// 5 = Perfect recall
```

### Scoring Service
```typescript
interface ScoringService {
  calculateSubjectScore(subjectId: string, userId: string): Promise<number>
  calculateExamReadiness(examDate: Date, subjects: Subject[]): Promise<number>
  getWeakPoints(userId: string, limit: number): Promise<WeakPoint[]>
}
```

## AI Prompt Architecture

All AI interactions are templated with:
1. **System prompt** — defines AI role and constraints
2. **Context block** — relevant content from NotebookLM
3. **Task block** — specific generation instruction
4. **Format block** — required JSON output schema

Prompts are versioned in `/packages/api/src/prompts/` and treated as code.

## Tech Stack Summary

| Layer | Technology |
|-------|-----------|
| Web frontend | React 18 + Vite, TypeScript, Tailwind CSS, shadcn/ui, Recharts, React Router v6, TanStack Query, Zustand |
| Mobile (option A) | React Native + Expo, TypeScript, NativeWind, Expo Router |
| Mobile (option B) | Flutter (Dart), Riverpod, Dio, GoRouter |
| Backend API | **NestJS**, TypeScript, class-validator, class-transformer |
| ORM | **TypeORM** (with NestJS decorators) |
| Database | PostgreSQL 16 |
| Cache / Queue | Redis + **@nestjs/bull** (BullMQ) |
| Auth | **@nestjs/jwt** + **@nestjs/passport**, bcrypt, Passport Local + JWT strategies |
| AI - ingestion | NotebookLM API |
| AI - quiz/grading | Anthropic Claude API (claude-sonnet-4-6) |
| File storage | S3-compatible (Supabase Storage or AWS S3) |
| Email | Resend |
| Push notifications | Firebase FCM (React Native + Flutter) |
| API docs | Swagger via **@nestjs/swagger** |
| Monorepo | Turborepo + pnpm |
| Deployment | Vercel (web), Railway (NestJS + DB), EAS / Play Store / App Store (mobile) |

## NestJS Module Pattern

Every feature follows the NestJS module pattern:

```typescript
// courses/courses.module.ts
@Module({
  imports: [TypeOrmModule.forFeature([Course, Subject])],
  controllers: [CoursesController],
  providers: [CoursesService],
  exports: [CoursesService],
})
export class CoursesModule {}

// courses/courses.controller.ts
@Controller('courses')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  @ApiOperation({ summary: 'List all courses for authenticated user' })
  findAll(@CurrentUser() user: User): Promise<Course[]> {
    return this.coursesService.findAll(user.id)
  }

  @Post()
  create(@Body() dto: CreateCourseDto, @CurrentUser() user: User): Promise<Course> {
    return this.coursesService.create(dto, user.id)
  }
}

// courses/dto/create-course.dto.ts
export class CreateCourseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string

  @IsString()
  @IsOptional()
  description?: string
}
```

## TypeORM Entity Pattern

```typescript
// database/entities/subject.entity.ts
@Entity('subjects')
export class Subject {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column()
  name: string

  @Column({ name: 'exam_date', nullable: true })
  examDate: Date | null

  @ManyToOne(() => Course, (course) => course.subjects, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course: Course

  @OneToMany(() => Material, (material) => material.subject)
  materials: Material[]

  @OneToMany(() => SRSCard, (card) => card.subject)
  srsCards: SRSCard[]

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
```

## BullMQ Job Pattern (NestJS)

```typescript
// jobs/daily-session.processor.ts
@Processor('daily-sessions')
export class DailySessionProcessor {
  constructor(private readonly srsService: SRSService) {}

  @Process('generate-daily-session')
  async handleGenerateDailySession(job: Job<{ userId: string }>) {
    const dueCards = await this.srsService.getDueCards(job.data.userId, new Date())
    // generate session from due cards...
  }
}

// jobs/jobs.module.ts — register the queue
@Module({
  imports: [
    BullModule.registerQueue({ name: 'daily-sessions' }),
  ],
  providers: [DailySessionProcessor],
})
export class JobsModule {}
```

## Environment Variables

```env
# NestJS API
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=medtrack
DATABASE_USER=postgres
DATABASE_PASSWORD=...
REDIS_URL=redis://localhost:6379
JWT_SECRET=...
JWT_REFRESH_SECRET=...
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# AI Services
NOTEBOOKLM_API_KEY=...
ANTHROPIC_API_KEY=...

# Storage
S3_BUCKET=...
S3_ACCESS_KEY=...
S3_SECRET_KEY=...
S3_ENDPOINT=...

# Email
RESEND_API_KEY=...

# Push (Firebase)
FIREBASE_PROJECT_ID=...
FIREBASE_PRIVATE_KEY=...
FIREBASE_CLIENT_EMAIL=...
```
