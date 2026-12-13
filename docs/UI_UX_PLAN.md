# MedTrack AI — UI/UX Design Plan

## Design Philosophy

**Data-rich, anxiety-reducing.** Medical students live with high cognitive load and exam stress. The UI must be dense enough to be useful at a glance, but calm enough to not add to anxiety. Every screen answers one clear question.

---

## Design System

### Colors

```css
/* Primary palette */
--color-bg:          #0F172A;   /* Deep navy — primary background */
--color-surface:     #1E293B;   /* Slate — card backgrounds */
--color-border:      #334155;   /* Subtle borders */
--color-accent:      #3B82F6;   /* Electric blue — CTAs, highlights */
--color-success:     #10B981;   /* Medical green — good scores */
--color-warning:     #F59E0B;   /* Amber — medium scores */
--color-danger:      #EF4444;   /* Red — low scores, danger zones */
--color-text:        #F8FAFC;   /* Near-white text */
--color-muted:       #94A3B8;   /* Secondary text */

/* Score color scale */
--score-critical:    #EF4444;   /* 0-39% */
--score-needs-work:  #F97316;   /* 40-59% */
--score-developing:  #EAB308;   /* 60-74% */
--score-strong:      #3B82F6;   /* 75-89% */
--score-mastered:    #10B981;   /* 90-100% */
```

### Typography

```css
--font-heading:  'Sora', sans-serif;    /* Numbers, titles */
--font-body:     'Inter', sans-serif;   /* Body text, labels */
--font-mono:     'JetBrains Mono';      /* Score numbers, %  */
```

### Spacing & Radius

- Border radius: 12px (cards), 8px (buttons), 999px (pills/badges)
- Card shadow: `0 1px 3px rgba(0,0,0,0.4), 0 4px 16px rgba(0,0,0,0.2)`

---

## Screen Inventory

### Web App

#### 1. Landing Page (`/`)
- **Goal:** Convert visitors to signups
- **Above fold:** Headline + animated "study fingerprint" dashboard preview
- **Sections:** How it works (3 steps), Pedagogy badges, Social proof, Pricing
- **CTA:** "Start for free" → signup

#### 2. Onboarding Wizard (`/onboarding`)
- **Step 1:** "What are you studying?" — exam type selector (USMLE / ECN / Custom)
- **Step 2:** Create first course + subjects
- **Step 3:** Upload first material (drag & drop PDF)
- **Step 4:** Set exam date → "Your first session will be ready when processing completes"
- Progress bar at top, skip option on each step

#### 3. Dashboard (`/dashboard`) — PRIMARY SCREEN
```
┌─────────────────────────────────────────────────────────┐
│  Good morning, Ahmed   [Streak: 🔥 7 days]              │
├──────────────────────────┬──────────────────────────────┤
│  EXAM READINESS          │  TODAY'S SESSION              │
│                          │                               │
│  USMLE Step 1            │  [Start Session →]            │
│  ████████░░ 67%          │  12 questions • ~18 min       │
│  Exam in 28 days         │  Subjects: Cardio, Pharma     │
├──────────────────────────┴──────────────────────────────┤
│  SUBJECTS                                               │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐       │
│  │ Cardiology  │ │Pharmacology │ │  Anatomy    │       │
│  │ ████░░ 71%  │ │ ███░░░ 58% ↑│ │ ██████ 85% │       │
│  │ ↑+4 this wk │ │ Due: 3 cards│ │ Mastered ✓ │       │
│  └─────────────┘ └─────────────┘ └─────────────┘       │
├─────────────────────────────────────────────────────────┤
│  ⚠️ DANGER ZONES  (low score + exam approaching)        │
│  1. Pharmacology → Drug Interactions      52% • 28d    │
│  2. Cardiology → Heart Failure Mgmt       48% • 28d    │
│  3. Biochemistry → Lipid Metabolism       41% • 35d    │
└─────────────────────────────────────────────────────────┘
```

