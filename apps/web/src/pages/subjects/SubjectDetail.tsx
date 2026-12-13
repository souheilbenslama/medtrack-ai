import { useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import api from '../../api/client'
import {
  Play, Plus, X, FileText, Trash2, Moon, ArrowLeft,
  Upload, Mic, FileUp, AlignLeft, Target,
} from 'lucide-react'
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts'
import { format, differenceInCalendarDays } from 'date-fns'
import { fr as frLocale, enUS } from 'date-fns/locale'
import { Button, Card, Badge, ScoreChip, ScoreRing } from '../../components/ui'

type InputMode = 'text' | 'pdf'

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

function AddMaterialModal({ subjectId, onClose }: { subjectId: string; onClose: () => void }) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<InputMode>('text')
  const [form, setForm] = useState({ title: '', content: '' })
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [busy, setBusy] = useState<'idle' | 'reading' | 'saving'>('idle')
  const [extractError, setExtractError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()

  const createMaterial = useMutation({
    mutationFn: (data: {
      title: string; content: string; pdfPath?: string; pdfName?: string; pdfBytes?: number
    }) => api.post(`/subjects/${subjectId}/materials`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subject', subjectId] })
      queryClient.invalidateQueries({ queryKey: ['materials', subjectId] })
      onClose()
    },
  })

  const handlePdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setPdfFile(file)
    setExtractError('')
    if (!form.title) setForm((f) => ({ ...f, title: file.name.replace(/\.pdf$/i, '') }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (mode === 'text') {
      setBusy('saving')
      createMaterial.mutate(
        { title: form.title, content: form.content },
        { onSettled: () => setBusy('idle') },
      )
      return
    }
    if (!pdfFile) return
    try {
      setExtractError('')
      setBusy('reading')
      const fd = new FormData()
      fd.append('pdf', pdfFile)
      const { data } = await api.post('/materials/extract-pdf', fd)
      setBusy('saving')
      createMaterial.mutate(
        {
          title: form.title,
          content: data.text,
          pdfPath: data.pdfPath,
          pdfName: data.pdfName,
          pdfBytes: data.pdfBytes,
        },
        { onSettled: () => setBusy('idle') },
      )
    } catch (err: any) {
      setBusy('idle')
      setExtractError(
        err?.response?.data?.message
          || err.message
          || t('subjectDetail.addMaterialModal.failedPdf'),
      )
    }
  }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 50, padding: 16,
      }}
    >
      <div
        style={{
          background: '#fff', borderRadius: 20, padding: 28,
          width: '100%', maxWidth: 520, boxShadow: '0 20px 60px rgba(0,0,0,.18)',
          maxHeight: '90vh', overflowY: 'auto',
        }}
      >
        {/* Modal header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--fg-0)', margin: 0, fontFamily: 'var(--font-heading)' }}>
            {t('subjectDetail.addMaterialModal.title')}
          </h2>
          <button
            onClick={onClose}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--fg-3)', padding: 4, display: 'flex', alignItems: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Mode tabs */}
        <div
          style={{
            display: 'flex', gap: 4, marginBottom: 20,
            background: 'var(--surface-1)', padding: 4, borderRadius: 12,
          }}
        >
          <button
            type="button"
            onClick={() => { setMode('text'); setPdfFile(null); setForm({ title: '', content: '' }) }}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              padding: '8px 0', borderRadius: 8, fontSize: 13, fontWeight: 600,
              border: 'none', cursor: 'pointer', transition: 'all .15s',
              background: mode === 'text' ? '#fff' : 'transparent',
              color: mode === 'text' ? 'var(--brand-700)' : 'var(--fg-3)',
              boxShadow: mode === 'text' ? '0 1px 4px rgba(0,0,0,.08)' : 'none',
            }}
          >
            <AlignLeft size={14} />
            {t('subjectDetail.addMaterialModal.pasteNotes')}
          </button>
          <button
            type="button"
            onClick={() => { setMode('pdf'); setForm({ title: '', content: '' }) }}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              padding: '8px 0', borderRadius: 8, fontSize: 13, fontWeight: 600,
              border: 'none', cursor: 'pointer', transition: 'all .15s',
              background: mode === 'pdf' ? '#fff' : 'transparent',
              color: mode === 'pdf' ? 'var(--brand-700)' : 'var(--fg-3)',
              boxShadow: mode === 'pdf' ? '0 1px 4px rgba(0,0,0,.08)' : 'none',
            }}
          >
            <FileUp size={14} />
            {t('subjectDetail.addMaterialModal.uploadPdf')}
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Title field */}
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--fg-2)', marginBottom: 6 }}>
              {t('subjectDetail.addMaterialModal.titleLabel')}
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={t('subjectDetail.addMaterialModal.titlePlaceholder')}
              style={{
                width: '100%', boxSizing: 'border-box',
                padding: '10px 14px', fontSize: 14,
                border: '1px solid var(--border-2)', borderRadius: 10,
                outline: 'none', fontFamily: 'var(--font-body)',
                color: 'var(--fg-0)', background: '#fff',
                transition: 'border-color .15s, box-shadow .15s',
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = 'var(--brand-500)'
                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59,130,246,.18)'
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-2)'
                e.currentTarget.style.boxShadow = 'none'
              }}
            />
          </div>

          {/* PDF or text content */}
          {mode === 'pdf' ? (
            <div>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handlePdfChange}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy !== 'idle'}
                style={{
                  width: '100%', boxSizing: 'border-box',
                  border: `2px dashed ${pdfFile ? '#4ade80' : extractError ? '#fca5a5' : 'var(--border-2)'}`,
                  borderRadius: 12, padding: '32px 16px',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
                  cursor: busy !== 'idle' ? 'not-allowed' : 'pointer',
                  background: pdfFile ? '#f0fdf4' : extractError ? '#fef2f2' : 'transparent',
                  transition: 'all .15s',
                }}
              >
                {pdfFile ? (
                  <>
                    <FileText size={32} style={{ color: '#16a34a' }} />
                    <div style={{ textAlign: 'center' }}>
                      <p style={{ fontSize: 14, fontWeight: 600, color: '#15803d', margin: 0 }}>{pdfFile.name}</p>
                      <p style={{ fontSize: 12, color: '#16a34a', margin: '4px 0 0' }}>{formatBytes(pdfFile.size)}</p>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--fg-3)' }}>{t('subjectDetail.addMaterialModal.clickDifferent')}</span>
                  </>
                ) : (
                  <>
                    <Upload size={32} style={{ color: 'var(--fg-3)' }} />
                    <div style={{ textAlign: 'center' }}>
                      <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg-2)', margin: 0 }}>{t('subjectDetail.addMaterialModal.clickUpload')}</p>
                      <p style={{ fontSize: 12, color: 'var(--fg-3)', margin: '4px 0 0' }}>{t('subjectDetail.addMaterialModal.extractHint')}</p>
                    </div>
                  </>
                )}
              </button>
              {extractError && (
                <p style={{ fontSize: 12, color: 'var(--danger-700)', marginTop: 8 }}>{extractError}</p>
              )}
            </div>
          ) : (
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--fg-2)', marginBottom: 6 }}>
                {t('subjectDetail.addMaterialModal.notesLabel')}
              </label>
              <p style={{ fontSize: 12, color: 'var(--fg-3)', margin: '0 0 8px' }}>
                {t('subjectDetail.addMaterialModal.notesHint')}
              </p>
              <textarea
                required
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                rows={8}
                placeholder={t('subjectDetail.addMaterialModal.notesPlaceholder')}
                style={{
                  width: '100%', boxSizing: 'border-box',
                  padding: '10px 14px', fontSize: 14,
                  border: '1px solid var(--border-2)', borderRadius: 10,
                  outline: 'none', fontFamily: 'var(--font-body)',
                  color: 'var(--fg-0)', resize: 'none',
                  transition: 'border-color .15s, box-shadow .15s',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = 'var(--brand-500)'
                  e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59,130,246,.18)'
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border-2)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              />
            </div>
          )}

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: 12, paddingTop: 4 }}>
            <Button
              type="button"
              variant="secondary"
              full
              onClick={onClose}
            >
              {t('subjectDetail.addMaterialModal.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              full
              disabled={
                busy !== 'idle'
                || !form.title
                || (mode === 'text' ? !form.content : !pdfFile)
              }
            >
              {busy === 'reading'
                ? t('subjectDetail.addMaterialModal.readingDoc')
                : busy === 'saving'
                ? t('subjectDetail.addMaterialModal.thinking')
                : t('subjectDetail.addMaterialModal.save')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function SubjectDetail() {
  const { subjectId } = useParams<{ subjectId: string }>()
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const [showAddMaterial, setShowAddMaterial] = useState(false)
  const queryClient = useQueryClient()

  const dateLocale = i18n.language === 'fr' ? frLocale : enUS
  const browserLocale = i18n.language === 'fr' ? 'fr-FR' : 'en-US'

  const { data: subject, isLoading } = useQuery({
    queryKey: ['subject', subjectId],
    queryFn: () => api.get(`/subjects/${subjectId}`).then((r) => r.data),
  })

  const { data: history } = useQuery({
    queryKey: ['subject-history', subjectId],
    queryFn: () => api.get(`/analytics/subjects/${subjectId}/history`).then((r) => r.data),
  })

  const { data: materials = [] } = useQuery({
    queryKey: ['materials', subjectId],
    queryFn: () => api.get(`/subjects/${subjectId}/materials`).then((r) => r.data),
  })

  const { data: recitations = [] } = useQuery({
    queryKey: ['recitations-subject', subjectId],
    queryFn: () => api.get(`/recitations?subjectId=${subjectId}`).then((r) => r.data),
    enabled: !!subjectId,
  })

  const startSession = useMutation({
    mutationFn: () =>
      api.post('/sessions', { subjectId, sessionType: 'on_demand', questionCount: 5 }),
    onSuccess: (res) => navigate(`/session/${res.data.id}`),
  })

  const startExamNight = useMutation({
    mutationFn: () =>
      api.post('/sessions', { subjectId, sessionType: 'exam_night', questionCount: 10 }),
    onSuccess: (res) => navigate(`/session/${res.data.id}`),
  })

  const deleteMaterial = useMutation({
    mutationFn: (id: string) => api.delete(`/materials/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['materials', subjectId] }),
  })

  const discardSession = useMutation({
    mutationFn: (id: string) => api.delete(`/sessions/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['subject-history', subjectId] }),
  })

  const retakeSession = useMutation({
    mutationFn: (id: string) =>
      api.post(`/sessions/${id}/retake`).then((r) => r.data as { id: string }),
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: ['subject-history', subjectId] })
      navigate(`/session/${session.id}`)
    },
  })

  if (isLoading) {
    return (
      <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ height: 28, background: 'var(--surface-1)', borderRadius: 8, width: '33%' }} />
        <div style={{ height: 192, background: 'var(--surface-1)', borderRadius: 16 }} />
      </div>
    )
  }

  // ── Derived data ────────────────────────────────────────────────────────────
  const scoreHistory = (history?.scores || []).map((s: any) => ({
    date: format(new Date(s.recordedAt), 'MMM d', { locale: dateLocale }),
    score: s.score,
  }))

  const currentScore =
    scoreHistory.length > 0 ? scoreHistory[scoreHistory.length - 1].score : null

  const prevScore =
    scoreHistory.length > 1 ? scoreHistory[scoreHistory.length - 2].score : null

  const delta = currentScore !== null && prevScore !== null ? currentScore - prevScore : null

  const totalQuestionsAnswered =
    history?.sessions?.reduce((acc: number, s: any) => acc + (s.questionCount || 0), 0) ?? 0

  const examDays = subject?.examDate
    ? differenceInCalendarDays(new Date(subject.examDate), new Date())
    : null

  const retentionScore = subject?.retentionScore ?? currentScore ?? 0

  return (
    <div style={{ padding: '32px 32px 48px', maxWidth: 1100 }}>
      {/* Back button */}
      <Button
        variant="ghost"
        size="sm"
        icon={<ArrowLeft size={15} />}
        onClick={() => navigate(-1)}
        style={{ marginBottom: 16, marginLeft: -8 }}
      >
        {t('subjectDetail.backToCourses')}
      </Button>

      {/* ── Page header ───────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 28, gap: 16 }}>
        <div>
          {subject?.course?.name && (
            <Badge tone="neutral" style={{ marginBottom: 10 }}>
              {subject.course.name}
            </Badge>
          )}
          <h1 style={{
            fontFamily: 'var(--font-heading)',
            fontWeight: 700,
            fontSize: 32,
            letterSpacing: '-0.015em',
            color: 'var(--fg-0)',
            margin: '0 0 8px',
            lineHeight: 1.15,
          }}>
            {subject?.name}
          </h1>
          <p style={{ fontSize: 14, color: 'var(--fg-2)', margin: 0 }}>
            {subject?.topicsCount
              ? `${subject.topicsCount} ${t('subjectDetail.topics', { defaultValue: 'topics' })}`
              : null}
            {subject?.weakTopicsCount
              ? ` · ${subject.weakTopicsCount} ${t('subjectDetail.weakTopics', { defaultValue: 'weak' })}`
              : null}
            {subject?.lastStudiedAt
              ? ` · ${t('subjectDetail.lastStudied', { defaultValue: 'last studied' })} ${format(new Date(subject.lastStudiedAt), 'MMM d', { locale: dateLocale })}`
              : null}
          </p>
        </div>

        {/* CTA buttons */}
        <div style={{ display: 'flex', gap: 10, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <Button
            variant="secondary"
            size="md"
            icon={<Moon size={15} />}
            onClick={() => startExamNight.mutate()}
            disabled={startExamNight.isPending}
          >
            {t('subjectDetail.examNight')}
          </Button>
          <Button
            variant="primary"
            size="md"
            icon={<Play size={15} />}
            onClick={() => startSession.mutate()}
            disabled={startSession.isPending}
          >
            {startSession.isPending ? t('subjectDetail.generating') : t('subjectDetail.startSession')}
          </Button>
        </div>
      </div>

      {/* ── 3 stat cards ──────────────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginBottom: 24 }}>
        {/* 1 — Retention ring */}
        <Card padding={22} style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <ScoreRing
            score={retentionScore}
            size={96}
            thick={10}
            label={t('subjectDetail.retention', { defaultValue: 'retention' })}
          />
          <div>
            <div style={{
              fontSize: 11, color: 'var(--fg-3)', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6,
            }}>
              {t('subjectDetail.retention', { defaultValue: 'Retention' })}
            </div>
            {delta !== null && (
              <div style={{
                fontSize: 14, fontWeight: 700,
                color: delta >= 0 ? 'var(--success-600)' : 'var(--danger-600)',
              }}>
                {delta >= 0 ? '+' : ''}{delta}{t('subjectDetail.thisWeek', { defaultValue: ' this week' })}
              </div>
            )}
          </div>
        </Card>

        {/* 2 — Questions answered */}
        <Card padding={22}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Target size={17} style={{ color: 'var(--brand-600)', flexShrink: 0 }} />
            <span style={{
              fontSize: 11, fontWeight: 700, color: 'var(--fg-3)',
              textTransform: 'uppercase', letterSpacing: '.07em',
            }}>
              {t('subjectDetail.questionsAnswered', { defaultValue: 'Questions answered' })}
            </span>
          </div>
          <div style={{
            fontFamily: 'var(--font-heading)', fontWeight: 700,
            fontSize: 32, color: 'var(--fg-0)', lineHeight: 1,
          }}>
            {totalQuestionsAnswered.toLocaleString(browserLocale)}
          </div>
          <div style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 6 }}>
            {t('subjectDetail.totalSessions', { defaultValue: 'across all sessions' })}
          </div>
        </Card>

        {/* 3 — Exam countdown */}
        <Card padding={22}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Moon size={17} style={{ color: 'var(--accent-indigo-600, #4f46e5)', flexShrink: 0 }} />
            <span style={{
              fontSize: 11, fontWeight: 700, color: 'var(--fg-3)',
              textTransform: 'uppercase', letterSpacing: '.07em',
            }}>
              {t('subjectDetail.examIn', { defaultValue: 'Exam in' })}
            </span>
          </div>
          <div style={{
            fontFamily: 'var(--font-heading)', fontWeight: 700,
            fontSize: 32, color: 'var(--fg-0)', lineHeight: 1,
          }}>
            {examDays !== null
              ? <>{examDays}<span style={{ fontSize: 20, color: 'var(--fg-3)', fontWeight: 600 }}> days</span></>
              : <span style={{ color: 'var(--fg-3)' }}>—</span>}
          </div>
          <div style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 6 }}>
            USMLE Step 1
          </div>
        </Card>
      </div>

      {/* ── 2-col main layout ─────────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: 24 }}>

        {/* LEFT — charts + history tables */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* Score history chart */}
          {scoreHistory.length > 0 && (
            <Card padding={24}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--fg-0)', margin: 0 }}>
                  {t('subjectDetail.retentionHistory')}
                </h2>
                {currentScore !== null && (
                  <ScoreChip score={currentScore} size="md" />
                )}
              </div>
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={scoreHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-1)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--fg-3)' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--fg-3)' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v) => [`${v}%`, 'Score']}
                    contentStyle={{
                      borderRadius: 10, border: '1px solid var(--border-1)',
                      fontSize: 13, fontWeight: 600,
                    }}
                  />
                  <Line type="monotone" dataKey="score" stroke="var(--brand-600)" strokeWidth={2.5} dot={{ r: 3, fill: 'var(--brand-600)' }} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* Session history */}
          {(history?.sessions || []).length > 0 && (
            <Card padding={24}>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--fg-0)', margin: '0 0 16px' }}>
                {t('subjectDetail.sessionHistory')}
              </h2>
              <div>
                {history.sessions.map((s: any, idx: number) => {
                  const incomplete = s.score == null
                  const typeLabel = t(`subjectDetail.sessionType.${s.sessionType}`, { defaultValue: s.sessionType })
                  const isLast = idx === history.sessions.length - 1
                  return (
                    <div
                      key={s.id}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '11px 0',
                        borderBottom: isLast ? 'none' : '1px solid var(--border-1)',
                      }}
                    >
                      <div>
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-0)' }}>
                          {format(new Date(s.startedAt), 'MMM d, yyyy', { locale: dateLocale })}
                        </span>
                        <span style={{ fontSize: 12, color: 'var(--fg-3)', marginLeft: 8 }}>
                          {s.questionCount} {t('subjectDetail.questionsLabel')} · {typeLabel}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {incomplete ? (
                          <>
                            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--danger-600)' }}>
                              {t('subjectDetail.inProgress')}
                            </span>
                            <button
                              onClick={() => navigate(`/session/${s.id}`)}
                              style={{
                                background: 'none', border: 'none', cursor: 'pointer',
                                fontSize: 12, fontWeight: 600, color: 'var(--brand-600)',
                                padding: 0,
                              }}
                            >
                              {t('subjectDetail.resume')}
                            </button>
                          </>
                        ) : (
                          <ScoreChip score={s.score ?? 0} size="sm" />
                        )}
                        <button
                          onClick={() => retakeSession.mutate(s.id)}
                          disabled={retakeSession.isPending}
                          style={{
                            background: 'none', border: 'none', cursor: 'pointer',
                            fontSize: 12, fontWeight: 600, color: 'var(--fg-2)',
                            padding: 0, opacity: retakeSession.isPending ? 0.5 : 1,
                          }}
                        >
                          {t('subjectDetail.retake')}
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(t('subjectDetail.discardConfirm'))) {
                              discardSession.mutate(s.id)
                            }
                          }}
                          style={{
                            background: 'none', border: 'none', cursor: 'pointer',
                            fontSize: 12, fontWeight: 600, color: 'var(--fg-3)',
                            padding: 0,
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--danger-600)')}
                          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--fg-3)')}
                        >
                          {t('subjectDetail.discard')}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          )}

          {/* Recitation history */}
          {recitations.length > 0 && (
            <Card padding={24}>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--fg-0)', margin: '0 0 16px' }}>
                {t('subjectDetail.recitationHistory')}
              </h2>
              <div>
                {recitations.map((r: any, idx: number) => {
                  const isLast = idx === recitations.length - 1
                  return (
                    <div
                      key={r.id}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '11px 0',
                        borderBottom: isLast ? 'none' : '1px solid var(--border-1)',
                      }}
                    >
                      <div>
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-0)' }}>
                          {format(new Date(r.createdAt), 'MMM d, yyyy', { locale: dateLocale })}
                        </span>
                        <span style={{ fontSize: 12, color: 'var(--fg-3)', marginLeft: 8 }}>
                          {r.material?.title || t('subjectDetail.studyMaterials')} ·{' '}
                          {Math.floor(r.durationSeconds / 60)}m{r.durationSeconds % 60}s
                        </span>
                      </div>
                      <ScoreChip score={Math.round(r.score)} size="sm" />
                    </div>
                  )
                })}
              </div>
            </Card>
          )}
        </div>

        {/* RIGHT — Study materials sidebar */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--fg-0)', margin: 0 }}>
              {t('subjectDetail.studyMaterials')}
            </h2>
            <button
              onClick={() => setShowAddMaterial(true)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 4,
                background: 'none', border: 'none', cursor: 'pointer',
                fontSize: 12, fontWeight: 600, color: 'var(--brand-600)', padding: 0,
              }}
            >
              <Plus size={14} />
              {t('subjectDetail.addShort')}
            </button>
          </div>

          {materials.length === 0 ? (
            <div style={{
              background: 'var(--surface-1)',
              border: '1.5px dashed var(--border-1)',
              borderRadius: 14, padding: 24, textAlign: 'center',
            }}>
              <FileText size={30} style={{ color: 'var(--border-1)', marginBottom: 8 }} />
              <p style={{ fontSize: 12, color: 'var(--fg-3)', margin: '0 0 12px' }}>
                {t('subjectDetail.emptyMaterialsHint')}
              </p>
              <button
                onClick={() => setShowAddMaterial(true)}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 12, fontWeight: 600, color: 'var(--brand-600)', padding: 0,
                }}
              >
                {t('subjectDetail.addMaterial')}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {materials.map((m: any) => (
                <Card key={m.id} padding={14}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0 }}>
                      <FileText size={15} style={{ color: 'var(--brand-600)', marginTop: 2, flexShrink: 0 }} />
                      <div style={{ minWidth: 0 }}>
                        <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-0)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {m.title}
                        </p>
                        <p style={{ fontSize: 11, color: 'var(--fg-3)', margin: '3px 0 0' }}>
                          {new Date(m.createdAt).toLocaleDateString(browserLocale)}
                          {m.content && (
                            <span style={{ marginLeft: 4 }}>
                              · {m.content.split(/\s+/).length.toLocaleString()} {t('subjectDetail.words')}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => deleteMaterial.mutate(m.id)}
                      style={{
                        background: 'none', border: 'none', cursor: 'pointer',
                        color: 'var(--fg-3)', padding: 0, flexShrink: 0,
                        display: 'flex', alignItems: 'center',
                        transition: 'color .15s',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--danger-600)')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--fg-3)')}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  {/* Recite button */}
                  <Button
                    variant="ghost"
                    size="sm"
                    full
                    icon={<Mic size={13} />}
                    onClick={() => navigate(`/recite/${m.id}`)}
                    style={{
                      borderColor: 'var(--accent-purple-200)',
                      color: 'var(--accent-purple-700)',
                      border: '1px solid var(--accent-purple-200)',
                    }}
                  >
                    {t('subjectDetail.reciteTest')}
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {showAddMaterial && (
        <AddMaterialModal subjectId={subjectId!} onClose={() => setShowAddMaterial(false)} />
      )}
    </div>
  )
}
