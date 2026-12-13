import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  format, addMonths, subMonths, startOfMonth, endOfMonth,
  startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth,
  isSameDay, isToday, parseISO,
} from 'date-fns'
import { fr, enUS } from 'date-fns/locale'
import {
  ChevronLeft, ChevronRight, Plus, X, CalendarDays,
  BookOpen, Stethoscope, Clock, Trash2, Pencil,
  AlertTriangle,
} from 'lucide-react'
import api from '../../api/client'
import type { SubjectCard } from '@medtrack/shared'
import { Button, Card, Badge } from '../../components/ui'

// ─── Types ───────────────────────────────────────────────────────────────────

interface CalEvent {
  id: string
  title: string
  description?: string
  date: string
  type: string
  color: string
}

type ExamEntry = SubjectCard & { examDate: string }

// ─── KIND_META ───────────────────────────────────────────────────────────────

const KIND_META: Record<string, { label: string; bg: string; fg: string; dot: string }> = {
  exam:      { label: 'Exam',      bg: '#fef2f2', fg: '#b91c1c', dot: '#dc2626' },
  study:     { label: 'Study',     bg: '#eff6ff', fg: '#1d4ed8', dot: '#2563eb' },
  review:    { label: 'Review',    bg: '#fefce8', fg: '#a16207', dot: '#eab308' },
  other:     { label: 'Other',     bg: 'var(--surface-1)', fg: 'var(--fg-2)', dot: '#9ca3af' },
  quiz:      { label: 'Quiz',      bg: '#fff7ed', fg: '#c2410c', dot: '#ea580c' },
  recite:    { label: 'Recite',    bg: '#faf5ff', fg: '#7e22ce', dot: '#9333ea' },
  milestone: { label: 'Milestone', bg: '#f0fdf4', fg: '#15803d', dot: '#16a34a' },
}

// ─── Shared styles ────────────────────────────────────────────────────────────

const navBtnStyle: React.CSSProperties = {
  width: 32, height: 32,
  border: '1px solid var(--border-1)',
  borderRadius: 8,
  background: '#fff',
  color: 'var(--fg-1)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
}