#### 4. Quiz Session (`/session/[id]`)
```
┌─────────────────────────────────────────────────────────┐
│  [Cardiology]  Question 4 of 12   ████████░░░░  (33%)  │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  A 58-year-old man presents with progressive dyspnea   │
│  on exertion and bilateral ankle edema. Echo shows EF  │
│  of 35%. Which medication has proven mortality benefit? │
│                                                         │
│  ┌──────────────────────────────────────────────────┐  │
│  │ A  Furosemide                                    │  │
│  │ B  Carvedilol ✓ (selected)                       │  │
│  │ C  Digoxin                                       │  │
│  │ D  Spironolactone                                │  │
│  └──────────────────────────────────────────────────┘  │
│                                                         │
│  How confident were you?                                │
│  ○ ○ ○ ● ○   4 / 5                                     │
│                                                         │
│                             [Submit Answer →]           │
└─────────────────────────────────────────────────────────┘
```

After answer (feedback state):
```
│  ✓ Correct!                                             │
│                                                         │
│  Beta-blockers (carvedilol, metoprolol succinate) are  │
│  proven to reduce mortality in HFrEF. Furosemide       │
│  relieves symptoms only. Digoxin reduces               │
│  hospitalizations but not mortality...                  │
│                                                         │
│  Source: "Beta-blockers inhibit sympathetic activation │
│  and reduce cardiac remodeling..."                      │
│                                                         │
│                             [Next Question →]           │
```

#### 5. Analytics (`/analytics`)
- Heatmap calendar (GitHub-style, score-colored)
- Per-subject retention trend lines (Recharts LineChart)
- Forgetting curve visualization (actual vs. projected)
- Session history table

#### 6. Exam Night Briefing (`/exam-night/[subjectId]`)
```
┌─────────────────────────────────────────────────────────┐
│  📋 FINAL BRIEFING — USMLE Step 1                       │
│  Exam in: 18 hours                                      │
├─────────────────────────────────────────────────────────┤
│  Overall Readiness: ████████░░ 74%                      │
│                                                         │
│  STRENGTHS (>80%)                    WEAKNESSES (<60%)  │
│  ✓ Anatomy          88%              ⚠ Immunology  52%  │
│  ✓ Physiology       82%              ⚠ Biochem     49%  │
│  ✓ Cardiology       80%              ⚠ Micro       44%  │
├─────────────────────────────────────────────────────────┤
│  TOP 10 TOPICS TO REVIEW TONIGHT                        │
│  1. Complement System pathway              [Immunology] │
│  2. Purine synthesis / salvage pathway    [Biochemistry]│
│  3. Gram-negative cell wall components   [Microbiology] │
│  ...                                                    │
├─────────────────────────────────────────────────────────┤
│           [Start 20-Question Final Review]              │
│                [Export as PDF]                          │
└─────────────────────────────────────────────────────────┘
```

---

### Mobile App (React Native / Expo)

#### Navigation: Bottom Tab Bar
- **Home** (dashboard gauge + CTA)
- **Session** (start/continue active session)
- **Courses** (course list → subject detail)
- **Stats** (heatmap, trends)
- **Profile** (settings, exam dates, streak)

#### Mobile-specific UX
- Swipe left/right to navigate questions in a session
- Haptic feedback on correct/incorrect answer
- Compact subject cards (score ring, subject name, due count)
- Offline mode: cache the current session locally, sync on reconnect
- Quick session mode: 5 questions, ~8 min for study-on-the-go

---

## Component Library (shadcn/ui based)

| Component | Purpose |
|-----------|---------|
| `<ReadinessGauge />` | Circular progress gauge, score + label |
| `<SubjectCard />` | Score ring + sparkline + due count |
| `<QuestionCard />` | Full-screen question with options |
| `<ConfidenceSlider />` | 1–5 star/dot confidence rating |
| `<WeakPointList />` | Ranked list with urgency badges |
| `<ScoreHeatmap />` | Calendar heatmap (react-calendar-heatmap) |
| `<RetentionChart />` | Line chart per subject over time |
| `<ExamCountdown />` | Days remaining badge on subject cards |
| `<DangerZoneBadge />` | Red pill: "⚠ 3 topics at risk" |
| `<SessionSummary />` | Post-session score breakdown |

---

## Accessibility & Localization

- All interactive elements keyboard-navigable
- Color is never the sole indicator (always paired with icon/text)
- Score labels always shown alongside color (not color-only gauges)
- RTL layout support planned for v2 (Arabic medical schools)
- French language support for ECN students (French medical board)
