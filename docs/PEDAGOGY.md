# MedTrack AI — Pedagogic Framework

## Evidence-Based Learning Techniques

This document explains the learning science behind MedTrack AI's design decisions. Each technique is mapped to a specific feature.

---

## 1. Spaced Repetition System (SRS)

**Science:** The forgetting curve (Ebbinghaus, 1885) shows that memory decays exponentially over time. Reviewing information at strategically increasing intervals just before it is forgotten strengthens long-term retention dramatically more than massed practice ("cramming").

**Implementation:** SM-2 algorithm. Each topic has a review interval that starts at 1 day and grows (e.g., 1 → 6 → 15 → 35 days) based on recall quality. Failed recalls reset the interval.

**Feature:** The SRS Scheduler automatically queues due topics in each daily session. Students don't decide what to review — the algorithm decides optimally.

---

## 2. Active Recall

**Science:** The "testing effect" (Roediger & Karpicke, 2006) demonstrates that retrieving information from memory strengthens memory traces far more than re-reading the same material. "Practicing retrieval" is the single most effective study strategy.

**Implementation:** Every session is a quiz — never a passive review. Students must produce or select an answer before seeing the explanation. Re-reading source material is the feedback, not the study method.

**Feature:** All session types (daily, on-demand, exam night) are retrieval-based. No "review slides" or passive text mode.

---

## 3. Interleaving

**Science:** Blocking (studying one topic exhaustively then moving on) feels productive but produces weak retention. Interleaved practice (mixing topics in a session) forces the brain to discriminate between concepts, producing stronger, more flexible memory.

**Implementation:** Daily sessions mix questions from multiple subjects based on SRS due dates. A student reviewing Cardiology may also encounter a Pharmacology question in the same session.

**Feature:** The daily session generator pulls due cards from all subjects, not just one — producing naturally interleaved sessions.

---

## 4. Confidence Calibration (Metacognition)

**Science:** Students are notoriously poor at knowing what they know. Overconfidence bias leads them to under-study topics they think they know but actually don't. Explicitly tracking confidence vs. accuracy exposes this gap.

**Implementation:** After each answer, the student rates confidence (1–5). The system compares confidence to actual correctness. "High confidence + wrong" triggers an urgency flag and accelerates re-scheduling for that topic.

**Feature:** Confidence slider in the quiz UI. Weak-point list includes a "Danger" badge for high-confidence / low-accuracy topics — the most dangerous blind spots.

**Calibration scoring:**
```
quality = f(isCorrect, confidenceRating)
- Correct + high confidence (4-5) → quality 5 (perfect)
- Correct + low confidence (1-2) → quality 3 (hesitant)
- Wrong + low confidence (1-2) → quality 1 (reset, not punished hard)
- Wrong + high confidence (4-5) → quality 0 (heavy penalty, urgent re-review)
```

---

## 5. Feynman Technique (Explain-Back)

**Science:** If you cannot explain a concept simply, you don't truly understand it. Attempting to explain forces identification of gaps in understanding.

**Implementation:** Short-answer questions that ask the student to explain a mechanism, define a concept, or describe a clinical presentation in their own words. Claude API grades the response for completeness and accuracy, not exact wording.

**Feature:** Short-answer question type in sessions. AI feedback highlights which parts of the answer were correct, partially correct, or missing.

---

## 6. Retrieval Before Re-Study (Test-Enhanced Learning)

**Science:** Attempting to recall information before re-studying (even if you fail) produces better retention than studying first. The act of failed retrieval "primes" the memory system.

**Implementation:** If a student uploads new material, the system generates "cold" baseline quiz questions immediately — before the student has time to re-read. The results form the baseline score and also prime retention.

**Feature:** "Baseline Session" triggered automatically when material status changes to "ready". Scores start low but climb — showing real progress over time.

---

## 7. Exam Proximity Weighting

**Science:** Prioritization under time constraints should reflect opportunity cost. A topic with a low score and 2 days to exam is a much higher priority than the same low score with 3 months to exam.

**Implementation:** Exam readiness score and weak-point ranking both weight by proximity to exam date. The formula uses inverse log-scale so urgency rises sharply in the final week.

**Feature:** Danger Zone widget on the dashboard highlights subjects where (low score AND exam within 14 days).

---

## 8. Progress Visibility (Self-Determination Theory)

**Science:** Motivation is sustained by a sense of competence and progress. Visible, meaningful metrics create intrinsic motivation. Abstract goals ("study more") fail; concrete progress ("Cardiology: 61% → 74% this week") succeeds.

**Implementation:** Retention scores are recalculated after every session. The dashboard shows score trends (sparklines), streaks, and a heatmap calendar — turning studying into a measurable, trackable behavior loop.

**Feature:** Dashboard + Stats screen. Score trend animations on subject cards. Streak counter in profile.

---

## Score Interpretation Guide (for UI copy)

| Score Range | Label | Color | Student Guidance |
|-------------|-------|-------|-----------------|
| 0–39% | Critical | Red | Immediate focus needed |
| 40–59% | Needs Work | Orange | Regular daily sessions |
| 60–74% | Developing | Yellow | On track, keep going |
| 75–89% | Strong | Blue | Maintain with reviews |
| 90–100% | Mastered | Green | Shift focus elsewhere |
