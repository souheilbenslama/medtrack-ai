import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import api from '../../api/client'
import { ArrowLeft, Clock, Check, X, XCircle, ChevronRight, RotateCcw, Flame, TrendingUp } from 'lucide-react'
import type { QuizQuestion } from '@medtrack/shared'
import { Button, Card, Badge, ScoreRing } from '../../components/ui'

type Question = Pick<
  QuizQuestion,
  | 'id'
  | 'questionText'
  | 'questionType'
  | 'options'
  | 'correctAnswer'
  | 'userAnswer'
  | 'isCorrect'
  | 'explanation'
>

// ─── ConfidenceSlider ───────────────────────────────────────────
function ConfidenceSlider({
  value,
  onChange,
}: {
  value: number
  onChange: (v: number) => void
}) {
  const { t } = useTranslation()
  const labels = [
    '',
    t('session.confidence.noIdea'),
    t('session.confidence.guessing'),
    t('session.confidence.unsure'),
    t('session.confidence.fairly'),
    t('session.confidence.certain'),
  ]
  return (
    <div style={{ marginTop: 16 }}>
      <p style={{ fontSize: 12, color: 'var(--fg-3)', marginBottom: 8, fontWeight: 500 }}>
        {t('session.confidenceQ')}
      </p>
      <div style={{ display: 'flex', gap: 8 }}>
        {[1, 2, 3, 4, 5].map((v) => (
          <button
            key={v}
            onClick={() => onChange(v)}
            style={{
              flex: 1,
              padding: '8px 4px',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 500,
              border: '1px solid transparent',
              cursor: 'pointer',
              transition: 'all .15s',
              background: value === v ? 'var(--brand-600)' : 'var(--surface-1)',
              color: value === v ? '#fff' : 'var(--fg-2)',
            }}
          >
            {labels[v]}
          </button>
        ))}
      </div>
    </div>
  )
}

