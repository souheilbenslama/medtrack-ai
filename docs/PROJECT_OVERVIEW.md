# MedTrack AI — Project Overview

## Vision

MedTrack AI is an AI-powered study tracker for medical students that transforms how they prepare for exams. Inspired by the intuitive feedback loops of calorie trackers and step counters, MedTrack AI gives students a clear, data-driven picture of their exam readiness — course by course, subject by subject — so they can prioritize intelligently and arrive at exam night with confidence, not guesswork.

## The Problem

Medical students face:
- Enormous volumes of content across many subjects simultaneously
- No reliable way to measure true retention (not just "I read it")
- Poor visibility into which topics are actually at risk on exam day
- Study sessions that feel productive but leave dangerous blind spots
- Burnout from unfocused, inefficient review

## The Solution

MedTrack AI ingests a student's course materials via the NotebookLM API, then runs a continuous, scheduled cycle of AI-generated evaluations. Each session measures retention per course and subject, feeds results into a spaced repetition engine, and surfaces a living dashboard that answers the only question that matters the night before an exam:

> "Where exactly am I weak, and what should I review right now?"

## Core Pillars

| Pillar | Description |
|--------|-------------|
| **Ingest** | Upload PDF/notes → NotebookLM API processes and indexes them |
| **Evaluate** | Scheduled AI quizzes using active recall and clinical case formats |
| **Track** | Per-subject retention scores updated after every session |
| **Prioritize** | Smart recommendations driven by spaced repetition and weak-point detection |
| **Visualize** | Exam-readiness dashboard — the "study fingerprint" |

## Pedagogic Foundation

The platform is built on evidence-based learning science:

- **Spaced Repetition (SRS)** — SM-2 algorithm schedules reviews at optimal intervals
- **Active Recall** — Questions before re-reading, not after
- **Interleaving** — Mixes subjects to strengthen discrimination
- **Feynman Technique** — "Explain it simply" prompts to detect gaps
- **Metacognition** — Students rate confidence; system corrects for overconfidence bias

## Target User

Medical students at any stage (preclinical / clinical / residency prep) preparing for:
- Course block exams
- USMLE Step 1 / Step 2 CK / Step 3
- National board exams (ENMU, ECN, etc.)
- Internal specialty exams

## Product Format

- **Web App** (primary) — React + Vite SPA, full-featured dashboard
- **Mobile App** — React Native (Expo) or Flutter, quick quiz sessions on the go
- Shared NestJS backend, single API for all clients

## AI Stack

| Role | Service |
|------|---------|
| Course ingestion & semantic Q&A | NotebookLM API |
| Quiz generation & explanation | Claude API (claude-sonnet-4-6) |
| Spaced repetition scheduling | Custom SRS engine (SM-2) |
| Weak-point analysis | LLM + analytics pipeline |

## Success Metrics

- Retention score improvement over time (measurable)
- Exam score correlation with MedTrack readiness score
- Daily active usage rate
- Session completion rate (quiz finish vs abandon)
- Student-reported exam confidence vs. anxiety
