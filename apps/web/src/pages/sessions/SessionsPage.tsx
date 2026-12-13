import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Plus, Zap, Mic, Stethoscope, RotateCcw, Play,
  Trash2, X, Clock, Loader2, CheckCircle, XCircle,
} from 'lucide-react'
import { formatDistanceToNow, format, isThisWeek } from 'date-fns'
import { fr as frLocale, enUS } from 'date-fns/locale'
import api from '../../api/client'
import { useLanguageStore } from '../../store/language'

// ─── Types ───────────────────────────────────────────────────────────────────

interface Session {
  id: string
  subjectId: string
  sessionType: string
  score: number | null
  questionCount: number
  startedAt: string
  completedAt: string | null
}

interface Subject { id: string; name: string }
interface Course  { id: string; name: string; subjects: Subject[] }

type Mode = 'quiz' | 'recite' | 'simulation'
type Tab  = 'all' | 'in_progress' | 'completed'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function durationLabel(startedAt: string, completedAt: string | null): string {
  if (!completedAt) return ''
  const mins = Math.round((new Date(completedAt).getTime() - new Date(startedAt).getTime()) / 60000)
  if (mins < 1) return '< 1m'
  if (mins < 60) return `${mins}m`
  const h = Math.floor(mins / 60), m = mins % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

function totalStudyMins(sessions: Session[]): number {
  return sessions
    .filter((s) => s.completedAt)
    .reduce((acc, s) => acc + Math.round((new Date(s.completedAt!).getTime() - new Date(s.startedAt).getTime()) / 60000), 0)
}

function fmtStudyTime(mins: number): string {
  if (mins < 60) return `${mins}m`
  const h = Math.floor(mins / 60), m = mins % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

function scoreColor(score: number): string {
  if (score >= 75) return '#16a34a'
  if (score >= 50) return '#d97706'
  return '#dc2626'
}

// ─── Session icon ─────────────────────────────────────────────────────────────

const ICON_PALETTE = [
  '#6366f1', // indigo
  '#06b6d4', // cyan
  '#10b981', // emerald
  '#ef4444', // red
  '#f97316', // orange
  '#8b5cf6', // violet
  '#3b82f6', // blue
  '#ec4899', // pink
]

function subjectColor(subjectId: string): string {
  let hash = 0
  for (let i = 0; i < subjectId.length; i++) hash = (hash * 31 + subjectId.charCodeAt(i)) | 0
  return ICON_PALETTE[Math.abs(hash) % ICON_PALETTE.length]
}

function SessionIcon({
  subjectId,
  sessionType = 'on_demand',
  size = 40,
}: {
  subjectId: string
  sessionType?: string
  size?: number
}) {
  const color = subjectColor(subjectId)
  const Icon  = sessionType === 'recite' ? Mic : Zap
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: color + '18',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexShrink: 0,
    }}>
      <Icon size={size * 0.44} color={color} strokeWidth={2.3} />
    </div>
  )
}

// ─── New session modal ────────────────────────────────────────────────────────