// ─── Botanical SVG ──────────────────────────────────────────────
function BotanicalSvg() {
  return (
    <svg
      viewBox="0 0 140 160"
      width="120"
      height="140"
      aria-hidden="true"
      style={{ position: 'absolute', top: -10, right: -80, opacity: 0.7, pointerEvents: 'none' }}
    >
      <defs>
        <linearGradient id="leafGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#bbf7d0" />
          <stop offset="100%" stopColor="#4ade80" />
        </linearGradient>
      </defs>
      <path d="M70 160 Q70 110 70 70" stroke="#16a34a" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M70 72 Q30 55 18 88 Q45 92 70 72 Z" fill="url(#leafGrad)" stroke="#16a34a" strokeWidth="1.2" />
      <path d="M70 70 Q110 55 124 82 Q96 92 70 72 Z" fill="url(#leafGrad)" stroke="#16a34a" strokeWidth="1.2" />
      <path d="M70 70 Q82 30 98 18 Q92 48 72 70 Z" fill="url(#leafGrad)" stroke="#16a34a" strokeWidth="1.2" />
      <path d="M70 72 L32 82 M70 72 L108 78 M72 68 L92 36" stroke="#16a34a" strokeWidth="0.8" fill="none" opacity="0.6" />
    </svg>
  )
}

// ─── SessionPage ────────────────────────────────────────────────
export default function SessionPage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()

  const [currentIdx, setCurrentIdx] = useState(-1)
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [confidence, setConfidence] = useState(3)
  const [sessionResult, setSessionResult] = useState<any>(null)
  const [correctCount, setCorrectCount] = useState(0)
  const [wrongCount, setWrongCount] = useState(0)

  // Timer
  const [elapsed, setElapsed] = useState(0)
  const startTimeRef = useRef(Date.now())
  useEffect(() => {
    const id = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [])
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const ss = String(elapsed % 60).padStart(2, '0')

  // gcTime:0 — discard cache on unmount so stale data never seeds the seek index.
  // staleTime:Infinity — no background refetches while the user is mid-session.
  const { data: session, isLoading, isSuccess } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => api.get(`/sessions/${sessionId}`).then((r) => r.data),
    gcTime: 0,
    staleTime: Infinity,
  })

  const submitAnswer = useMutation({
    mutationFn: (data: { questionId: string; userAnswer: string; confidenceRating: number }) =>
      api.post(`/sessions/${sessionId}/answer`, data),
  })

  const completeSession = useMutation({
    mutationFn: () => api.post(`/sessions/${sessionId}/complete`),
    onSuccess: (res) => setSessionResult(res.data),
  })

  const questions: Question[] = session?.questions || []
  const current = questions[currentIdx]
  const isLastQuestion = currentIdx === questions.length - 1
  const progress = ((currentIdx + (submitted ? 1 : 0)) / Math.max(questions.length, 1)) * 100

  // Initialize index once — runs whenever questions change, but only acts when
  // currentIdx is still -1 (uninitialized). This fires after the first fetch
  // (or any fetch) delivers real data, always using the latest userAnswer values.
  useEffect(() => {
    if (currentIdx !== -1) return   // already initialized, never reinitialize
    if (!questions.length) return   // no data yet

    const answered = questions.filter((q) => q.userAnswer)
    setCorrectCount(answered.filter((q) => q.isCorrect).length)
    setWrongCount(answered.filter((q) => !q.isCorrect).length)

    const firstUnanswered = questions.findIndex((q) => !q.userAnswer)
    setCurrentIdx(firstUnanswered >= 0 ? firstUnanswered : 0)
  }, [questions, currentIdx])

  const handleAnswer = async (answer: string) => {
    if (submitted) return
    setSelectedAnswer(answer)
    setSubmitted(true)

    await submitAnswer.mutateAsync({
      questionId: current.id,
      userAnswer: answer,
      confidenceRating: confidence,
    })

    // Track running score counts
    if (answer === current.correctAnswer) {
      setCorrectCount((c) => c + 1)
    } else {
      setWrongCount((c) => c + 1)
    }
  }

  const handleNext = () => {
    if (isLastQuestion) {
      completeSession.mutate()
    } else {
      setCurrentIdx((i) => i + 1)
      setSelectedAnswer(null)
      setSubmitted(false)
      setConfidence(3)
    }
  }

  // ── Loading ──
  if (isLoading || currentIdx === -1) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: 'var(--bg-0)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: 'var(--brand-600)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              animation: 'pulse 1.5s ease-in-out infinite',
            }}
          >
            <Clock size={22} color="#fff" />
          </div>
          <p style={{ color: 'var(--fg-2)', fontSize: 15 }}>{t('session.loading')}</p>
        </div>
      </div>
    )
  }

  // ── Results screen ──
  if (sessionResult) {
    const total = questions.length
    const score = sessionResult.score ?? 0
    const scorePct = typeof score === 'number' && score <= 1 ? Math.round(score * 100) : score
    const streakDays = sessionResult.streakDays ?? null
    const subjectScore = sessionResult.subjectScore ?? null

    const toneLabel =
      scorePct >= 85
        ? { label: t('session.strong'), msg: 'Your retention on this topic is strong.' }
        : scorePct >= 65
        ? { label: t('session.goodEffort'), msg: 'Review the weak areas below and try again tomorrow.' }
        : { label: t('session.keepStudying'), msg: "Drill the missed topics and come back." }

    // Build missed list from questions + submitted answers
    const missed = questions
      .map((q, i) => {
        const isQ = q.userAnswer && q.userAnswer !== q.correctAnswer
        if (!isQ) return null
        return { q, idx: i }
      })
      .filter(Boolean) as { q: Question; idx: number }[]

    const resultElapsedSec = elapsed
    const resultMm = Math.floor(resultElapsedSec / 60)
    const resultSs = resultElapsedSec % 60

    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-0)', fontFamily: 'var(--font-body)' }}>
        {/* Top bar */}
        <div
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 10,
            background: 'var(--bg-surface, #fff)',
            borderBottom: '1px solid var(--border-1)',
            padding: '14px 32px',
            display: 'flex',
            alignItems: 'center',
            gap: 20,
          }}
        >
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft size={15} />}
            onClick={() => navigate('/dashboard')}
          >
            {t('session.dashboard')}
          </Button>
        </div>

        <div style={{ maxWidth: 900, margin: '0 auto', padding: '44px 32px 80px' }}>
          <Badge tone="success" icon={<Check size={13} />}>
            {t('session.complete')}
          </Badge>
          <h1
            style={{
              fontFamily: 'var(--font-heading)',
              fontWeight: 700,
              fontSize: 36,
              lineHeight: 1.1,
              letterSpacing: '-0.015em',
              margin: '12px 0 6px',
              color: 'var(--fg-0)',
            }}
          >
            {toneLabel.label} — {correctCount} of {total} correct
          </h1>
          <p style={{ fontSize: 15, color: 'var(--fg-2)', margin: '0 0 28px' }}>
            {resultMm}:{String(resultSs).padStart(2, '0')} elapsed · {toneLabel.msg}
          </p>

          {/* Stat cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: 16,
              marginBottom: 24,
            }}
          >
            {/* Score ring card */}
            <Card padding={22} style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
              <ScoreRing score={scorePct} size={96} thick={10} label="score" />
              <div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--fg-3)',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '.06em',
                  }}
                >
                  This session
                </div>
                {sessionResult.scoreDelta !== undefined && (
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      marginTop: 6,
                      color:
                        sessionResult.scoreDelta >= 0 ? 'var(--success-600)' : 'var(--danger-600)',
                    }}
                  >
                    {sessionResult.scoreDelta >= 0 ? '+' : ''}
                    {sessionResult.scoreDelta} vs last session
                  </div>
                )}
              </div>
            </Card>

            {/* Streak / elapsed card */}
            {streakDays !== null ? (
              <Card padding={22}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#f97316' }}>
                  <Flame size={18} />
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--fg-3)',
                      textTransform: 'uppercase',
                      letterSpacing: '.06em',
                    }}
                  >
                    Streak
                  </span>
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-heading)',
                    fontWeight: 700,
                    fontSize: 32,
                    lineHeight: 1,
                    color: 'var(--fg-0)',
                    marginTop: 12,
                  }}
                >
                  {streakDays} days
                </div>
                <div style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 4 }}>
                  Keep going!
                </div>
              </Card>
            ) : (
              <Card padding={22}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--brand-600)' }}>
                  <Clock size={18} />
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--fg-3)',
                      textTransform: 'uppercase',
                      letterSpacing: '.06em',
                    }}
                  >
                    Time
                  </span>
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-heading)',
                    fontWeight: 700,
                    fontSize: 32,
                    lineHeight: 1,
                    color: 'var(--fg-0)',
                    marginTop: 12,
                  }}
                >
                  {resultMm}m {String(resultSs).padStart(2, '0')}s
                </div>
                <div style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 4 }}>
                  Session duration
                </div>
              </Card>
            )}

            {/* Subject score card */}
            <Card padding={22}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--brand-600)' }}>
                <TrendingUp size={18} />
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--fg-3)',
                    textTransform: 'uppercase',
                    letterSpacing: '.06em',
                  }}
                >
                  {session?.subject ?? 'Subject'} score
                </span>
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontWeight: 700,
                  fontSize: 32,
                  lineHeight: 1,
                  color: 'var(--fg-0)',
                  marginTop: 12,
                }}
              >
                {subjectScore !== null
                  ? `${subjectScore}%`
                  : `${Math.min(99, 80 + (scorePct >= 75 ? 3 : 1))}%`}
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: 'var(--success-600)',
                  marginTop: 4,
                  fontWeight: 600,
                }}
              >
                +{scorePct >= 75 ? 3 : 1} this session
              </div>
            </Card>
          </div>

          {/* Review missed */}
          {missed.length > 0 && (
            <Card padding={26}>
              <h3
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontWeight: 600,
                  fontSize: 17,
                  margin: '0 0 4px',
                  color: 'var(--fg-0)',
                }}
              >
                Review what you missed
              </h3>
              <p style={{ fontSize: 13.5, color: 'var(--fg-3)', margin: '0 0 18px' }}>
                We'll surface these again — spaced repetition means you'll see them when they matter most.
              </p>
              {missed.map((row, i) => (
                <div
                  key={i}
                  style={{
                    padding: 16,
                    border: '1px solid var(--border-1)',
                    borderRadius: 12,
                    marginBottom: i === missed.length - 1 ? 0 : 10,
                    background: 'var(--bg-0)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 12,
                      marginBottom: 12,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: 'var(--fg-0)',
                        lineHeight: 1.4,
                      }}
                    >
                      {row.q.questionText}
                    </div>
                    <Badge tone="danger" icon={<X size={11} />}>
                      Missed
                    </Badge>
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 16,
                      fontSize: 13,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          color: 'var(--fg-3)',
                          fontSize: 11.5,
                          marginBottom: 4,
                          fontWeight: 500,
                          textTransform: 'uppercase',
                          letterSpacing: '.05em',
                        }}
                      >
                        Your answer
                      </div>
                      <div style={{ color: 'var(--danger-700)', fontWeight: 500 }}>
                        {row.q.userAnswer ?? '—'}
                      </div>
                    </div>
                    <div>
                      <div
                        style={{
                          color: 'var(--fg-3)',
                          fontSize: 11.5,
                          marginBottom: 4,
                          fontWeight: 500,
                          textTransform: 'uppercase',
                          letterSpacing: '.05em',
                        }}
                      >
                        Correct
                      </div>
                      <div style={{ color: 'var(--success-700)', fontWeight: 600 }}>
                        {row.q.correctAnswer}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </Card>
          )}

          {/* Bottom actions */}
          <div
            style={{
              display: 'flex',
              gap: 12,
              marginTop: 22,
              justifyContent: 'flex-end',
            }}
          >
            {missed.length > 0 && (
              <Button
                variant="secondary"
                size="md"
                icon={<RotateCcw size={14} />}
                onClick={() => navigate(-1)}
              >
                {t('session.newSession')}
              </Button>
            )}
            <Button
              variant="primary"
              size="md"
              iconRight={<ChevronRight size={16} />}
              onClick={() => navigate('/dashboard')}
            >
              {t('session.dashboard')}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // ── No questions fallback ──
  if (!current) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: 'var(--bg-0)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <p style={{ color: 'var(--fg-3)', fontSize: 15 }}>{t('session.noQuestions')}</p>
      </div>
    )
  }

  // ── Quiz ──
  const revealed = submitted
  const isCorrect = submitted && selectedAnswer === current.correctAnswer
  const topic = (current as any).topic as string | undefined

  // styleFor: index-based answer option styling
  // For our existing code, options are like "A. Option text" and we key by letter (first char).
  // We need to map option index → letter for comparison.
  const options: string[] = current.options || []

  const styleFor = (i: number): React.CSSProperties => {
    const letter = String.fromCharCode(65 + i) // A, B, C, D
    const isSelectedOpt = selectedAnswer === letter
    const isCorrectOpt = letter === current.correctAnswer
    if (!revealed) {
      if (isSelectedOpt)
        return { background: '#eff6ff', borderColor: '#93c5fd', color: 'var(--brand-700)' }
      return {}
    }
    if (isCorrectOpt) return { background: '#f0fdf4', borderColor: '#86efac', color: '#14532d' }
    if (isSelectedOpt && !isCorrectOpt)
      return { background: '#fef2f2', borderColor: '#fca5a5', color: '#7f1d1d' }
    return { opacity: 0.6 }
  }

  const letterBgFor = (i: number): string => {
    const letter = String.fromCharCode(65 + i)
    const isSelectedOpt = selectedAnswer === letter
    const isCorrectOpt = revealed && letter === current.correctAnswer
    const isWrongOpt = revealed && isSelectedOpt && !isCorrectOpt
    if (isCorrectOpt) return '#16a34a'
    if (isWrongOpt) return '#dc2626'
    if (isSelectedOpt && !revealed) return 'var(--brand-600)'
    return 'var(--surface-1)'
  }

  const letterColorFor = (i: number): string => {
    const letter = String.fromCharCode(65 + i)
    const isSelectedOpt = selectedAnswer === letter
    const isCorrectOpt = revealed && letter === current.correctAnswer
    const isWrongOpt = revealed && isSelectedOpt && !isCorrectOpt
    if (isCorrectOpt || isWrongOpt || (isSelectedOpt && !revealed)) return '#fff'
    return 'var(--fg-2)'
  }

  // Parse options: support "A. text" format or plain text array
  const getOptionText = (option: string): string => {
    // If format is "A. text", strip the letter prefix
    if (/^[A-Z]\.\s/.test(option)) return option.substring(3)
    return option
  }

  const getOptionLetter = (option: string, i: number): string => {
    if (/^[A-Z]\.\s/.test(option)) return option.charAt(0)
    return String.fromCharCode(65 + i)
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-0)', fontFamily: 'var(--font-body)' }}>
      {/* Top bar */}
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 10,
          background: 'var(--bg-surface, #fff)',
          borderBottom: '1px solid var(--border-1)',
          padding: '14px 32px',
          display: 'flex',
          alignItems: 'center',
          gap: 20,
        }}
      >
        <Button
          variant="ghost"
          size="sm"
          icon={<ArrowLeft size={15} />}
          onClick={() => navigate(-1)}
        >
          Exit
        </Button>

        {/* Progress */}
        <div style={{ flex: 1, maxWidth: 480 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              color: 'var(--fg-3)',
              marginBottom: 6,
            }}
          >
            <span>
              Question <b style={{ color: 'var(--fg-1)' }}>{currentIdx + 1}</b> of{' '}
              {questions.length}
            </span>
            <span>{topic ?? t('session.multipleChoice')}</span>
          </div>
          <div
            style={{
              height: 6,
              background: 'var(--surface-1)',
              borderRadius: 99,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${progress}%`,
                height: '100%',
                background: 'var(--brand-500)',
                borderRadius: 99,
                transition: 'width .3s',
              }}
            />
          </div>
        </div>

        {/* Badges */}
        <Badge tone="neutral">
          <Clock size={12} /> {mm}:{ss}
        </Badge>
        <Badge tone="success">
          <Check size={12} /> {correctCount}
        </Badge>
        <Badge tone="danger">
          <XCircle size={12} /> {wrongCount}
        </Badge>
      </div>

      {/* Question area */}
      <div
        style={{
          maxWidth: 760,
          margin: '0 auto',
          padding: '44px 32px 60px',
          position: 'relative',
        }}
      >
        <BotanicalSvg />

        {/* Eyebrow badge */}
        <Badge
          tone="brand"
          style={{ textTransform: 'uppercase', letterSpacing: '.08em', fontSize: 11 }}
        >
          {topic ?? t('session.multipleChoice')}
        </Badge>

        {/* Question stem */}
        <h2
          style={{
            fontFamily: 'var(--font-heading)',
            fontWeight: 600,
            fontSize: 23,
            lineHeight: 1.4,
            color: 'var(--fg-0)',
            margin: '20px 0 32px',
          }}
        >
          {current.questionText}
        </h2>

        {/* Answer options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 28 }}>
          {options.map((option, i) => {
            const letter = getOptionLetter(option, i)
            const text = getOptionText(option)
            const s = styleFor(i)
            const isCorrectOpt = revealed && letter === current.correctAnswer
            const isWrongOpt =
              revealed && selectedAnswer === letter && letter !== current.correctAnswer

            return (
              <div
                key={i}
                onClick={() => !revealed && handleAnswer(letter)}
                role="button"
                tabIndex={revealed ? -1 : 0}
                onKeyDown={(e) => {
                  if (!revealed && (e.key === 'Enter' || e.key === ' ')) handleAnswer(letter)
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '16px 20px',
                  borderRadius: 14,
                  border: '1px solid var(--border-1)',
                  background: '#fff',
                  fontWeight: 500,
                  fontSize: 15,
                  cursor: revealed ? 'default' : 'pointer',
                  transition: 'all .15s',
                  ...s,
                }}
                onMouseEnter={(e) => {
                  if (!revealed && selectedAnswer !== letter) {
                    ;(e.currentTarget as HTMLDivElement).style.borderColor = '#93c5fd'
                  }
                }}
                onMouseLeave={(e) => {
                  if (!revealed && selectedAnswer !== letter) {
                    ;(e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border-1)'
                  }
                }}
              >
                {/* Letter badge */}
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: 13,
                    flexShrink: 0,
                    background: letterBgFor(i),
                    color: letterColorFor(i),
                    transition: 'all .15s',
                  }}
                >
                  {letter}
                </span>

                <span style={{ flex: 1, color: 'inherit' }}>{text}</span>

                {isCorrectOpt && <Check size={18} color="#16a34a" />}
                {isWrongOpt && <X size={18} color="#dc2626" />}
              </div>
            )
          })}
        </div>

        {/* Confidence slider (pre-reveal) */}
        {!submitted && <ConfidenceSlider value={confidence} onChange={setConfidence} />}

        {/* Feedback card (post-reveal) */}
        {revealed && current.explanation && (
          <Card
            padding={22}
            style={{
              background: isCorrect ? '#f0fdf4' : '#fef2f2',
              borderColor: isCorrect ? '#bbf7d0' : '#fecaca',
              marginBottom: 24,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              {isCorrect ? (
                <Check size={20} color="#16a34a" style={{ marginTop: 2, flexShrink: 0 }} />
              ) : (
                <XCircle size={20} color="#dc2626" style={{ marginTop: 2, flexShrink: 0 }} />
              )}
              <div>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: 14,
                    color: isCorrect ? '#15803d' : '#b91c1c',
                    marginBottom: 6,
                  }}
                >
                  {isCorrect
                    ? t('session.correct')
                    : t('session.notQuite', { answer: current.correctAnswer })}
                </div>
                <p
                  style={{
                    fontSize: 14,
                    lineHeight: 1.65,
                    margin: 0,
                    color: isCorrect ? '#166534' : '#7f1d1d',
                  }}
                >
                  {current.explanation}
                </p>
              </div>
            </div>
          </Card>
        )}

        {/* Next / Complete button */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: 28,
          }}
        >
          <div />
          {submitted && (
            <Button
              variant="primary"
              size="lg"
              iconRight={<ChevronRight size={17} />}
              onClick={handleNext}
              disabled={completeSession.isPending}
            >
              {isLastQuestion
                ? completeSession.isPending
                  ? t('session.finishing')
                  : t('session.completeBtn')
                : t('session.next')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
