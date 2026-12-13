import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../store/auth'
import api from '../api/client'
import {
  Play, Plus, FileText, Mic, ChevronRight,
  TrendingUp, TrendingDown, Target, Zap,
} from 'lucide-react'
import { format } from 'date-fns'
import { fr, enUS } from 'date-fns/locale'
import { Button, Card, Badge, ScoreChip, ScoreRing, ProgressBar } from '../components/ui'

export default function Dashboard() {
  const user = useAuthStore((s) => s.user)
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'fr' ? fr : enUS
  const navigate = useNavigate()

  const { data: dashboard, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/analytics/dashboard').then((r) => r.data),
  })

  if (isLoading) {
    return (
      <div style={{ padding: 32 }}>
        <div className="animate-pulse" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ height: 32, background: '#e5e7eb', borderRadius: 12, width: '33%' }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1.7fr 1fr', gap: 20 }}>
            <div style={{ height: 200, background: '#e5e7eb', borderRadius: 16 }} />
            <div style={{ height: 200, background: '#e5e7eb', borderRadius: 16 }} />
          </div>
          <div style={{ height: 240, background: '#e5e7eb', borderRadius: 16 }} />
        </div>
      </div>
    )
  }

  const d = dashboard || { examReadiness: 0, subjectCards: [], weakPoints: [], streakDays: 0, recentSessions: [] }

  const h = new Date().getHours()
  const greeting = h < 12 ? t('dashboard.goodMorning') : h < 18 ? t('dashboard.goodAfternoon') : t('dashboard.goodEvening')

  const sevenDayAccuracy: number = d?.sevenDayAccuracy != null
    ? d.sevenDayAccuracy
    : Math.round(
        (d?.subjectCards ?? []).reduce((a: number, s: any) => a + s.score, 0) /
        ((d?.subjectCards?.length || 1))
      )

  const topicsMastered: number = (d?.subjectCards ?? []).filter((s: any) => s.score >= 70).length
  const questionsAnswered: number = d?.recentSessions?.length ?? 0
  const weakSubjectsCount: number = (d?.subjectCards ?? []).filter((s: any) => s.score < 70).length

  return (
    <div style={{ padding: 32, maxWidth: 1100, margin: '0 auto' }}>

      {/* ── Header ─────────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 4 }}>
            {format(new Date(), 'EEEE, d MMMM yyyy', { locale })}
          </div>
          <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 28, letterSpacing: '-0.015em', color: 'var(--fg-0)', margin: '0 0 6px' }}>
            {greeting}, <span style={{ color: 'var(--brand-600)' }}>{user?.name?.split(' ')[0]}</span>{' '}
            <span style={{ display: 'inline-block', transform: 'translateY(-2px)' }}>👋</span>
          </h2>
          <div style={{ fontSize: 14, color: 'var(--fg-2)' }}>
            {t('dashboard.youreOn')} <b style={{ color: '#c2410c' }}>{d?.streakDays ?? 0}{t('dashboard.dayStreakShort')}</b>. {weakSubjectsCount} {t('dashboard.subjectsNeedAttention')}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
          <Button variant="secondary" size="md" icon={<Plus size={16} />} onClick={() => navigate('/courses')}>
            {t('dashboard.addNotes')}
          </Button>
          <Button variant="primary" size="md" icon={<Play size={16} />} onClick={() => navigate('/courses')}>
            {t('dashboard.startSession')}
          </Button>
        </div>
      </div>

      {/* ── Hero row: gauge-led (1.7fr / 1fr) ─────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.7fr 1fr', gap: 20, marginBottom: 24 }}>

        {/* Left hero card */}
        <Card padding={32} style={{ background: 'linear-gradient(135deg, #eff6ff 0%, #fff 60%)' }}>
          {/* Eyebrow */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--brand-600)', textTransform: 'uppercase', letterSpacing: '.08em' }}>
              {t('dashboard.examReadiness')}
            </div>
            <Badge tone="brand">
              {d?.streakDays ?? 0} {t('dashboard.dayStreak')}
            </Badge>
          </div>

          {/* Ring + stats micro row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
            <ScoreRing score={d?.examReadiness ?? 0} size={160} label={t('dashboard.examReadiness')} />

            <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
              {/* Questions answered */}
              <div>
                <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 24, lineHeight: 1, color: 'var(--fg-0)' }}>
                  {questionsAnswered}
                </div>
                <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 4 }}>
                  {t('dashboard.questionsAnswered')}
                </div>
              </div>

              {/* 7-day accuracy */}
              <div>
                <div style={{
                  fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 24, lineHeight: 1,
                  color: sevenDayAccuracy > 0 ? 'var(--success-600)' : 'var(--fg-0)',
                }}>
                  {sevenDayAccuracy}%
                </div>
                <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 4 }}>
                  {t('dashboard.sevenDayAccuracy')}
                </div>
              </div>

              {/* Topics mastered */}
              <div>
                <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 24, lineHeight: 1, color: 'var(--fg-0)' }}>
                  {topicsMastered}
                </div>
                <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 4 }}>
                  {t('dashboard.topicsMastered')}
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Right card — Today's plan */}
        <TodayPlanCard navigate={navigate} t={t} />
      </div>

      {/* ── Subjects section ────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 18, margin: 0, color: 'var(--fg-0)' }}>
          {t('dashboard.yourSubjects')}
        </h2>
        <button
          onClick={() => navigate('/courses')}
          style={{ fontSize: 13, color: 'var(--brand-600)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
        >
          {t('dashboard.viewAll')}
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 28 }}>
        {(d?.subjectCards ?? []).map((s: any) => (
          <SubjectRow key={s.subjectId} subject={s} navigate={navigate} />
        ))}
        {(d?.subjectCards ?? []).length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--fg-3)', fontSize: 14 }}>
            {t('dashboard.noSubjects')}
          </div>
        )}
      </div>

      {/* ── Weak topics section ─────────────────────────────────── */}
      <WeakTopicsCard weakPoints={d?.weakPoints ?? []} navigate={navigate} t={t} />

    </div>
  )
}

