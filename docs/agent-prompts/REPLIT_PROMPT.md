# MedTrack AI — Replit Agent Prompt

> Paste this entire prompt into Replit Agent to bootstrap or continue development.

---

## Project: MedTrack AI

Build a full-stack AI-powered medical exam preparation web app called **MedTrack AI**.

### What it does
Medical students upload their course notes and PDFs. The app uses AI to:
1. Process the materials and build a knowledge base per subject (via NotebookLM API)
2. Generate daily quiz sessions based on what the student needs to review most (spaced repetition)
3. Track retention scores per subject over time
4. Show a dashboard with exam readiness stats, weak points, and study heatmaps
5. Send a "Final Briefing" the night before each exam

Think of it as a Fitbit for medical knowledge — instead of steps, it tracks retention.

---

## Stack to use

- **Frontend**: React 18 + Vite, TypeScript, Tailwind CSS, shadcn/ui, React Router v6, TanStack Query, Zustand
- **Backend**: **NestJS** (Node.js framework), TypeScript, class-validator, Swagger — runs on port 3001
- **Database**: PostgreSQL with **TypeORM** (use NestJS entity decorators)
- **Auth**: @nestjs/jwt + @nestjs/passport (JWT strategy + Local strategy), bcrypt
- **AI**: Anthropic Claude API for quiz generation (`@anthropic-ai/sdk`)
- **AI**: NotebookLM API for material ingestion
- **Queue**: @nestjs/bull + BullMQ for scheduled daily jobs
- **Storage**: Supabase Storage or AWS S3 for PDFs
- **Mobile**: React Native + Expo (primary) or Flutter (alternative)

---

## Database Entities (TypeORM — NestJS style)

```typescript
// user.entity.ts
@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string
  @Column({ unique: true }) email: string
  @Column({ name: 'password_hash' }) passwordHash: string
  @Column() name: string
  @Column({ nullable: true }) school: string
  @Column({ default: 'UTC' }) timezone: string
  @OneToMany(() => Course, (c) => c.user) courses: Course[]
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date
}

// course.entity.ts
@Entity('courses')
export class Course {
  @PrimaryGeneratedColumn('uuid') id: string
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'user_id' }) user: User
  @Column() name: string
  @Column({ nullable: true }) description: string
  @OneToMany(() => Subject, (s) => s.course) subjects: Subject[]
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date
}

// subject.entity.ts
@Entity('subjects')
export class Subject {
  @PrimaryGeneratedColumn('uuid') id: string
  @ManyToOne(() => Course, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'course_id' }) course: Course
  @Column() name: string
  @Column({ name: 'exam_date', nullable: true }) examDate: Date
  @OneToMany(() => Material, (m) => m.subject) materials: Material[]
  @OneToMany(() => SRSCard, (c) => c.subject) srsCards: SRSCard[]
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date
}

// material.entity.ts
@Entity('materials')
export class Material {
  @PrimaryGeneratedColumn('uuid') id: string
  @ManyToOne(() => Subject, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'subject_id' }) subject: Subject
  @Column({ name: 'file_name' }) fileName: string
  @Column({ name: 'file_url' }) fileUrl: string
  @Column({ name: 'notebook_lm_id', nullable: true }) notebookLmId: string
  @Column({ default: 'pending' }) status: string // pending|processing|ready|error
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date
}

// srs-card.entity.ts
@Entity('srs_cards')
export class SRSCard {
  @PrimaryGeneratedColumn('uuid') id: string
  @ManyToOne(() => Subject, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'subject_id' }) subject: Subject
  @Column() topic: string
  @Column({ name: 'easiness_factor', type: 'float', default: 2.5 }) easinessFactor: number
  @Column({ name: 'interval_days', default: 1 }) intervalDays: number
  @Column({ name: 'next_review_date', type: 'timestamp' }) nextReviewDate: Date
  @Column({ default: 0 }) repetitions: number
}
```

---

## Pages to Build

### `/` — Landing page
- Hero: "Know exactly what you know. Ace your exams."
- Features section, CTA to sign up

### `/dashboard` — Main dashboard (protected)
- Exam readiness gauges per upcoming exam
- Subject cards with current retention score (0-100%) and trend arrow
- "Start Today's Session" button
- Weak points list (top 5 subjects with low scores)

### `/courses` — Course manager
- List of courses → click to see subjects
- Add course, add subject, set exam date

### `/courses/[courseId]/subjects/[subjectId]` — Subject detail
- Upload materials (PDF/text) → show processing status
- Score history chart (last 30 days)
- Session history list

