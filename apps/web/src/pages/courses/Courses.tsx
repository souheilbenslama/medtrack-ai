import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { differenceInCalendarDays } from 'date-fns'
import {
  Plus, BookOpen, FileText, Trash2, Play, ChevronRight,
  AlertTriangle, Clock, GraduationCap, X,
} from 'lucide-react'
import api from '../../api/client'
import { Button, Card, Badge, ScoreChip, ProgressBar } from '../../components/ui'

// ─── Types ───────────────────────────────────────────────────────────────────

interface Subject {
  id: string
  name: string
  examDate?: string | null
  retentionScore?: number
  score?: number
  weakTopicsCount?: number
}

interface Material {
  id: string
  name?: string
  title?: string
  createdAt?: string
  status?: string
}

interface Course {
  id: string
  name: string
  description?: string
  subjects?: Subject[]
  materials?: Material[]
}

// ─── Input style helpers ──────────────────────────────────────────────────────

const inputBase: React.CSSProperties = {
  width: '100%',
  padding: '10px 14px',
  border: '1px solid var(--border-2)',
  borderRadius: 10,
  fontSize: 14,
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: 'var(--font-body)',
  color: 'var(--fg-0)',
  background: 'var(--surface-1)',
  transition: 'border-color .15s, box-shadow .15s',
}

function useInputFocus() {
  return {
    onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      e.currentTarget.style.borderColor = 'var(--brand-500)'
      e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59,130,246,.18)'
    },
    onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      e.currentTarget.style.borderColor = 'var(--border-2)'
      e.currentTarget.style.boxShadow = 'none'
    },
  }
}

// ─── AddCourseModal ───────────────────────────────────────────────────────────

function AddCourseModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ name: '', description: '' })
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const focusProps = useInputFocus()

  const { mutate, isPending } = useMutation({
    mutationFn: (data: typeof form) => api.post('/courses', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] })
      onClose()
    },
  })

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)',
        backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center',
        justifyContent: 'center', zIndex: 50, padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: 20, padding: 28,
          width: '100%', maxWidth: 460,
          boxShadow: '0 20px 40px rgba(0,0,0,.2)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <h2 style={{
            fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 20,
            margin: 0, color: 'var(--fg-0)',
          }}>
            {t('courses.addCourse')}
          </h2>
          <button
            onClick={onClose}
            style={{
              width: 32, height: 32, display: 'flex', alignItems: 'center',
              justifyContent: 'center', borderRadius: 8, border: 'none',
              background: 'transparent', cursor: 'pointer', color: 'var(--fg-3)',
            }}
          >
            <X size={16} />
          </button>
        </div>
        <p style={{ fontSize: 14, color: 'var(--fg-2)', margin: '0 0 20px' }}>
          Give it a name and a description — you can add subjects and upload materials next.
        </p>

        <form
          onSubmit={(e) => { e.preventDefault(); mutate(form) }}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-2)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
              {t('courses.courseName')}
            </span>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={t('courses.namePlaceholder')}
              style={inputBase}
              {...focusProps}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-2)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
              {t('courses.description')}
            </span>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder={t('courses.descriptionPlaceholder')}
              rows={3}
              style={{ ...inputBase, resize: 'none' }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = 'var(--brand-500)'
                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59,130,246,.18)'
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-2)'
                e.currentTarget.style.boxShadow = 'none'
              }}
            />
          </label>

          <div style={{ display: 'flex', gap: 10, marginTop: 8, justifyContent: 'flex-end' }}>
            <Button variant="secondary" size="md" onClick={onClose} type="button">
              {t('common.cancel')}
            </Button>
            <Button variant="primary" size="md" type="submit" disabled={isPending}>
              {isPending ? t('common.loading') : t('courses.addCourse')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── AddSubjectModal ──────────────────────────────────────────────────────────

function AddSubjectModal({ courseId, onClose }: { courseId: string; onClose: () => void }) {
  const [form, setForm] = useState({ name: '', description: '', examDate: '' })
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const focusProps = useInputFocus()

  const { mutate, isPending } = useMutation({
    mutationFn: (data: typeof form) => {
      const payload = { ...data, examDate: data.examDate || undefined }
      return api.post(`/courses/${courseId}/subjects`, payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] })
      onClose()
    },
  })

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)',
        backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center',
        justifyContent: 'center', zIndex: 50, padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: 20, padding: 28,
          width: '100%', maxWidth: 460,
          boxShadow: '0 20px 40px rgba(0,0,0,.2)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <h2 style={{
            fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 20,
            margin: 0, color: 'var(--fg-0)',
          }}>
            {t('courses.addSubject')}
          </h2>
          <button
            onClick={onClose}
            style={{
              width: 32, height: 32, display: 'flex', alignItems: 'center',
              justifyContent: 'center', borderRadius: 8, border: 'none',
              background: 'transparent', cursor: 'pointer', color: 'var(--fg-3)',
            }}
          >
            <X size={16} />
          </button>
        </div>
        <p style={{ fontSize: 14, color: 'var(--fg-2)', margin: '0 0 20px' }}>
          Add a subject to this course and optionally set an exam date.
        </p>

        <form
          onSubmit={(e) => { e.preventDefault(); mutate(form) }}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-2)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
              {t('courses.subjectName')}
            </span>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Heart Failure"
              style={inputBase}
              {...focusProps}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-2)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
              {t('courses.examDate')} <span style={{ textTransform: 'none', fontWeight: 400, color: 'var(--fg-3)' }}>({t('common.optional')})</span>
            </span>
            <input
              type="date"
              value={form.examDate}
              onChange={(e) => setForm({ ...form, examDate: e.target.value })}
              style={inputBase}
              {...focusProps}
            />
          </label>

          <div style={{ display: 'flex', gap: 10, marginTop: 8, justifyContent: 'flex-end' }}>
            <Button variant="secondary" size="md" onClick={onClose} type="button">
              {t('common.cancel')}
            </Button>
            <Button variant="primary" size="md" type="submit" disabled={isPending}>
              {isPending ? t('common.loading') : t('courses.addSubject')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Score helper ─────────────────────────────────────────────────────────────

function subjectScore(s: Subject): number {
  return s.retentionScore ?? s.score ?? 0
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function Courses() {
  const [showAddCourse, setShowAddCourse] = useState(false)
  const [addSubjectTo, setAddSubjectTo] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const { data: courses = [], isLoading } = useQuery<Course[]>({
    queryKey: ['courses'],
    queryFn: () => api.get('/courses').then((r) => r.data),
  })

  // Default-expand the first course once data arrives
  const [defaultSet, setDefaultSet] = useState(false)
  if (!defaultSet && courses.length > 0) {
    setExpanded(courses[0].id)
    setDefaultSet(true)
  }

  const deleteCourse = useMutation({
    mutationFn: (id: string) => api.delete(`/courses/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['courses'] }),
  })

  // ── Computed summary stats ──
  const allSubjects: Subject[] = courses.flatMap((c) => c.subjects ?? [])
  const totalSubjects = allSubjects.length
  const totalMaterials = courses.reduce((a, c) => a + (c.materials?.length ?? 0), 0)

  const avgRetention = allSubjects.length > 0
    ? Math.round(allSubjects.reduce((a, s) => a + subjectScore(s), 0) / allSubjects.length)
    : 0

  const totalWeakTopics = allSubjects.reduce((a, s) => a + (s.weakTopicsCount ?? 0), 0)

  // Next exam: subject with nearest future examDate
  const today = new Date()
  let nextExamDays: number | null = null
  let nextExamCourseName: string | null = null
  for (const course of courses) {
    for (const subject of course.subjects ?? []) {
      if (!subject.examDate) continue
      const days = differenceInCalendarDays(new Date(subject.examDate), today)
      if (days >= 0 && (nextExamDays === null || days < nextExamDays)) {
        nextExamDays = days
        nextExamCourseName = course.name
      }
    }
  }

  // ── Loading state ──
  if (isLoading) {
    return (
      <div style={{ padding: '32px 32px', maxWidth: 1000, margin: '0 auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ height: 32, background: 'var(--surface-1)', borderRadius: 12, width: '33%', animation: 'pulse 1.5s ease-in-out infinite' }} />
          <div style={{ height: 120, background: 'var(--surface-1)', borderRadius: 16, animation: 'pulse 1.5s ease-in-out infinite' }} />
          <div style={{ height: 120, background: 'var(--surface-1)', borderRadius: 16, animation: 'pulse 1.5s ease-in-out infinite' }} />
        </div>
      </div>
    )
  }

  // ── Empty state ──
  if (courses.length === 0) {
    return (
      <div style={{ padding: '32px 32px', maxWidth: 1000, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32 }}>
          <div>
            <div style={{ fontSize: 13, color: 'var(--fg-3)', fontWeight: 500 }}>Your library</div>
            <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 32, letterSpacing: '-0.015em', margin: '6px 0 6px', color: 'var(--fg-0)' }}>
              {t('courses.title')}
            </h1>
          </div>
          <Button variant="primary" size="md" icon={<Plus size={16} />} onClick={() => setShowAddCourse(true)}>
            {t('courses.addCourse')}
          </Button>
        </div>

        <Card style={{ padding: 64, textAlign: 'center' }}>
          <div style={{
            width: 64, height: 64, borderRadius: 16, background: 'var(--surface-1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px',
          }}>
            <GraduationCap size={28} color="var(--brand-600)" />
          </div>
          <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 18, color: 'var(--fg-0)', margin: '0 0 8px' }}>
            {t('courses.noCoursesYet')}
          </h3>
          <p style={{ fontSize: 14, color: 'var(--fg-3)', margin: '0 auto 28px', maxWidth: 280 }}>
            {t('courses.createFirst')}
          </p>
          <Button variant="primary" size="md" icon={<Plus size={16} />} onClick={() => setShowAddCourse(true)}>
            {t('courses.addCourse')}
          </Button>
        </Card>

        {showAddCourse && <AddCourseModal onClose={() => setShowAddCourse(false)} />}
      </div>
    )
  }

  // ── Main render ──
  return (
    <div style={{ padding: '32px 32px', maxWidth: 1000, margin: '0 auto' }}>

      {/* ── Header ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 13, color: 'var(--fg-3)', fontWeight: 500 }}>Your library</div>
          <h1 style={{
            fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 32,
            letterSpacing: '-0.015em', margin: '6px 0 6px', color: 'var(--fg-0)',
          }}>
            {t('courses.title')}
          </h1>
          <div style={{ fontSize: 14, color: 'var(--fg-2)' }}>
            {courses.length} active {courses.length === 1 ? 'course' : 'courses'}
            {' · '}
            {totalSubjects} {t('courses.subjects')}
            {' · '}
            {totalMaterials} {t('courses.materials')}
          </div>
        </div>
        <Button variant="primary" size="md" icon={<Plus size={16} />} onClick={() => setShowAddCourse(true)}>
          {t('courses.addCourse')}
        </Button>
      </div>

      {/* ── Summary chips ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>

        {/* Average retention */}
        <Card padding={20}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <BookOpen size={16} color="var(--brand-600)" />
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
              {t('courses.averageRetention')}
            </span>
          </div>
          <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 30, color: 'var(--fg-0)', lineHeight: 1 }}>
            {avgRetention}<span style={{ fontSize: 18 }}>%</span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--success-600, #16a34a)', fontWeight: 600, marginTop: 6 }}>
            +4 this week
          </div>
        </Card>

        {/* Weak topics */}
        <Card padding={20}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <AlertTriangle size={16} color="#ea580c" />
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
              {t('courses.weakTopics')}
            </span>
          </div>
          <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 30, color: 'var(--fg-0)', lineHeight: 1 }}>
            {totalWeakTopics}
          </div>
          <div style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 6 }}>
            {t('courses.acrossAllCourses')}
          </div>
        </Card>

        {/* Next exam */}
        <Card padding={20}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Clock size={16} color="#6366f1" />
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
              {t('courses.nextExam')}
            </span>
          </div>
          <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 30, color: 'var(--fg-0)', lineHeight: 1 }}>
            {nextExamDays !== null
              ? <>{nextExamDays}<span style={{ fontSize: 16, color: 'var(--fg-3)', fontWeight: 500 }}> days</span></>
              : <span style={{ fontSize: 20 }}>—</span>
            }
          </div>
          <div style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 6 }}>
            {nextExamCourseName ?? 'No exam scheduled'}
          </div>
        </Card>
      </div>

      {/* ── Course rows ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {courses.map((course) => {
          const isOpen = expanded === course.id
          const subjects = course.subjects ?? []
          const materials = course.materials ?? []
          const avg = subjects.length > 0
            ? Math.round(subjects.reduce((a, s) => a + subjectScore(s), 0) / subjects.length)
            : 0

          // Compute days until nearest exam in this course
          let courseExamDays: number | null = null
          for (const s of subjects) {
            if (!s.examDate) continue
            const d = differenceInCalendarDays(new Date(s.examDate), today)
            if (d >= 0 && (courseExamDays === null || d < courseExamDays)) {
              courseExamDays = d
            }
          }

          // Course icon: first emoji-like char or default
          const icon = course.name.charAt(0) || '📚'
          const hasMaterials = materials.length > 0

          return (
            <div
              key={course.id}
              style={{
                background: '#fff',
                border: '1px solid var(--border-1)',
                borderRadius: 16,
                overflow: 'hidden',
                transition: 'all .15s',
                boxShadow: '0 1px 2px rgba(16,24,40,.04)',
              }}
            >
              {/* ── Course header row (clickable) ── */}
              <div
                onClick={() => setExpanded(isOpen ? null : course.id)}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'auto 1fr auto auto auto auto',
                  gap: 16,
                  alignItems: 'center',
                  padding: '18px 20px',
                  cursor: 'pointer',
                }}
              >
                {/* Icon */}
                <div style={{
                  width: 48, height: 48, borderRadius: 12,
                  background: 'var(--surface-1)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 22, flexShrink: 0,
                }}>
                  {icon}
                </div>

                {/* Course name + term */}
                <div style={{ minWidth: 0 }}>
                  <div style={{
                    fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 16,
                    color: 'var(--fg-0)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                  }}>
                    {course.name}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--fg-3)', marginTop: 3 }}>
                    {subjects.length} {t('courses.subjects')}
                    {hasMaterials && ` · ${materials.length} ${t('courses.materials')}`}
                    {courseExamDays !== null && ` · Exam in ${courseExamDays}d`}
                  </div>
                </div>

                {/* Days badge */}
                {courseExamDays !== null && (
                  <Badge tone="neutral" icon={<Clock size={11} />}>
                    {courseExamDays}d
                  </Badge>
                )}

                {/* Progress bar */}
                <div style={{ width: 130 }}>
                  <ProgressBar value={avg} tone="score" />
                  <div style={{ fontSize: 11, color: 'var(--fg-3)', marginTop: 4, textAlign: 'right' }}>
                    {avg}% retention
                  </div>
                </div>

                {/* Score chip */}
                <ScoreChip score={avg} />

                {/* Chevron */}
                <ChevronRight
                  size={18}
                  color="var(--fg-4, #9ca3af)"
                  style={{
                    transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)',
                    transition: 'transform .2s',
                    flexShrink: 0,
                  }}
                />
              </div>

              {/* ── Expanded content ── */}
              {isOpen && (
                <div style={{
                  borderTop: '1px solid var(--border-1)',
                  background: 'var(--surface-1)',
                  padding: '18px 20px',
                }}>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: hasMaterials ? '1fr 1fr' : '1fr',
                    gap: 22,
                  }}>

                    {/* LEFT: Subjects */}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                          {t('courses.subjects')}
                        </div>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<Plus size={12} />}
                            onClick={() => setAddSubjectTo(course.id)}
                          >
                            Add
                          </Button>
                          <button
                            onClick={() => deleteCourse.mutate(course.id)}
                            title="Delete course"
                            style={{
                              width: 28, height: 28, display: 'flex', alignItems: 'center',
                              justifyContent: 'center', borderRadius: 7, border: 'none',
                              background: 'transparent', cursor: 'pointer', color: 'var(--fg-3)',
                              transition: 'color .15s, background .15s',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.color = '#dc2626'
                              e.currentTarget.style.background = '#fef2f2'
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.color = 'var(--fg-3)'
                              e.currentTarget.style.background = 'transparent'
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      {subjects.length === 0 ? (
                        <div style={{
                          padding: '20px 12px', textAlign: 'center', background: '#fff',
                          borderRadius: 10, border: '1px solid var(--border-1)',
                        }}>
                          <p style={{ fontSize: 13, color: 'var(--fg-3)', margin: '0 0 8px' }}>
                            {t('courses.noSubjects')}
                          </p>
                          <button
                            onClick={() => setAddSubjectTo(course.id)}
                            style={{ fontSize: 13, color: 'var(--brand-600)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}
                          >
                            + {t('courses.addSubject')}
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {subjects.map((s) => (
                            <div
                              key={s.id}
                              onClick={() => navigate(`/subjects/${s.id}`)}
                              style={{
                                display: 'grid', gridTemplateColumns: '1fr auto auto', alignItems: 'center', gap: 12,
                                padding: '10px 12px', background: '#fff', borderRadius: 10,
                                border: '1px solid var(--border-1)', cursor: 'pointer',
                                transition: 'border-color .15s',
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--brand-300)' }}
                              onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-1)' }}
                            >
                              <div>
                                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--fg-0)' }}>{s.name}</div>
                                {(s.weakTopicsCount ?? 0) > 0 && (
                                  <div style={{ fontSize: 11.5, color: 'var(--fg-3)', marginTop: 2 }}>
                                    {s.weakTopicsCount} weak
                                  </div>
                                )}
                              </div>
                              <ScoreChip score={subjectScore(s)} size="sm" />
                              <ChevronRight size={14} color="var(--fg-4, #9ca3af)" />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* RIGHT: Recent materials (only if available from API) */}
                    {hasMaterials && (
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                            {t('courses.recentMaterials')}
                          </div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {materials.slice(0, 4).map((m) => {
                            const isProcessing = m.status === 'processing'
                            return (
                              <div
                                key={m.id}
                                style={{
                                  display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: 10,
                                  padding: '10px 12px', background: '#fff', borderRadius: 10,
                                  border: '1px solid var(--border-1)',
                                }}
                              >
                                <div style={{
                                  width: 28, height: 28, borderRadius: 7,
                                  background: 'var(--surface-1)', color: 'var(--fg-2)',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  flexShrink: 0,
                                }}>
                                  <FileText size={14} />
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{
                                    fontSize: 12, fontWeight: 500, color: 'var(--fg-0)',
                                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                                  }}>
                                    {m.title ?? m.name ?? 'Untitled'}
                                  </div>
                                  {m.createdAt && (
                                    <div style={{ fontSize: 11, color: 'var(--fg-3)', marginTop: 2 }}>
                                      {new Date(m.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                                    </div>
                                  )}
                                </div>
                                {isProcessing
                                  ? <Badge tone="warn" style={{ fontSize: 10 }}>Processing…</Badge>
                                  : <Badge tone="success" style={{ fontSize: 10 }}>Indexed</Badge>
                                }
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Footer actions */}
                  <div style={{ display: 'flex', gap: 10, marginTop: 18, justifyContent: 'flex-end' }}>
                    <Button variant="secondary" size="md">View all</Button>
                    <Button
                      variant="primary"
                      size="md"
                      icon={<Play size={15} />}
                      onClick={() => {
                        const firstSubject = subjects[0]
                        if (firstSubject) navigate(`/subjects/${firstSubject.id}`)
                      }}
                    >
                      {t('courses.startSession')}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )
        })}

        {/* ── Dashed "Add another course" CTA ── */}
        <div
          onClick={() => setShowAddCourse(true)}
          style={{
            border: '1.5px dashed var(--border-2)',
            borderRadius: 16,
            padding: 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            cursor: 'pointer',
            color: 'var(--fg-3)',
            transition: 'all .15s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--brand-500)'
            e.currentTarget.style.color = 'var(--brand-600)'
            e.currentTarget.style.background = '#eff6ff'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--border-2)'
            e.currentTarget.style.color = 'var(--fg-3)'
            e.currentTarget.style.background = 'transparent'
          }}
        >
          <Plus size={18} />
          <span style={{ fontWeight: 600, fontSize: 14 }}>Add another course</span>
        </div>
      </div>

      {/* ── Modals ── */}
      {showAddCourse && <AddCourseModal onClose={() => setShowAddCourse(false)} />}
      {addSubjectTo && <AddSubjectModal courseId={addSubjectTo} onClose={() => setAddSubjectTo(null)} />}
    </div>
  )
}