/* ─── Today's Plan sub-component ──────────────────────────────── */

function TodayPlanCard({ navigate, t }: { navigate: ReturnType<typeof useNavigate>; t: (k: string) => string }) {
  const rows = [
    {
      icon: <Play size={16} />,
      tint: '#eff6ff',
      fg: 'var(--brand-700)',
      title: t('dashboard.dailyQuiz'),
      sub: '12 questions · ~15 min',
      action: () => navigate('/courses'),
    },
    {
      icon: <Mic size={16} />,
      tint: 'var(--accent-purple-50)',
      fg: 'var(--accent-purple-700)',
      title: 'Recite',
      sub: 'Review a weak topic aloud',
      action: () => navigate('/courses'),
    },
    {
      icon: <FileText size={16} />,
      tint: 'var(--surface-1)',
      fg: 'var(--fg-1)',
      title: 'Upload notes',
      sub: 'Add study material',
      action: () => navigate('/courses'),
    },
  ]

  return (
    <Card padding={22}>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 12 }}>
        {t('dashboard.todayPlan')}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {rows.map((row, i) => (
          <PlanRow key={i} row={row} />
        ))}
      </div>
    </Card>
  )
}

function PlanRow({ row }: { row: { icon: React.ReactNode; tint: string; fg: string; title: string; sub: string; action: () => void } }) {
  const [hover, setHover] = useState(false)
  return (
    <div
      onClick={row.action}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: 10,
        borderRadius: 10, cursor: 'pointer', transition: 'background .15s',
        background: hover ? 'var(--bg-0)' : 'transparent',
      }}
    >
      <div style={{
        width: 36, height: 36, borderRadius: 10, flexShrink: 0,
        background: row.tint, color: row.fg,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {row.icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--fg-0)' }}>{row.title}</div>
        <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 1 }}>{row.sub}</div>
      </div>
      <ChevronRight size={16} color="var(--fg-4, #9ca3af)" />
    </div>
  )
}

