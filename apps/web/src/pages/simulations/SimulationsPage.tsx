import { useState, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Stethoscope, BookOpen, Upload, ChevronDown,
  Loader2, RotateCcw, CheckCircle2, XCircle, AlertCircle,
  FlaskConical, Activity, User, Pill, ClipboardList, Brain,
  Sparkles, Send, Target, AlertTriangle,
} from 'lucide-react'
import api from '../../api/client'
import { Button, Card, Badge, ScoreChip } from '../../components/ui'

type Step = 'source' | 'generating' | 'case' | 'submitting' | 'result'
type SourceType = 'course' | 'subject' | 'text'

interface CaseSimulation {
  simulationId?: string
  patientInfo: { age: number; gender: string; occupation: string; chiefComplaint: string }
  historyOfPresentIllness: string
  pastMedicalHistory: string[]
  medications: string[]
  vitalSigns: { bloodPressure: string; heartRate: string; respiratoryRate: string; temperature: string; oxygenSaturation: string }
  physicalExamination: { general: string; cardiovascular: string; respiratory: string; abdomen: string; other: string }
  investigations: { test: string; result: string }[]
  difficulty: string
}

interface Evaluation {
  score: number
  isCorrect: boolean
  verdict: string
  feedback: string
  strengths: string[]
  improvements: string[]
  explanation: string
  keyLearning: string
  correctDiagnosis?: string
  differentialDiagnoses?: string[]
  keyTeachingPoints?: string[]
}

// ─── Section component ───────────────────────────────────────────────────────
function Section({ id, icon, title, children, open, onToggle }: {
  id: string; icon: React.ReactNode; title: string;
  children: React.ReactNode; open: boolean; onToggle: () => void;
}) {
  return (
    <div style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 14, overflow: 'hidden' }}>
      <button onClick={onToggle} style={{
        width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 18px', background: 'transparent', border: 'none', cursor: 'pointer',
        fontFamily: 'var(--font-body)', textAlign: 'left',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ color: 'var(--brand-600)' }}>{icon}</div>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 15.5, color: 'var(--fg-0)' }}>{title}</span>
        </div>
        <ChevronDown size={18} color="var(--fg-4, #9ca3af)"
          style={{ transform: open ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform .2s' }} />
      </button>
      {open && (
        <div style={{ padding: '0 18px 18px', borderTop: '1px solid var(--border-1)', paddingTop: 14 }}>
          {children}
        </div>
      )}
    </div>
  )
}