const inputStyle: React.CSSProperties = {
  padding: '10px 12px',
  border: '1px solid var(--border-2)',
  borderRadius: 9,
  fontSize: 14,
  outline: 'none',
  background: '#fff',
  width: '100%',
  boxSizing: 'border-box',
  fontFamily: 'var(--font-body)',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function urgencyColor(days: number): string {
  if (days <= 7) return '#ef4444'
  if (days <= 21) return '#f97316'
  return '#22c55e'
}

// Resolve the type/kind field regardless of API shape
function eventKind(ev: CalEvent): string {
  return (ev as any).kind ?? ev.type ?? 'other'
}

function kindMeta(ev: CalEvent) {
  const k = eventKind(ev)
  return KIND_META[k] ?? KIND_META['other']
}

// ─── EventModal ───────────────────────────────────────────────────────────────

function EventModal({ defaultDate, editing, onClose, onSave, onDelete }: {
  defaultDate: Date
  editing?: CalEvent | null
  onClose: () => void
  onSave: (data: any) => void
  onDelete?: (id: string) => void
}) {
  const { t } = useTranslation()
  const [title, setTitle] = useState(editing?.title ?? '')
  const [description, setDescription] = useState(editing?.description ?? '')
  const [date, setDate] = useState(
    editing ? format(parseISO(editing.date), 'yyyy-MM-dd') : format(defaultDate, 'yyyy-MM-dd'),
  )
  const [type, setType] = useState(editing ? eventKind(editing) : 'study')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const handleTypeChange = (tv: string) => setType(tv)

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)',
        backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 50, padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: 20, padding: 26,
          maxWidth: 520, width: '100%',
          boxShadow: '0 20px 40px rgba(0,0,0,.18)',
          maxHeight: '90vh', overflowY: 'auto',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 21, margin: 0, color: 'var(--fg-0)' }}>
            {editing ? t('calendar.editEventTitle') : t('calendar.newEventTitle')}
          </h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-3)', padding: 4, lineHeight: 1 }}>
            <X size={18} />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!title.trim()) return
            onSave({ title: title.trim(), description: description.trim(), date, type, color: KIND_META[type]?.dot ?? '#9ca3af' })
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
        >
          {/* Title */}
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--fg-1)' }}>{t('calendar.eventTitle')}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('calendar.eventTitlePlaceholder')}
              style={inputStyle}
              required
              autoFocus
            />
          </label>

          {/* Type pill selector */}
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--fg-1)', marginBottom: 8 }}>{t('calendar.eventType')}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {Object.entries(KIND_META).map(([k, m]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleTypeChange(k)}
                  style={{
                    padding: '6px 11px', borderRadius: 999, fontSize: 12, fontWeight: 600,
                    border: type === k ? `1.5px solid ${m.dot}` : '1px solid var(--border-2)',
                    background: type === k ? m.bg : '#fff',
                    color: type === k ? m.fg : 'var(--fg-2)',
                    cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 5,
                    transition: 'all .12s',
                  }}
                >
                  <span style={{ width: 8, height: 8, borderRadius: 2, background: m.dot, flexShrink: 0 }} />
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Date */}
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--fg-1)' }}>{t('calendar.eventDate')}</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} required />
          </label>

          {/* Notes */}
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--fg-1)' }}>
              {t('calendar.eventNotes')} <span style={{ color: 'var(--fg-3)', fontWeight: 400 }}>(optional)</span>
            </span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder={t('calendar.eventNotesPlaceholder')}
              style={{ ...inputStyle, resize: 'vertical' }}
            />
          </label>

          {/* Footer buttons */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, gap: 10 }}>
            {editing && onDelete ? (
              <Button
                variant="ghost"
                size="md"
                type="button"
                icon={<Trash2 size={14} />}
                onClick={() => setConfirmDelete(true)}
                style={{ color: 'var(--danger-700)' }}
              >
                {t('common.delete')}
              </Button>
            ) : <div />}
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="secondary" size="md" type="button" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button variant="primary" size="md" type="submit" disabled={!title.trim()}>
                {editing ? t('common.save') : t('calendar.saveEvent')}
              </Button>
            </div>
          </div>
        </form>
      </div>

      {/* Delete confirm overlay */}
      {confirmDelete && editing && onDelete && (
        <div
          onClick={(e) => { e.stopPropagation(); setConfirmDelete(false) }}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#fff', borderRadius: 18, padding: 26, maxWidth: 380, width: '100%', boxShadow: '0 20px 40px rgba(0,0,0,.25)' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <AlertTriangle size={20} color="#dc2626" />
              <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 18, margin: 0 }}>
                {t('calendar.deleteEventTitle', 'Delete this event?')}
              </h3>
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--fg-2)', margin: '0 0 20px' }}>
              {t('calendar.deleteEventBody', "This action can't be undone.")}
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <Button variant="secondary" size="md" onClick={() => setConfirmDelete(false)}>{t('common.cancel')}</Button>
              <Button variant="danger" size="md" icon={<Trash2 size={14} />} onClick={() => { onDelete(editing.id); setConfirmDelete(false) }}>
                {t('common.delete')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── ExamDateModal ─────────────────────────────────────────────────────────

function ExamDateModal({ exam, onClose, onSave }: {
  exam: ExamEntry
  onClose: () => void
  onSave: (examDate: string) => void
}) {
  const { t } = useTranslation()
  const [date, setDate] = useState(format(parseISO(exam.examDate), 'yyyy-MM-dd'))

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)',
        backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 50, padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: 20, padding: 26,
          maxWidth: 520, width: '100%',
          boxShadow: '0 20px 40px rgba(0,0,0,.18)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 21, margin: 0, color: 'var(--fg-0)' }}>
            {t('calendar.editExamDateTitle')}
          </h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-3)', padding: 4, lineHeight: 1 }}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); onSave(date) }} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '12px 16px' }}>
            <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg-0)', margin: 0 }}>{exam.subjectName}</p>
            <p style={{ fontSize: 12, color: 'var(--fg-3)', margin: '4px 0 0' }}>{exam.courseName}</p>
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--fg-1)' }}>{t('calendar.eventDate')}</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} required />
          </label>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
            <Button variant="secondary" size="md" type="button" onClick={onClose}>{t('common.cancel')}</Button>
            <Button variant="primary" size="md" type="submit">{t('common.save')}</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── CalendarPage (main) ──────────────────────────────────────────────────────