/* ─── Subject row sub-component ───────────────────────────────── */

function SubjectRow({ subject, navigate }: { subject: any; navigate: ReturnType<typeof useNavigate> }) {
  const [hover, setHover] = useState(false)

  return (
    <div
      onClick={() => navigate(`/subjects/${subject.subjectId}`)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr auto auto auto auto',
        alignItems: 'center',
        gap: 18,
        padding: '16px 20px',
        border: `1px solid ${hover ? 'var(--brand-300)' : 'var(--border-1)'}`,
        borderRadius: 14,
        background: 'var(--surface-1, #fff)',
        cursor: 'pointer',
        transition: 'border-color .15s, box-shadow .15s',
        boxShadow: hover ? '0 2px 8px rgba(16,24,40,.06)' : 'none',
      }}
    >
      {/* Name + course + progress */}
      <div>
        <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--fg-0)' }}>{subject.subjectName}</div>
        <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 3 }}>
          {subject.courseName}
          {subject.weakTopicsCount != null && ` · ${subject.weakTopicsCount} weak topic${subject.weakTopicsCount === 1 ? '' : 's'}`}
        </div>
        <div style={{ marginTop: 10, width: 280 }}>
          <ProgressBar value={subject.score} tone="score" />
        </div>
      </div>

      {/* Delta badge */}
      <span style={{
        fontSize: 12, fontWeight: 600,
        color: (subject.trend ?? 0) >= 0 ? 'var(--success-600)' : 'var(--danger-600)',
        display: 'inline-flex', alignItems: 'center', gap: 3,
      }}>
        {(subject.trend ?? 0) >= 0
          ? <TrendingUp size={13} />
          : <TrendingDown size={13} />}
        {(subject.trend ?? 0) >= 0 ? '+' : ''}{subject.trend ?? 0}
      </span>

      <ScoreChip score={subject.score} />
      <ChevronRight size={16} color="var(--fg-4, #9ca3af)" />
    </div>
  )
}

/* ─── Weak topics card sub-component ──────────────────────────── */

function WeakTopicsCard({
  weakPoints,
  navigate,
  t,
}: {
  weakPoints: any[]
  navigate: ReturnType<typeof useNavigate>
  t: (k: string) => string
}) {
  return (
    <Card padding={24}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 9,
            background: '#fef2f2', color: 'var(--danger-600)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Target size={16} />
          </div>
          <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 16, margin: 0, color: 'var(--fg-0)' }}>
            {t('dashboard.weakTopicsTitle')}
          </h3>
        </div>
        <Badge tone="danger">
          {weakPoints.length} {t('dashboard.atRisk')}
        </Badge>
      </div>

      {/* Grid or empty state */}
      {weakPoints.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--fg-3)', fontSize: 14 }}>
          {t('dashboard.noWeakPoints')}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {weakPoints.map((w: any, i: number) => (
            <WeakTopicCell key={w.subjectId ?? i} topic={w} navigate={navigate} t={t} />
          ))}
        </div>
      )}
    </Card>
  )
}

function WeakTopicCell({
  topic,
  navigate,
  t,
}: {
  topic: any
  navigate: ReturnType<typeof useNavigate>
  t: (k: string) => string
}) {
  return (
    <div style={{
      padding: 16,
      border: '1px solid var(--border-1)',
      borderRadius: 14,
      background: 'var(--bg-app)',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6, gap: 10 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg-0)', lineHeight: 1.35 }}>
          {topic.subjectName ?? topic.topicName}
        </div>
        <ScoreChip score={topic.score} size="sm" />
      </div>
      <div style={{ fontSize: 12, color: 'var(--fg-3)', marginBottom: 14 }}>
        {topic.courseName ?? topic.subjectName}
      </div>
      <Button
        variant="secondary"
        size="sm"
        icon={<Zap size={13} />}
        onClick={() => navigate(`/subjects/${topic.subjectId}`)}
      >
        {t('dashboard.drillNow')}
      </Button>
    </div>
  )
}