// ─── Main page ───────────────────────────────────────────────────────────────
export default function SimulationsPage() {
  const { t } = useTranslation()

  // ── Multi-step state ──────────────────────────────────────────────────────
  const [step, setStep] = useState<Step>('source')
  const [sourceType, setSourceType] = useState<SourceType>('course')
  const [selectedCourseId, setSelectedCourseId] = useState('')
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [textTopic, setTextTopic] = useState('')
  const [textContent, setTextContent] = useState('')
  const [caseData, setCaseData] = useState<CaseSimulation | null>(null)
  const [diagnosis, setDiagnosis] = useState('')
  const [reasoning, setReasoning] = useState('')
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null)
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ── Section collapse state ────────────────────────────────────────────────
  const [openSections, setOpenSections] = useState({ hpi: true, pmh: true, meds: true, exam: true, labs: true })
  const toggleSection = (k: string) => setOpenSections(s => ({ ...s, [k]: !s[k as keyof typeof s] }))

  // ── Queries ───────────────────────────────────────────────────────────────
  const { data: courses = [] } = useQuery<any[]>({
    queryKey: ['courses'],
    queryFn: () => api.get('/courses').then((r) => r.data),
  })

  const { data: subjects = [] } = useQuery<any[]>({
    queryKey: ['subjects-for-sim', selectedCourseId],
    queryFn: () =>
      selectedCourseId
        ? api.get(`/courses/${selectedCourseId}/subjects`).then((r) => r.data)
        : Promise.resolve([]),
    enabled: !!selectedCourseId && sourceType === 'subject',
  })

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    const topic = file.name.replace(/\.[^/.]+$/, '')
    if (!textTopic) setTextTopic(topic)

    if (file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf') {
      try {
        const form = new FormData()
        form.append('pdf', file)
        const { data } = await api.post('/materials/extract-pdf', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        setTextContent(data.text as string)
      } catch {
        setError(t('simulations.pdfExtractError'))
      }
    } else {
      const text = await file.text()
      setTextContent(text)
    }
  }

  const generateCase = async () => {
    setError('')
    setStep('generating')
    try {
      let data: CaseSimulation
      if (sourceType === 'subject' && selectedSubjectId) {
        data = await api.post(`/simulations/generate/subject/${selectedSubjectId}`).then((r) => r.data)
      } else if (sourceType === 'course' && selectedCourseId) {
        data = await api.post(`/simulations/generate/course/${selectedCourseId}`).then((r) => r.data)
      } else {
        data = await api.post('/simulations/generate/text', { topic: textTopic, content: textContent }).then((r) => r.data)
      }
      setCaseData(data)
      setStep('case')
    } catch {
      setError(t('simulations.failedGenerate'))
      setStep('source')
    }
  }

  const submitDiagnosis = async () => {
    if (!diagnosis.trim() || !caseData) return
    setStep('submitting')
    try {
      const result = await api.post('/simulations/evaluate', {
        simulationId: caseData.simulationId,
        studentDiagnosis: diagnosis,
        studentReasoning: reasoning,
      }).then((r) => r.data)
      setEvaluation(result)
      setStep('result')
    } catch {
      setError(t('simulations.failedEvaluate'))
      setStep('case')
    }
  }

  const reset = () => {
    setStep('source'); setCaseData(null); setEvaluation(null)
    setDiagnosis(''); setReasoning(''); setError('')
    setSelectedCourseId(''); setSelectedSubjectId('')
    setTextTopic(''); setTextContent('')
  }

  const canGenerate =
    (sourceType === 'course' && selectedCourseId) ||
    (sourceType === 'subject' && selectedSubjectId) ||
    (sourceType === 'text' && textTopic)

  const SOURCE_TYPES = [
    { id: 'course' as SourceType, label: t('simulations.myCourses'), icon: BookOpen, desc: t('simulations.pickCourse') },
    { id: 'subject' as SourceType, label: t('simulations.mySubjects'), icon: ClipboardList, desc: t('simulations.pickSubject') },
    { id: 'text' as SourceType, label: t('simulations.uploadPaste'), icon: Upload, desc: t('simulations.fileOrText') },
  ]

  // ── Inline focus/blur helpers ─────────────────────────────────────────────
  const inputFocus = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    e.target.style.borderColor = 'var(--brand-500)'
    e.target.style.boxShadow = '0 0 0 3px rgba(59,130,246,.18)'
    e.target.style.outline = 'none'
  }
  const inputBlur = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    e.target.style.borderColor = 'var(--border-2)'
    e.target.style.boxShadow = 'none'
  }

  const inputBase: React.CSSProperties = {
    width: '100%', border: '1px solid var(--border-2)', borderRadius: 10,
    padding: '10px 14px', fontSize: 14, fontFamily: 'var(--font-body)',
    background: '#fff', boxSizing: 'border-box', outline: 'none',
  }

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div style={{ padding: 24, maxWidth: 900 }}>

      {/* ── Error banner ──────────────────────────────────────────────── */}
      {error && (
        <div style={{
          marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10,
          background: '#fef2f2', border: '1px solid #fecaca',
          color: 'var(--danger-700)', borderRadius: 12, padding: '12px 16px', fontSize: 14,
        }}>
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          {error}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════
          STEP: source
         ════════════════════════════════════════════════════════════════ */}
      {step === 'source' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* Page header */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--brand-600)' }}>
              <Stethoscope size={22} />
              <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 26, margin: 0, color: 'var(--fg-0)', letterSpacing: '-0.015em' }}>
                {t('simulations.title')}
              </h1>
            </div>
            <p style={{ fontSize: 14, color: 'var(--fg-2)', marginTop: 6, marginBottom: 0 }}>
              {t('simulations.subtitle')}
            </p>
          </div>

          {/* Source selection card */}
          <Card padding={20}>
            <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-2)', marginBottom: 14, marginTop: 0 }}>
              {t('simulations.chooseSource')}
            </p>

            {/* Source type tabs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
              {SOURCE_TYPES.map((tp) => {
                const active = sourceType === tp.id
                return (
                  <button
                    key={tp.id}
                    onClick={() => setSourceType(tp.id)}
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                      padding: '16px 12px', borderRadius: 12,
                      border: active ? '2px solid var(--brand-500)' : '2px solid var(--border-1)',
                      background: active ? '#eff6ff' : '#fff',
                      cursor: 'pointer', transition: 'all .15s',
                    }}
                  >
                    <tp.icon size={20} color={active ? 'var(--brand-600)' : 'var(--fg-3)'} />
                    <span style={{ fontSize: 13, fontWeight: 700, color: active ? 'var(--brand-700)' : 'var(--fg-1)' }}>
                      {tp.label}
                    </span>
                    {active && (
                      <Badge tone="brand" style={{ fontSize: 10, padding: '2px 8px' }}>
                        {tp.desc}
                      </Badge>
                    )}
                    {!active && (
                      <span style={{ fontSize: 11, color: 'var(--fg-3)' }}>{tp.desc}</span>
                    )}
                  </button>
                )
              })}
            </div>

            {/* Course picker */}
            {sourceType === 'course' && (
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.05em' }}>
                  {t('simulations.selectCourse')}
                </label>
                {courses.length === 0 ? (
                  <p style={{ fontSize: 14, color: 'var(--fg-3)', fontStyle: 'italic' }}>{t('simulations.noCoursesYet')}</p>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {courses.map((c: any) => (
                      <button key={c.id} onClick={() => setSelectedCourseId(c.id)} style={{
                        textAlign: 'left', padding: '12px 14px', borderRadius: 10,
                        border: selectedCourseId === c.id ? '2px solid var(--brand-500)' : '1px solid var(--border-1)',
                        background: selectedCourseId === c.id ? '#eff6ff' : '#fff',
                        cursor: 'pointer', transition: 'all .15s',
                      }}>
                        <p style={{ fontSize: 13, fontWeight: 700, margin: 0, color: selectedCourseId === c.id ? 'var(--brand-800)' : 'var(--fg-0)' }}>
                          {c.name}
                        </p>
                        <p style={{ fontSize: 12, color: 'var(--fg-3)', margin: '3px 0 0' }}>
                          {c.subjects?.length ?? 0} {t('courses.subjects')}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Subject picker */}
            {sourceType === 'subject' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.05em' }}>
                    {t('simulations.selectCourseFirst')}
                  </label>
                  <select
                    value={selectedCourseId}
                    onChange={(e) => { setSelectedCourseId(e.target.value); setSelectedSubjectId('') }}
                    style={inputBase}
                    onFocus={inputFocus}
                    onBlur={inputBlur}
                  >
                    <option value="">--</option>
                    {courses.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                {selectedCourseId && (
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.05em' }}>
                      {t('simulations.pickSubjectLabel')}
                    </label>
                    {subjects.length === 0 ? (
                      <p style={{ fontSize: 14, color: 'var(--fg-3)', fontStyle: 'italic' }}>{t('simulations.noSubjectsYet')}</p>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        {subjects.map((s: any) => (
                          <button key={s.id} onClick={() => setSelectedSubjectId(s.id)} style={{
                            textAlign: 'left', padding: '12px 14px', borderRadius: 10,
                            border: selectedSubjectId === s.id ? '2px solid var(--brand-500)' : '1px solid var(--border-1)',
                            background: selectedSubjectId === s.id ? '#eff6ff' : '#fff',
                            cursor: 'pointer', transition: 'all .15s',
                          }}>
                            <p style={{ fontSize: 13, fontWeight: 700, margin: 0, color: selectedSubjectId === s.id ? 'var(--brand-800)' : 'var(--fg-0)' }}>
                              {s.name}
                            </p>
                            <p style={{ fontSize: 12, color: 'var(--fg-3)', margin: '3px 0 0' }}>
                              {s.materials?.length ?? 0} {t('courses.materials')}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Text / upload */}
            {sourceType === 'text' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.05em' }}>
                    {t('simulations.topic')}
                  </label>
                  <input
                    value={textTopic}
                    onChange={(e) => setTextTopic(e.target.value)}
                    placeholder={t('simulations.topicPlaceholder')}
                    style={inputBase}
                    onFocus={inputFocus}
                    onBlur={inputBlur}
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>
                      {t('simulations.pasteNotes')}
                    </label>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--brand-600)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                    >
                      <Upload size={13} /> {t('simulations.uploadFile')}
                    </button>
                  </div>
                  <input ref={fileInputRef} type="file" accept=".txt,.pdf,.md" style={{ display: 'none' }} onChange={handleFileUpload} />
                  <textarea
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                    rows={5}
                    placeholder={t('simulations.pasteNotesPlaceholder')}
                    style={{ ...inputBase, resize: 'vertical' }}
                    onFocus={inputFocus}
                    onBlur={inputBlur}
                  />
                </div>
              </div>
            )}
          </Card>

          {/* Generate button */}
          <Button variant="primary" size="lg" full disabled={!canGenerate} onClick={generateCase}
            icon={<Sparkles size={16} />}>
            {t('simulations.generateCase')}
          </Button>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════
          STEP: generating
         ════════════════════════════════════════════════════════════════ */}
      {step === 'generating' && (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          background: '#fff', border: '1px solid var(--border-1)', borderRadius: 18,
          padding: '80px 40px', gap: 18,
        }}>
          <div style={{
            width: 60, height: 60, borderRadius: 18,
            background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Loader2 size={28} color="var(--brand-600)" style={{ animation: 'spin 1s linear infinite' }} />
          </div>
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 18, color: 'var(--fg-0)', margin: 0 }}>
              {t('simulations.generating')}
            </p>
            <p style={{ fontSize: 14, color: 'var(--fg-3)', marginTop: 6, marginBottom: 0 }}>
              {t('simulations.generatingSubtitle')}
            </p>
          </div>
          <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════
          STEP: case / submitting
         ════════════════════════════════════════════════════════════════ */}
      {(step === 'case' || step === 'submitting') && caseData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--brand-600)' }}>
                <Stethoscope size={22} />
                <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 26, margin: 0, color: 'var(--fg-0)', letterSpacing: '-0.015em' }}>
                  {t('simulations.title')}
                </h1>
              </div>
              <p style={{ fontSize: 14, color: 'var(--fg-2)', marginTop: 6, marginBottom: 0 }}>
                {t('simulations.subtitle')}
              </p>
            </div>
            <Button variant="secondary" size="md" icon={<RotateCcw size={14} />} onClick={reset}>
              {t('simulations.newCase')}
            </Button>
          </div>

          {/* Patient hero card */}
          <div style={{
            marginTop: 8,
            background: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)',
            borderRadius: 18, padding: 24, color: '#fff',
            boxShadow: '0 8px 24px rgba(37,99,235,.2)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, opacity: 0.9, fontSize: 13, fontWeight: 500 }}>
                <User size={14} /> {t('simulations.patient')}
              </div>
              <Badge tone="neutral" style={{
                background: 'rgba(255,255,255,.18)', color: '#fff',
                border: '1px solid rgba(255,255,255,.25)',
                fontSize: 10, textTransform: 'uppercase', letterSpacing: '.06em',
              }}>
                {caseData.difficulty}
              </Badge>
            </div>
            <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 22, letterSpacing: '-0.01em' }}>
              {caseData.patientInfo.age}y {caseData.patientInfo.gender} · {caseData.patientInfo.occupation}
            </div>
            <div style={{ fontSize: 15, opacity: 0.92, marginTop: 6, lineHeight: 1.55 }}>
              "{caseData.patientInfo.chiefComplaint}"
            </div>
          </div>

          {/* Vitals strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
            {[
              { label: 'BP', value: caseData.vitalSigns.bloodPressure },
              { label: 'HR', value: caseData.vitalSigns.heartRate },
              { label: 'RR', value: caseData.vitalSigns.respiratoryRate },
              { label: 'T°', value: caseData.vitalSigns.temperature },
              { label: 'SpO₂', value: caseData.vitalSigns.oxygenSaturation },
            ].map((v) => (
              <div key={v.label} style={{
                background: '#fff', border: '1px solid #dbeafe', borderRadius: 12,
                padding: '12px 14px', textAlign: 'center',
              }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--brand-600)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 4 }}>
                  {v.label}
                </div>
                <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 15, color: 'var(--fg-0)', fontVariantNumeric: 'tabular-nums' }}>
                  {v.value}
                </div>
              </div>
            ))}
          </div>

          {/* Case sections */}
          {caseData.historyOfPresentIllness && (
            <Section id="hpi" icon={<ClipboardList size={17} />} title={t('simulations.historyTitle')}
              open={openSections.hpi} onToggle={() => toggleSection('hpi')}>
              <p style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--fg-1)', margin: 0 }}>
                {caseData.historyOfPresentIllness}
              </p>
            </Section>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {caseData.pastMedicalHistory?.length > 0 && (
              <Section id="pmh" icon={<Activity size={17} />} title={t('simulations.pastHistory')}
                open={openSections.pmh} onToggle={() => toggleSection('pmh')}>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {caseData.pastMedicalHistory.map((item, i) => (
                    <li key={i} style={{ display: 'flex', gap: 8, fontSize: 13.5, color: 'var(--fg-1)', lineHeight: 1.55 }}>
                      <span style={{ color: 'var(--brand-500)', fontWeight: 700, flexShrink: 0 }}>·</span> {item}
                    </li>
                  ))}
                </ul>
              </Section>
            )}
            {caseData.medications?.length > 0 && (
              <Section id="meds" icon={<Pill size={17} />} title={t('simulations.medications')}
                open={openSections.meds} onToggle={() => toggleSection('meds')}>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {caseData.medications.map((m, i) => (
                    <li key={i} style={{ display: 'flex', gap: 8, fontSize: 13.5, color: 'var(--fg-1)', lineHeight: 1.55 }}>
                      <span style={{ color: 'var(--brand-500)', fontWeight: 700, flexShrink: 0 }}>·</span> {m}
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>

          <Section id="exam" icon={<User size={17} />} title={t('simulations.physicalExam')}
            open={openSections.exam} onToggle={() => toggleSection('exam')}>
            <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '10px 16px', fontSize: 13.5, lineHeight: 1.55 }}>
              {Object.entries(caseData.physicalExamination).map(([key, val]) => (
                <div key={key} style={{ display: 'contents' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.05em', paddingTop: 2 }}>
                    {key}
                  </div>
                  <div style={{ color: 'var(--fg-1)' }}>{val}</div>
                </div>
              ))}
            </div>
          </Section>

          {caseData.investigations?.length > 0 && (
            <Section id="labs" icon={<FlaskConical size={17} />} title={t('simulations.investigations')}
              open={openSections.labs} onToggle={() => toggleSection('labs')}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {caseData.investigations.map((inv, i) => (
                  <div key={i} style={{
                    border: '1px solid var(--border-1)', borderRadius: 10, padding: '12px 14px', background: '#fff',
                  }}>
                    <p style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', margin: '0 0 5px' }}>
                      {inv.test}
                    </p>
                    <p style={{ fontSize: 13.5, color: 'var(--fg-0)', fontWeight: 600, margin: 0 }}>
                      {inv.result}
                    </p>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Diagnosis panel */}
          <div style={{
            marginTop: 4, background: '#fff',
            border: '2px solid var(--brand-500)', borderRadius: 18, padding: 24,
            boxShadow: '0 8px 24px rgba(59,130,246,.08)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <Target size={18} color="var(--brand-600)" />
              <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 18, margin: 0, color: 'var(--fg-0)' }}>
                {t('simulations.yourDiagnosis')}
              </h3>
            </div>
            <p style={{ fontSize: 13, color: 'var(--fg-3)', margin: '0 0 20px' }}>
              {t('simulations.diagnosisHint', 'Commit to a working diagnosis — we\'ll grade your reasoning, not just the label.')}
            </p>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-1)' }}>
                {t('simulations.diagnosisLabel')} <span style={{ color: 'var(--danger-700)' }}>*</span>
              </span>
              <input
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder={t('simulations.diagnosisPlaceholder')}
                style={inputBase}
                onFocus={inputFocus}
                onBlur={inputBlur}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 20 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-1)' }}>
                {t('simulations.reasoningLabel')}
              </span>
              <textarea
                value={reasoning}
                onChange={(e) => setReasoning(e.target.value)}
                rows={4}
                placeholder={t('simulations.reasoningPlaceholder')}
                style={{ ...inputBase, resize: 'vertical' }}
                onFocus={inputFocus}
                onBlur={inputBlur}
              />
            </label>

            <Button
              variant="primary" size="lg" full
              icon={step === 'submitting' ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={16} />}
              disabled={!diagnosis.trim() || step === 'submitting'}
              onClick={submitDiagnosis}
            >
              {step === 'submitting' ? t('simulations.evaluating') : t('simulations.submitDiagnosis')}
            </Button>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════
          STEP: result
         ════════════════════════════════════════════════════════════════ */}
      {step === 'result' && evaluation && caseData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* Score hero card */}
          <Card style={{
            background: evaluation.score >= 70
              ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)'
              : evaluation.score >= 40
              ? 'linear-gradient(135deg, #d97706 0%, #b45309 100%)'
              : 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
            border: 'none', color: '#fff',
          }} padding={24}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: 13, opacity: 0.8, fontWeight: 500, margin: '0 0 8px' }}>
                  {t('simulations.yourResult')}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  {evaluation.isCorrect
                    ? <CheckCircle2 size={36} />
                    : evaluation.score >= 40
                    ? <AlertCircle size={36} />
                    : <XCircle size={36} />}
                  <div>
                    <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: 22, margin: 0 }}>
                      {evaluation.verdict}
                    </h2>
                    <p style={{ fontSize: 14, opacity: 0.85, margin: '4px 0 0' }}>{evaluation.feedback}</p>
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'center', paddingLeft: 24 }}>
                <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 900, fontSize: 52, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                  {evaluation.score}
                </div>
                <div style={{ fontSize: 13, opacity: 0.7 }}>/ 100</div>
              </div>
            </div>
          </Card>

          {/* Correct diagnosis */}
          <Card padding={20}>
            <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.07em', margin: '0 0 4px' }}>
              {t('simulations.correctDiagnosis')}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <p style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 20, color: 'var(--fg-0)', margin: 0 }}>
                {evaluation.correctDiagnosis}
              </p>
              <ScoreChip score={evaluation.score} size="md" />
            </div>
            <p style={{ fontSize: 14, color: 'var(--fg-1)', lineHeight: 1.65, margin: 0 }}>
              {evaluation.explanation}
            </p>
          </Card>

          {/* Strengths + improvements */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Card padding={18} style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
              <h4 style={{ fontSize: 13, fontWeight: 700, color: '#15803d', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={15} color="#16a34a" /> {t('simulations.gotRight')}
              </h4>
              {evaluation.strengths.length > 0 ? (
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {evaluation.strengths.map((s, i) => (
                    <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                      <Badge tone="success" style={{ flexShrink: 0, marginTop: 1, fontSize: 10, padding: '2px 6px' }}>✓</Badge>
                      <span style={{ fontSize: 13.5, color: '#166534', lineHeight: 1.5 }}>{s}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p style={{ fontSize: 13, color: '#16a34a', fontStyle: 'italic', margin: 0 }}>{t('simulations.keepPracticing')}</p>
              )}
            </Card>

            <Card padding={18} style={{ background: '#fff7ed', border: '1px solid #fed7aa' }}>
              <h4 style={{ fontSize: 13, fontWeight: 700, color: '#c2410c', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={15} color="#d97706" /> {t('simulations.improve')}
              </h4>
              {evaluation.improvements.length > 0 ? (
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {evaluation.improvements.map((s, i) => (
                    <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                      <Badge tone="warn" style={{ flexShrink: 0, marginTop: 1, fontSize: 10, padding: '2px 6px' }}>→</Badge>
                      <span style={{ fontSize: 13.5, color: '#92400e', lineHeight: 1.5 }}>{s}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p style={{ fontSize: 13, color: '#c2410c', fontStyle: 'italic', margin: 0 }}>{t('simulations.nothingToImprove')}</p>
              )}
            </Card>
          </div>

          {/* Key learning */}
          <Card padding={18} style={{ background: '#eff6ff', border: '1px solid #bfdbfe' }}>
            <div style={{ display: 'flex', gap: 14 }}>
              <Brain size={20} color="var(--brand-500)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--brand-600)', textTransform: 'uppercase', letterSpacing: '.07em', margin: '0 0 4px' }}>
                  {t('simulations.keyLearning')}
                </p>
                <p style={{ fontSize: 14, color: '#1e3a8a', lineHeight: 1.65, margin: 0 }}>{evaluation.keyLearning}</p>
              </div>
            </div>
          </Card>

          {/* Differential diagnoses */}
          {evaluation.differentialDiagnoses && evaluation.differentialDiagnoses.length > 0 && (
            <Card padding={18}>
              <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.07em', margin: '0 0 10px' }}>
                {t('simulations.differentials')}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {evaluation.differentialDiagnoses.map((d, i) => (
                  <Badge key={i} tone="neutral">{d}</Badge>
                ))}
              </div>
            </Card>
          )}

          {/* Key teaching points */}
          {evaluation.keyTeachingPoints && evaluation.keyTeachingPoints.length > 0 && (
            <Card padding={18}>
              <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.07em', margin: '0 0 10px' }}>
                {t('simulations.teachingPoints')}
              </p>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {evaluation.keyTeachingPoints.map((pt, i) => (
                  <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <Sparkles size={14} color="var(--brand-400)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span style={{ fontSize: 13.5, color: 'var(--fg-1)', lineHeight: 1.55 }}>{pt}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* Try another */}
          <Button variant="primary" size="lg" full icon={<RotateCcw size={16} />} onClick={reset}>
            {t('simulations.tryAnother')}
          </Button>
        </div>
      )}
    </div>
  )
}