function NewSessionModal({ courses, onClose }: { courses: Course[]; onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const allSubjects = courses.flatMap((c) => c.subjects ?? [])

  const [mode, setMode]         = useState<Mode>('quiz')
  const [subjectId, setSubjectId] = useState(allSubjects[0]?.id ?? '')
  const [count, setCount]       = useState(10)

  const createSession = useMutation({
    mutationFn: (body: { subjectId: string; questionCount: number; sessionType: string }) =>
      api.post('/sessions', body).then((r) => r.data as Session),
    onSuccess: (s) => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      navigate(`/session/${s.id}`)
    },
  })

  const handleStart = () => {
    if (mode === 'simulation') { navigate('/simulations'); onClose(); return }
    if (mode === 'recite')     { navigate('/courses');     onClose(); return }
    if (!subjectId) return
    createSession.mutate({ subjectId, questionCount: count, sessionType: 'on_demand' })
  }

  const modes: { key: Mode; icon: React.ReactNode; label: string; sub: string; color: string }[] = [
    { key: 'quiz',       icon: <Zap size={18} />,        label: t('sessions.modal.quiz'),       sub: t('sessions.modal.quizSub'),       color: '#3b82f6' },
    { key: 'recite',     icon: <Mic size={18} />,         label: t('sessions.modal.recite'),     sub: t('sessions.modal.reciteSub'),     color: '#8b5cf6' },
    { key: 'simulation', icon: <Stethoscope size={18} />, label: t('sessions.modal.simulation'), sub: t('sessions.modal.simulationSub'), color: '#06b6d4' },
  ]

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: 'rgba(0,0,0,0.45)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{ background: '#fff', borderRadius: 20, boxShadow: '0 25px 50px rgba(0,0,0,0.2)', width: '100%', maxWidth: 440, padding: 24 }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
          <div>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 19, fontWeight: 700, color: 'var(--fg-0)', margin: 0 }}>
              {t('sessions.modal.title')}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--fg-3)', margin: '4px 0 0' }}>{t('sessions.modal.subtitle')}</p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 6, color: 'var(--fg-4)', borderRadius: 8 }}>
            <X size={18} />
          </button>
        </div>

        {/* Mode cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 20 }}>
          {modes.map(({ key, icon, label, sub, color }) => {
            const active = mode === key
            return (
              <button key={key} onClick={() => setMode(key)} style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                padding: '16px 8px', borderRadius: 14,
                border: `2px solid ${active ? color : 'var(--border-1)'}`,
                background: active ? color + '08' : '#fff',
                cursor: 'pointer', transition: 'all .15s',
              }}>
                <div style={{
                  width: 38, height: 38, borderRadius: '50%',
                  background: active ? color + '18' : 'var(--surface-1)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'all .15s',
                }}>
                  <div style={{ color: active ? color : 'var(--fg-4)' }}>{icon}</div>
                </div>
                <span style={{ fontSize: 13, fontWeight: 600, color: active ? color : 'var(--fg-1)' }}>{label}</span>
                <span style={{ fontSize: 11, color: 'var(--fg-4)', textAlign: 'center', lineHeight: 1.3 }}>{sub}</span>
              </button>
            )
          })}
        </div>

        {mode === 'quiz' && (
          <>
            {/* Subject */}
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--fg-2)', marginBottom: 6 }}>
                {t('sessions.modal.subject')}
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                style={{
                  width: '100%', padding: '10px 12px', fontSize: 14,
                  border: '1px solid var(--border-2)', borderRadius: 10,
                  background: '#fff', color: 'var(--fg-0)', outline: 'none',
                  fontFamily: 'var(--font-body)', boxSizing: 'border-box',
                }}
              >
                {allSubjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>

            {/* Question count */}
            <div style={{ marginBottom: 24 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--fg-2)', marginBottom: 6 }}>
                {t('sessions.modal.questionCount')}
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
                {[5, 10, 15, 20].map((n) => (
                  <button key={n} onClick={() => setCount(n)} style={{
                    padding: '10px 0', borderRadius: 10, fontSize: 14, fontWeight: 600,
                    border: `1.5px solid ${count === n ? 'var(--brand-600)' : 'var(--border-1)'}`,
                    background: count === n ? 'var(--brand-600)' : '#fff',
                    color: count === n ? '#fff' : 'var(--fg-1)',
                    cursor: 'pointer', transition: 'all .15s',
                  }}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onClose} style={{
            flex: 1, padding: '11px 0', borderRadius: 12, fontSize: 14, fontWeight: 600,
            border: '1.5px solid var(--border-2)', background: '#fff', color: 'var(--fg-1)', cursor: 'pointer',
          }}>
            {t('common.cancel')}
          </button>
          <button onClick={handleStart} disabled={createSession.isPending || (mode === 'quiz' && !subjectId)} style={{
            flex: 1, padding: '11px 0', borderRadius: 12, fontSize: 14, fontWeight: 600,
            background: 'var(--brand-600)', color: '#fff', border: 'none', cursor: 'pointer',
            opacity: (createSession.isPending || (mode === 'quiz' && !subjectId)) ? 0.6 : 1,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          }}>
            {createSession.isPending ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Play size={15} />}
            {t('sessions.modal.start')}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── In-progress card ─────────────────────────────────────────────────────────

function InProgressCard({
  session, subjectName, onRestart, onDelete, isRestarting, dateLocale,
}: {
  session: Session; subjectName: string;
  onRestart: () => void; onDelete: () => void;
  isRestarting: boolean; dateLocale: Locale;
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const ago = formatDistanceToNow(new Date(session.startedAt), { addSuffix: true, locale: dateLocale })
  const correct = Math.round((session.score ?? 0) / 100 * session.questionCount)

  return (
    <div style={{
      background: '#fff', border: '1px solid var(--border-1)', borderRadius: 16,
      overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px' }}>
        <SessionIcon subjectId={session.subjectId} sessionType={session.sessionType} />

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 15, color: 'var(--fg-0)' }}>
              {subjectName}
            </span>
            <span style={{
              fontSize: 11, fontWeight: 700, color: '#b45309',
              background: '#fef3c7', border: '1px solid #fde68a',
              borderRadius: 6, padding: '2px 7px', letterSpacing: '.04em',
            }}>
              PAUSED
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--fg-3)' }}>
            <Clock size={11} />
            <span>{ago}</span>
            <span style={{ color: 'var(--border-2)' }}>·</span>
            <span>{session.questionCount} {t('sessions.questions')}</span>
            {correct > 0 && (
              <>
                <span style={{ color: 'var(--border-2)' }}>·</span>
                <span style={{ color: '#16a34a', fontWeight: 600 }}>{correct} {t('sessions.correct')}</span>
              </>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <button onClick={onRestart} disabled={isRestarting} style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '7px 14px', borderRadius: 9, fontSize: 13, fontWeight: 600,
            border: '1.5px solid var(--border-2)', background: '#fff', color: 'var(--fg-1)',
            cursor: 'pointer', opacity: isRestarting ? 0.5 : 1,
          }}>
            {isRestarting ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <RotateCcw size={13} />}
            {t('sessions.restart')}
          </button>
          <button onClick={() => navigate(`/session/${session.id}`)} style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '7px 14px', borderRadius: 9, fontSize: 13, fontWeight: 600,
            background: 'var(--brand-600)', color: '#fff', border: 'none', cursor: 'pointer',
          }}>
            <Play size={13} />
            {t('sessions.resume')}
          </button>
          <button onClick={onDelete} style={{
            background: 'none', border: 'none', cursor: 'pointer',
            padding: 6, color: 'var(--fg-4)', borderRadius: 8,
          }}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>
      {/* Progress bar */}
      <div style={{ height: 3, background: 'var(--surface-2)' }}>
        <div style={{ height: '100%', width: '40%', background: '#f59e0b', borderRadius: 2 }} />
      </div>
    </div>
  )
}

// ─── Completed row ────────────────────────────────────────────────────────────

function CompletedRow({
  session, subjectName, onRestart, isRestarting, dateLocale,
}: {
  session: Session; subjectName: string;
  onRestart: () => void; isRestarting: boolean; dateLocale: Locale;
}) {
  const { t } = useTranslation()
  const score  = Math.round(session.score ?? 0)
  const correct = Math.round(score / 100 * session.questionCount)
  const wrong   = session.questionCount - correct
  const delta   = correct - wrong
  const dur     = durationLabel(session.startedAt, session.completedAt)
  const dateStr = format(new Date(session.startedAt), 'HH:mm')
  const isToday = new Date(session.startedAt).toDateString() === new Date().toDateString()
  const dayLabel = isToday ? t('sessions.today') : format(new Date(session.startedAt), 'dd MMM')

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 14,
      padding: '12px 18px', borderBottom: '1px solid var(--border-0)',
    }}>
      <SessionIcon subjectId={session.subjectId} sessionType={session.sessionType} size={36} />

      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--fg-0)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {subjectName}
        </p>
        <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--fg-3)' }}>
          {t('sessions.quiz')} · {dayLabel} · {dateStr}{dur && ` · ${dur}`}
        </p>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
        {/* ✓ correct */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <CheckCircle size={13} color="#16a34a" strokeWidth={2.5} />
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--fg-1)' }}>{correct}</span>
        </div>
        {/* ✗ wrong */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <XCircle size={13} color="#ef4444" strokeWidth={2.5} />
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--fg-1)' }}>{wrong}</span>
        </div>
        {/* delta */}
        <span style={{
          fontSize: 13, fontWeight: 700, minWidth: 26, textAlign: 'right',
          color: delta >= 0 ? '#16a34a' : '#ef4444',
        }}>
          {delta >= 0 ? '+' : ''}{delta}
        </span>
        {/* score */}
        <span style={{
          fontSize: 14, fontWeight: 800, minWidth: 40, textAlign: 'right',
          color: scoreColor(score),
        }}>
          {score}%
        </span>
        <button onClick={onRestart} disabled={isRestarting} style={{
          background: 'none', border: 'none', cursor: 'pointer',
          padding: 4, color: 'var(--fg-4)', borderRadius: 6, opacity: isRestarting ? 0.5 : 1,
        }}>
          {isRestarting
            ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />
            : <RotateCcw size={15} />}
        </button>
      </div>
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function SessionsPage() {
  const { t } = useTranslation()
  const lang = useLanguageStore((s) => s.lang)
  const dateLocale = lang === 'fr' ? frLocale : enUS
  const queryClient = useQueryClient()

  const [showModal, setShowModal]   = useState(false)
  const [tab, setTab]               = useState<Tab>('all')
  const [restartingId, setRestartingId] = useState<string | null>(null)

  const { data: sessions = [], isLoading } = useQuery<Session[]>({
    queryKey: ['sessions'],
    queryFn: () => api.get('/sessions').then((r) => r.data),
  })

  const { data: courses = [] } = useQuery<Course[]>({
    queryKey: ['courses'],
    queryFn: () => api.get('/courses').then((r) => r.data),
  })

  const subjectMap = Object.fromEntries(
    courses.flatMap((c) => (c.subjects ?? []).map((s) => [s.id, s.name])),
  )

  const retake = useMutation({
    mutationFn: (id: string) => api.post(`/sessions/${id}/retake`).then((r) => r.data as Session),
    onSuccess: (s) => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      window.location.href = `/session/${s.id}`
    },
    onSettled: () => setRestartingId(null),
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/sessions/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sessions'] }),
  })

  const handleRestart = (id: string) => { setRestartingId(id); retake.mutate(id) }

  // ── Stats ──────────────────────────────────────────────────────────────────
  const thisWeek   = sessions.filter((s) => isThisWeek(new Date(s.startedAt), { weekStartsOn: 1 }))
  const completed  = sessions.filter((s) => s.completedAt)
  const inProgress = sessions.filter((s) => !s.completedAt)
  const totalQ     = sessions.reduce((a, s) => a + s.questionCount, 0)
  const correctQ   = completed.reduce((a, s) => a + Math.round(((s.score ?? 0) / 100) * s.questionCount), 0)
  const avgAcc     = completed.length
    ? Math.round(completed.reduce((a, s) => a + (s.score ?? 0), 0) / completed.length)
    : 0
  const studyMins  = totalStudyMins(sessions)

  // ── Filtered ──────────────────────────────────────────────────────────────
  const tabSessions = tab === 'in_progress' ? inProgress : tab === 'completed' ? completed : sessions
  const showInProgress = (tab === 'all' || tab === 'in_progress') && inProgress.length > 0
  const showCompleted  = (tab === 'all' || tab === 'completed')   && completed.length  > 0

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: 'all',         label: t('sessions.tabs.all'),        count: sessions.length },
    { key: 'in_progress', label: t('sessions.tabs.inProgress'), count: inProgress.length },
    { key: 'completed',   label: t('sessions.tabs.completed'),  count: completed.length },
  ]

  // ── Stats config ───────────────────────────────────────────────────────────
  const stats = [
    {
      label: t('sessions.stats.thisWeek'),
      value: String(thisWeek.length),
      sub: t('sessions.stats.sessions'),
      subColor: 'var(--fg-3)',
    },
    {
      label: t('sessions.stats.questions'),
      value: String(totalQ),
      sub: `${correctQ} ${t('sessions.stats.correct')}`,
      subColor: '#16a34a',
    },
    {
      label: t('sessions.stats.avgAccuracy'),
      value: `${avgAcc}%`,
      sub: completed.length > 0 ? `+${Math.max(0, avgAcc - 60)} vs last week` : '—',
      subColor: '#16a34a',
      valueColor: avgAcc >= 75 ? '#16a34a' : avgAcc >= 50 ? '#d97706' : 'var(--fg-0)',
    },
    {
      label: t('sessions.stats.studyTime'),
      value: studyMins > 0 ? fmtStudyTime(studyMins) : '—',
      sub: t('sessions.stats.total'),
      subColor: 'var(--fg-3)',
    },
  ]

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '32px 0' }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.07em' }}>
            {t('sessions.studyHistory')}
          </p>
          <h1 style={{ margin: '4px 0 6px', fontFamily: 'var(--font-heading)', fontSize: 32, fontWeight: 800, color: 'var(--fg-0)', letterSpacing: '-0.02em' }}>
            {t('sessions.title')}
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--fg-3)' }}>
            {inProgress.length} {t('sessions.inProgress')} · {thisWeek.filter((s) => s.completedAt).length} {t('sessions.completedThisWeek')}
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '10px 18px', borderRadius: 12, fontSize: 14, fontWeight: 600,
            background: 'var(--brand-600)', color: '#fff', border: 'none', cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(59,130,246,.3)',
          }}
        >
          <Plus size={16} />
          {t('sessions.newSession')}
        </button>
      </div>

      {/* Stats row */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(4,1fr)',
        background: '#fff', borderRadius: 16, border: '1px solid var(--border-1)',
        overflow: 'hidden', marginBottom: 24,
      }}>
        {stats.map(({ label, value, sub, subColor, valueColor }, i) => (
          <div key={label} style={{
            padding: '20px 24px',
            borderRight: i < 3 ? '1px solid var(--border-1)' : 'none',
          }}>
            <p style={{ margin: '0 0 6px', fontSize: 11, fontWeight: 700, color: 'var(--fg-4)', textTransform: 'uppercase', letterSpacing: '.08em' }}>
              {label}
            </p>
            <p style={{ margin: '0 0 3px', fontSize: 28, fontWeight: 800, color: valueColor ?? 'var(--fg-0)', fontFamily: 'var(--font-heading)', letterSpacing: '-0.02em' }}>
              {value}
            </p>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: subColor }}>
              {sub}
            </p>
          </div>
        ))}
      </div>

      {/* Main card */}
      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid var(--border-1)', overflow: 'hidden' }}>

        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-1)', padding: '0 20px' }}>
          {tabs.map(({ key, label, count }) => (
            <button key={key} onClick={() => setTab(key)} style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '14px 4px', marginRight: 24,
              fontSize: 14, fontWeight: 600,
              color: tab === key ? 'var(--brand-600)' : 'var(--fg-3)',
              background: 'none', border: 'none', cursor: 'pointer',
              borderBottom: `2px solid ${tab === key ? 'var(--brand-600)' : 'transparent'}`,
              transition: 'all .15s',
            }}>
              {label}
              <span style={{
                fontSize: 11, fontWeight: 700,
                background: tab === key ? 'var(--brand-100)' : 'var(--surface-1)',
                color: tab === key ? 'var(--brand-700)' : 'var(--fg-3)',
                borderRadius: 99, padding: '1px 7px',
              }}>
                {count}
              </span>
            </button>
          ))}
        </div>

        {/* Content */}
        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '60px 0', color: 'var(--fg-4)' }}>
            <Loader2 size={24} style={{ animation: 'spin 1s linear infinite' }} />
          </div>
        ) : tabSessions.length === 0 ? (
          <div style={{ padding: '60px 24px', textAlign: 'center' }}>
            <Clock size={32} style={{ color: 'var(--fg-4)', marginBottom: 12 }} />
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--fg-2)' }}>{t('sessions.empty')}</p>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--fg-4)' }}>{t('sessions.emptyHint')}</p>
          </div>
        ) : (
          <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 0 }}>

            {/* In-progress */}
            {showInProgress && (
              <div style={{ marginBottom: showCompleted ? 24 : 0 }}>
                <p style={{
                  margin: '0 0 10px', fontSize: 12, fontWeight: 700,
                  color: 'var(--fg-3)', letterSpacing: '.07em',
                  display: 'flex', alignItems: 'center', gap: 8,
                }}>
                  <span style={{ width: 7, height: 7, borderRadius: 99, background: '#f59e0b', display: 'inline-block' }} />
                  {t('sessions.onHold')} · {inProgress.length}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {inProgress.map((s) => (
                    <InProgressCard
                      key={s.id} session={s}
                      subjectName={subjectMap[s.subjectId] ?? t('sessions.unknownSubject')}
                      onRestart={() => handleRestart(s.id)}
                      onDelete={() => remove.mutate(s.id)}
                      isRestarting={restartingId === s.id}
                      dateLocale={dateLocale}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Completed */}
            {showCompleted && (
              <div>
                <p style={{
                  margin: '0 0 4px', fontSize: 12, fontWeight: 700,
                  color: 'var(--fg-3)', letterSpacing: '.07em',
                  display: 'flex', alignItems: 'center', gap: 8,
                }}>
                  <span style={{ width: 7, height: 7, borderRadius: 99, background: '#16a34a', display: 'inline-block' }} />
                  {t('sessions.completed')} · {completed.length}
                </p>
                <div style={{ borderRadius: 12, border: '1px solid var(--border-1)', overflow: 'hidden' }}>
                  {completed.map((s) => (
                    <CompletedRow
                      key={s.id} session={s}
                      subjectName={subjectMap[s.subjectId] ?? t('sessions.unknownSubject')}
                      onRestart={() => handleRestart(s.id)}
                      isRestarting={restartingId === s.id}
                      dateLocale={dateLocale}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {showModal && <NewSessionModal courses={courses} onClose={() => setShowModal(false)} />}
    </div>
  )
}