### `/session/[sessionId]` — Quiz session
- Full-screen question card
- Progress bar (question X of Y)
- For MCQ: 4 answer buttons
- After answer: show correct answer + explanation + source
- Confidence slider (1-5) after each question
- Session complete screen with score + "View breakdown"

### `/exam-night/[subjectId]` — Final briefing
- Readiness score gauge
- Top 10 weak topics list
- "Start Final Review" → 20-question session focused on weak topics

---

## NestJS API Routes to Build

```
# Auth (AuthModule)
POST   /auth/register            # Register, returns JWT
POST   /auth/login               # Login, returns JWT + refresh token
POST   /auth/refresh             # Refresh access token

# Courses (CoursesModule) — all protected by JwtAuthGuard
GET    /courses                  # List user's courses
POST   /courses                  # Create course
DELETE /courses/:id              # Delete course

# Subjects (SubjectsModule)
GET    /courses/:courseId/subjects      # List subjects
POST   /courses/:courseId/subjects      # Create subject
PATCH  /subjects/:id                    # Update exam date etc.

# Materials (MaterialsModule)
POST   /subjects/:subjectId/materials   # Upload file → S3 → trigger NotebookLM
GET    /materials/:id/status            # Poll ingestion status

# Sessions (SessionsModule)
POST   /sessions                        # Start new quiz session
GET    /sessions/:id                    # Get session with questions
POST   /sessions/:id/answer             # Submit answer for a question
POST   /sessions/:id/complete           # Mark complete, recalculate score

# Analytics (AnalyticsModule)
GET    /analytics/dashboard             # Readiness scores, weak points, streaks
GET    /analytics/subjects/:id/history  # Score history for subject
```

---

## AI Prompt for Quiz Generation

When generating quiz questions, call the Claude API like this:

```typescript
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

async function generateQuestions(subjectName: string, contentChunks: string[], count: number) {
  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4096,
    messages: [{
      role: 'user',
      content: `You are a medical education expert. Based on the following source material about "${subjectName}", generate ${count} multiple choice questions.

SOURCE MATERIAL:
${contentChunks.join('\n\n')}

Return a JSON array with this exact structure:
[{
  "question": "Question text here",
  "options": ["A. option", "B. option", "C. option", "D. option"],
  "correctAnswer": "A",
  "explanation": "Why this is correct",
  "sourceReference": "Brief quote from source material",
  "difficulty": 1
}]

Only return valid JSON, no other text.`
    }]
  })

  return JSON.parse(response.content[0].text)
}
```

---

## SM-2 Spaced Repetition (implement this utility)

```typescript
// lib/srs.ts
export function updateSRSCard(card: SRSCard, quality: number) {
  // quality 0-5: 0=blackout, 3=correct with difficulty, 5=perfect
  if (quality < 3) {
    return { intervalDays: 1, repetitions: 0, easinessFactor: card.easinessFactor }
  }
  const ef = Math.max(1.3, card.easinessFactor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
  const interval = card.repetitions === 0 ? 1 : card.repetitions === 1 ? 6 : Math.round(card.intervalDays * ef)
  return {
    intervalDays: interval,
    repetitions: card.repetitions + 1,
    easinessFactor: ef,
    nextReviewDate: new Date(Date.now() + interval * 86400000)
  }
}
```

---

## Environment Variables Needed

```
# NestJS API
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=medtrack
DATABASE_USER=postgres
DATABASE_PASSWORD=
REDIS_URL=redis://localhost:6379
JWT_SECRET=
JWT_REFRESH_SECRET=
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# AI
ANTHROPIC_API_KEY=
NOTEBOOKLM_API_KEY=

# Storage
S3_BUCKET=
S3_ACCESS_KEY=
S3_SECRET_KEY=
S3_ENDPOINT=

# Email
RESEND_API_KEY=
```

---

## Start Here

1. Initialize NestJS project (`nest new api`) with TypeScript
2. Initialize React + Vite project (`npm create vite@latest web -- --template react-ts`)
3. Set up TypeORM with PostgreSQL in NestJS
4. Implement AuthModule (register, login, JWT guards)
5. Implement CoursesModule and SubjectsModule with CRUD
6. Build React dashboard layout with shadcn/ui and React Router
7. Implement file upload (MaterialsModule) and NotebookLM ingestion
8. Implement SessionsModule (quiz generation via Claude API)
9. Implement SRS scheduling and retention scoring

Build in order, test each feature before moving to the next.