export default function CalendarPage() {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'fr' ? fr : enUS
  const [month, setMonth] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState<Date | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CalEvent | null>(null)
  const [editingExam, setEditingExam] = useState<ExamEntry | null>(null)
  const queryClient = useQueryClient()

  const WEEKDAYS = i18n.language === 'fr'
    ? ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

  function urgencyLabel(days: number): string {
    if (days === 0) return t('calendar.todayLabel')
    if (days === 1) return t('calendar.tomorrow')
    return t('calendar.daysAway', { count: days })
  }

  // ── Queries ──────────────────────────────────────────────────────────────

  const { data: eventsRaw = [] } = useQuery<CalEvent[]>({
    queryKey: ['calendar-events'],
    queryFn: () => api.get('/calendar/events').then((r) => r.data),
  })

  const { data: dashboard } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/analytics/dashboard').then((r) => r.data),
  })

  const examEntries: ExamEntry[] = useMemo(() =>
    (dashboard?.subjectCards || [])
      .filter((s: any) => s.examDate)
      .map((s: any) => ({
        subjectId: s.subjectId,
        subjectName: s.subjectName,
        courseName: s.courseName,
        examDate: s.examDate,
        score: s.score,
        daysUntilExam: s.daysUntilExam,
      })),
    [dashboard],
  )

  // ── Mutations ─────────────────────────────────────────────────────────────

  const createMutation = useMutation({
    mutationFn: (dto: any) => api.post('/calendar/events', dto).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendar-events'] }),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: any }) =>
      api.patch(`/calendar/events/${id}`, dto).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendar-events'] }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/calendar/events/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendar-events'] }),
  })

  const updateExamMutation = useMutation({
    mutationFn: ({ subjectId, examDate }: { subjectId: string; examDate: string | null }) =>
      api.patch(`/subjects/${subjectId}`, { examDate }).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
  })

  // ── Month grid ────────────────────────────────────────────────────────────

  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 })
  const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 })
  const days = eachDayOfInterval({ start, end })

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalEvent[]>()
    eventsRaw.forEach((e) => {
      const key = format(parseISO(e.date), 'yyyy-MM-dd')
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(e)
    })
    return map
  }, [eventsRaw])

  const examsByDate = useMemo(() => {
    const map = new Map<string, ExamEntry[]>()
    examEntries.forEach((e) => {
      const key = format(new Date(e.examDate), 'yyyy-MM-dd')
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(e)
    })
    return map
  }, [examEntries])

  // ── Selected day state ────────────────────────────────────────────────────

  const selectedKey = selectedDay ? format(selectedDay, 'yyyy-MM-dd') : null
  const selectedEvents = selectedKey ? eventsByDate.get(selectedKey) || [] : []
  const selectedExams = selectedKey ? examsByDate.get(selectedKey) || [] : []

  // ── Modal handlers ────────────────────────────────────────────────────────

  const closeModal = () => { setShowModal(false); setEditingEvent(null); setEditingExam(null) }
  const openCreate = () => { setEditingEvent(null); setEditingExam(null); setShowModal(true) }
  const openEdit = (ev: CalEvent) => { setEditingExam(null); setEditingEvent(ev); setShowModal(true) }
  const openEditExam = (ex: ExamEntry) => { setEditingEvent(null); setEditingExam(ex); setShowModal(true) }

  const handleSave = (dto: any) => {
    if (editingEvent) updateMutation.mutate({ id: editingEvent.id, dto })
    else createMutation.mutate(dto)
    closeModal()
  }

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id)
    closeModal()
  }

  const handleClearExam = (ex: ExamEntry) => {
    if (!window.confirm(t('calendar.clearExamConfirm'))) return
    updateExamMutation.mutate({ subjectId: ex.subjectId, examDate: null })
  }

  // ── Derived sidebar data ──────────────────────────────────────────────────

  const nextExam = examEntries
    .filter((e) => (e.daysUntilExam ?? -1) >= 0)
    .sort((a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime())[0]

  // Also check manual calendar events typed as 'exam'
  const nextCalExam = eventsRaw
    .filter((e) => eventKind(e) === 'exam' && new Date(e.date) >= new Date(new Date().toDateString()))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0]

  const upcomingEvents = [...eventsRaw]
    .filter((e) => new Date(e.date) >= new Date(new Date().toDateString()))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 6)

  const monthPrefix = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
  const monthEventCount = eventsRaw.filter((e) => e.date.startsWith(monthPrefix)).length
  const monthExamCount = eventsRaw.filter((e) => eventKind(e) === 'exam' && e.date.startsWith(monthPrefix)).length

  // Also factor in exam entries for the "next exam" card
  const nextExamTitle = nextExam?.subjectName ?? nextCalExam?.title
  const nextExamDate = nextExam?.examDate ?? nextCalExam?.date
  const nextExamDays = nextExam?.daysUntilExam
    ?? (nextCalExam ? Math.ceil((new Date(nextCalExam.date + 'T00:00:00').getTime() - new Date(new Date().toDateString()).getTime()) / 86400000) : undefined)

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div style={{ padding: 24, maxWidth: 1160, margin: '0 auto' }}>

      {/* ── Page Header ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 13, color: 'var(--fg-3)', fontWeight: 500, marginBottom: 4 }}>Schedule</div>
          <h1 style={{
            fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 32,
            letterSpacing: '-0.015em', margin: '0 0 6px', color: 'var(--fg-0)',
          }}>
            {t('calendar.title')}
          </h1>
          <div style={{ fontSize: 14, color: 'var(--fg-2)' }}>
            {nextExamTitle && nextExamDays !== undefined ? (
              <>
                Next exam:{' '}
                <strong style={{ color: '#b91c1c' }}>{nextExamTitle}</strong>
                {' '}in {nextExamDays} day{nextExamDays !== 1 ? 's' : ''}
              </>
            ) : (
              t('calendar.subtitle')
            )}
          </div>
        </div>
        <Button variant="primary" size="md" icon={<Plus size={16} />} onClick={openCreate}>
          {t('calendar.newEvent')}
        </Button>
      </div>

      {/* ── Main 2-col grid ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 18 }}>

        {/* ── Month calendar ── */}
        <div style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 18, padding: 18 }}>

          {/* Month nav */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                onClick={() => setMonth((m) => subMonths(m, 1))}
                style={navBtnStyle}
                aria-label="Previous month"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={() => setMonth((m) => addMonths(m, 1))}
                style={navBtnStyle}
                aria-label="Next month"
              >
                <ChevronRight size={16} />
              </button>
              <h2 style={{
                fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 20,
                margin: '0 0 0 6px', color: 'var(--fg-0)', textTransform: 'capitalize',
              }}>
                {format(month, 'MMMM yyyy', { locale })}
              </h2>
            </div>
            <button
              onClick={() => setMonth(new Date())}
              style={{ ...navBtnStyle, width: 'auto', padding: '0 12px', fontSize: 12.5, fontWeight: 600 }}
            >
              {t('calendar.today')}
            </button>
          </div>

          {/* Weekday headers */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 6 }}>
            {WEEKDAYS.map((d) => (
              <div key={d} style={{
                fontSize: 11, fontWeight: 700, color: 'var(--fg-3)',
                textTransform: 'uppercase', letterSpacing: '.06em',
                textAlign: 'center', padding: '6px 0',
              }}>
                {d}
              </div>
            ))}
          </div>

          {/* Day cells */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
            {days.map((day) => {
              const key = format(day, 'yyyy-MM-dd')
              const dayEvents = eventsByDate.get(key) || []
              const dayExams = examsByDate.get(key) || []
              const today = isToday(day)
              const inMonth = isSameMonth(day, month)
              const isSelected = selectedDay ? isSameDay(day, selectedDay) : false
              const isWeekend = day.getDay() === 0 || day.getDay() === 6

              // Combined display items: exam entries first, then calendar events
              type PillItem = { id: string; label: string; dot: string; bg: string; fg: string }
              const pills: PillItem[] = [
                ...dayExams.map((ex) => ({
                  id: ex.subjectId,
                  label: ex.subjectName,
                  dot: urgencyColor(ex.daysUntilExam ?? 999),
                  bg: '#fef2f2',
                  fg: '#b91c1c',
                })),
                ...dayEvents.map((ev) => {
                  const m = kindMeta(ev)
                  return { id: ev.id, label: ev.title, dot: m.dot, bg: m.bg, fg: m.fg }
                }),
              ]

              return (
                <div
                  key={key}
                  onClick={() => {
                    setSelectedDay((prev) => (prev && isSameDay(prev, day) ? null : day))
                  }}
                  style={{
                    minHeight: 90, padding: 6, borderRadius: 10, cursor: 'pointer',
                    background: today ? 'var(--brand-50, #eff6ff)' : (inMonth ? '#fff' : 'var(--bg-0)'),
                    border: today
                      ? '1.5px solid var(--brand-500)'
                      : isSelected
                        ? '1.5px solid var(--brand-400)'
                        : '1px solid var(--border-1)',
                    opacity: inMonth ? 1 : 0.5,
                    transition: 'all .12s',
                    position: 'relative',
                    boxSizing: 'border-box',
                  }}
                  onMouseEnter={(e) => {
                    if (!today) (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--brand-300)'
                  }}
                  onMouseLeave={(e) => {
                    if (!today && !isSelected) (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border-1)'
                    else if (!today && isSelected) (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--brand-400)'
                  }}
                >
                  {/* Day number */}
                  <div style={{
                    fontSize: 12.5,
                    fontWeight: today ? 700 : 600,
                    color: today
                      ? 'var(--brand-700, #1d4ed8)'
                      : (isWeekend && inMonth ? 'var(--fg-3)' : 'var(--fg-1)'),
                    textAlign: 'right',
                    padding: '0 4px 4px',
                  }}>
                    {format(day, 'd')}
                  </div>

                  {/* Event pills */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {pills.slice(0, 3).map((pill) => (
                      <div
                        key={pill.id}
                        onClick={(e) => {
                          e.stopPropagation()
                          // If it's a calendar event, open its edit modal
                          const ev = dayEvents.find((ev) => ev.id === pill.id)
                          if (ev) openEdit(ev)
                        }}
                        style={{
                          background: pill.bg,
                          color: pill.fg,
                          fontSize: 10.5,
                          fontWeight: 600,
                          padding: '2px 6px',
                          borderRadius: 5,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          borderLeft: `3px solid ${pill.dot}`,
                          cursor: 'pointer',
                        }}
                      >
                        {pill.label}
                      </div>
                    ))}
                    {pills.length > 3 && (
                      <div style={{ fontSize: 10, color: 'var(--fg-3)', fontWeight: 600, padding: '0 6px' }}>
                        +{pills.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-1)' }}>
            {Object.entries(KIND_META).map(([k, m]) => (
              <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--fg-2)' }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: m.dot, flexShrink: 0 }} />
                {m.label}
              </div>
            ))}
            {/* Urgency legend for exam entries */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--fg-2)' }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: '#ef4444', flexShrink: 0 }} />
              {t('calendar.within7')}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--fg-2)' }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: '#f97316', flexShrink: 0 }} />
              {t('calendar.within21')}
            </div>
          </div>
        </div>

        {/* ── Sidebar ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* Next exam card */}
          {nextExamTitle && nextExamDate && nextExamDays !== undefined && (
            <div style={{
              background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)',
              color: '#fff', borderRadius: 16, padding: 18,
              boxShadow: '0 6px 20px rgba(220,38,38,.18)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, opacity: 0.9, fontSize: 11.5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.06em' }}>
                <AlertTriangle size={12} /> Next exam
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 18, marginTop: 6, lineHeight: 1.2 }}>
                {nextExamTitle}
              </div>
              <div style={{ fontSize: 13, opacity: 0.9, marginTop: 4 }}>
                {new Date(nextExamDate + 'T00:00:00').toLocaleDateString(i18n.language === 'fr' ? 'fr-FR' : 'en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 36, marginTop: 8, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                {nextExamDays}
                <span style={{ fontSize: 14, fontWeight: 500, opacity: 0.8 }}> days</span>
              </div>
            </div>
          )}

          {/* Selected day details — or upcoming events */}
          {selectedDay ? (
            <Card padding={16} style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
                <div>
                  <p style={{ fontSize: 11, color: 'var(--fg-3)', fontWeight: 600, textTransform: 'capitalize', margin: 0 }}>
                    {format(selectedDay, 'EEEE', { locale })}
                  </p>
                  <p style={{ fontSize: 17, fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--fg-0)', margin: '2px 0 0' }}>
                    {format(selectedDay, 'MMMM d, yyyy', { locale })}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedDay(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-3)', padding: 2, lineHeight: 1 }}
                >
                  <X size={16} />
                </button>
              </div>

              {selectedExams.length === 0 && selectedEvents.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 0' }}>
                  <CalendarDays size={28} color="var(--fg-4, #d1d5db)" style={{ margin: '0 auto 8px' }} />
                  <p style={{ fontSize: 13, color: 'var(--fg-3)', margin: '0 0 12px' }}>{t('calendar.noEvents')}</p>
                  <button
                    onClick={openCreate}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, color: 'var(--brand-600)', fontWeight: 600 }}
                  >
                    + {t('calendar.addEvent')}
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {selectedExams.map((ex) => {
                    const daysLeft = ex.daysUntilExam ?? 0
                    const uc = urgencyColor(daysLeft)
                    return (
                      <div
                        key={ex.subjectId}
                        style={{
                          padding: 12, borderRadius: 10,
                          borderLeft: `4px solid ${uc}`,
                          background: 'var(--surface-1, #f9fafb)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                          <div>
                            <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-0)', margin: 0 }}>{ex.subjectName}</p>
                            <p style={{ fontSize: 11, color: 'var(--fg-3)', margin: '2px 0 0' }}>{ex.courseName}</p>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                            <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 9999, background: uc + '20', color: uc }}>
                              {urgencyLabel(daysLeft)}
                            </span>
                            <button onClick={() => openEditExam(ex)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-3)', padding: 2, lineHeight: 1 }} aria-label={t('common.edit')}>
                              <Pencil size={13} />
                            </button>
                            <button onClick={() => handleClearExam(ex)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-3)', padding: 2, lineHeight: 1 }} aria-label={t('calendar.clearExam')}>
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                          <span style={{ fontSize: 11, color: 'var(--fg-3)' }}>{t('calendar.readiness')}</span>
                          <span style={{ fontSize: 12, fontWeight: 700, color: ex.score >= 70 ? '#16a34a' : ex.score >= 40 ? '#d97706' : '#dc2626' }}>
                            {ex.score}%
                          </span>
                        </div>
                      </div>
                    )
                  })}

                  {selectedEvents.map((ev) => {
                    const m = kindMeta(ev)
                    return (
                      <div
                        key={ev.id}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '4px 1fr auto',
                          gap: 10,
                          alignItems: 'center',
                          padding: '10px 12px',
                          borderRadius: 10,
                          background: 'var(--surface-1, #f9fafb)',
                        }}
                      >
                        <div style={{ width: 4, height: 32, background: m.dot, borderRadius: 2, alignSelf: 'stretch' }} />
                        <div style={{ minWidth: 0 }}>
                          <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-0)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ev.title}</p>
                          {ev.description && (
                            <p style={{ fontSize: 11, color: 'var(--fg-3)', margin: '2px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ev.description}</p>
                          )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                          <Badge style={{ background: m.bg, color: m.fg, border: `1px solid ${m.dot}30`, fontSize: 10, padding: '3px 7px' }}>
                            {m.label}
                          </Badge>
                          <button onClick={() => openEdit(ev)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-3)', padding: 2, lineHeight: 1 }} aria-label={t('common.edit')}>
                            <Pencil size={13} />
                          </button>
                          <button onClick={() => deleteMutation.mutate(ev.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-3)', padding: 2, lineHeight: 1 }} aria-label={t('common.delete')}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>
          ) : (
            /* Upcoming events */
            <Card padding={16}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 10 }}>
                {t('calendar.upcomingExams', 'Upcoming')}
              </div>
              {upcomingEvents.length === 0 && examEntries.filter((e) => (e.daysUntilExam ?? -1) >= 0).length === 0 ? (
                <p style={{ fontSize: 12, color: 'var(--fg-3)', textAlign: 'center', padding: '12px 0' }}>
                  {t('calendar.noUpcomingExams')}
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {/* Exam entries */}
                  {examEntries
                    .filter((e) => (e.daysUntilExam ?? -1) >= 0)
                    .sort((a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime())
                    .slice(0, 4)
                    .map((ex) => {
                      const daysLeft = ex.daysUntilExam ?? 0
                      return (
                        <div
                          key={ex.subjectId}
                          style={{
                            display: 'grid', gridTemplateColumns: '4px 1fr auto', gap: 10, alignItems: 'center',
                            padding: '8px 10px', borderRadius: 8, cursor: 'default',
                          }}
                        >
                          <div style={{ width: 4, height: 32, background: urgencyColor(daysLeft), borderRadius: 2 }} />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--fg-0)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {ex.subjectName}
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--fg-3)', marginTop: 1 }}>
                              {format(new Date(ex.examDate), 'MMM d', { locale })}
                            </div>
                          </div>
                          <span style={{ fontSize: 10, fontWeight: 700, color: urgencyColor(daysLeft) }}>
                            {urgencyLabel(daysLeft)}
                          </span>
                        </div>
                      )
                    })}

                  {/* Calendar events */}
                  {upcomingEvents.slice(0, 5).map((ev) => {
                    const m = kindMeta(ev)
                    const dStr = new Date(ev.date + 'T00:00:00').toLocaleDateString(
                      i18n.language === 'fr' ? 'fr-FR' : 'en-US',
                      { weekday: 'short', month: 'short', day: 'numeric' },
                    )
                    return (
                      <div
                        key={ev.id}
                        onClick={() => openEdit(ev)}
                        style={{
                          display: 'grid', gridTemplateColumns: '4px 1fr auto', gap: 10, alignItems: 'center',
                          padding: '8px 10px', borderRadius: 8, cursor: 'pointer', transition: 'background .15s',
                        }}
                        onMouseEnter={(e) => (e.currentTarget as HTMLDivElement).style.background = 'var(--bg-0)'}
                        onMouseLeave={(e) => (e.currentTarget as HTMLDivElement).style.background = 'transparent'}
                      >
                        <div style={{ width: 4, height: 32, background: m.dot, borderRadius: 2 }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--fg-0)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {ev.title}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--fg-3)', marginTop: 1 }}>{dStr}</div>
                        </div>
                        <div style={{
                          fontSize: 10, fontWeight: 700, padding: '3px 7px', borderRadius: 4,
                          background: m.bg, color: m.fg, textTransform: 'uppercase', letterSpacing: '.04em', flexShrink: 0,
                        }}>
                          {m.label}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>
          )}

          {/* This month stats */}
          <Card padding={16}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 12 }}>
              {t('calendar.thisMonth', 'This month')}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 26, color: 'var(--fg-0)', lineHeight: 1 }}>
                  {monthEventCount}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--fg-3)', marginTop: 4 }}>events</div>
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 26, color: '#dc2626', lineHeight: 1 }}>
                  {monthExamCount}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--fg-3)', marginTop: 4 }}>exams</div>
              </div>
            </div>
          </Card>

          {/* Quick-add button */}
          <button
            onClick={openCreate}
            style={{
              width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              border: '2px dashed var(--border-1)', borderRadius: 14,
              background: 'transparent', color: 'var(--fg-3)',
              padding: '12px 0', fontSize: 13.5, fontWeight: 600,
              cursor: 'pointer', transition: 'all .15s',
              fontFamily: 'var(--font-body)',
            }}
            onMouseEnter={(e) => {
              const el = e.currentTarget as HTMLButtonElement
              el.style.borderColor = 'var(--brand-400)'
              el.style.color = 'var(--brand-600)'
            }}
            onMouseLeave={(e) => {
              const el = e.currentTarget as HTMLButtonElement
              el.style.borderColor = 'var(--border-1)'
              el.style.color = 'var(--fg-3)'
            }}
          >
            <Plus size={16} />
            {selectedDay
              ? t('calendar.addEventOn', { date: format(selectedDay, 'MMM d', { locale }) })
              : t('calendar.addEvent')}
          </button>
        </div>
      </div>

      {/* ── Modals ── */}
      {showModal && !editingExam && (
        <EventModal
          key={editingEvent?.id ?? 'new'}
          defaultDate={selectedDay ?? new Date()}
          editing={editingEvent}
          onClose={closeModal}
          onSave={handleSave}
          onDelete={editingEvent ? handleDelete : undefined}
        />
      )}
      {showModal && editingExam && (
        <ExamDateModal
          key={editingExam.subjectId}
          exam={editingExam}
          onClose={closeModal}
          onSave={(examDate) => {
            updateExamMutation.mutate({ subjectId: editingExam.subjectId, examDate })
            closeModal()
          }}
        />
      )}
    </div>
  )
}
