import { useState, useRef, useEffect, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import api from '../../api/client'
import { useAuthStore } from '../../store/auth'
import { useLanguageStore } from '../../store/language'
import {
  Mic, MicOff, RotateCcw, Eye, EyeOff, ArrowLeft,
  CheckCircle2, XCircle, Brain, ChevronDown, ChevronUp, AlertTriangle, Loader2,
} from 'lucide-react'
import { Button, Card, Badge, ScoreRing } from '../../components/ui'

type Phase = 'study' | 'ready' | 'recording' | 'evaluating' | 'result'
type PermissionState = 'unknown' | 'granted' | 'denied' | 'requesting'

const FR_WORDS = new Set(['le','la','les','de','du','des','un','une','est','dans','pour','avec','sur','par','que','qui','en','au','aux','ce','se','ne','pas','plus','sont','être','avoir','il','elle','ils','elles','nous','vous','je','tu','on','mais','ou','donc','or','ni','car','tout','cette','ces','leur','leurs','si','même','comme','bien','très','aussi','quand','où','dont','après','avant','entre','sans','sous','vers'])
const EN_WORDS = new Set(['the','a','an','of','in','is','are','was','were','to','for','with','on','at','by','from','that','this','it','be','as','or','and','not','have','has','had','he','she','they','we','you','i','but','so','if','its','been','will','can','do','did','would','could','should','more','all','when','which','who','what','their','there','then','than','about','into','through','after','before','between','without','very','also','just','over','such'])

function detectSttLanguage(text: string, fallback: string): string {
  const words = text.toLowerCase().match(/\b[a-zàâäéèêëîïôùûüç]+\b/g) ?? []
  const sample = words.slice(0, 300)
  let fr = 0, en = 0
  for (const w of sample) {
    if (FR_WORDS.has(w)) fr++
    if (EN_WORDS.has(w)) en++
  }
  if (fr === 0 && en === 0) return fallback
  return fr >= en ? 'fr-FR' : 'en-US'
}

interface AiEvalResult {
  score: number
  feedback: string
  coveredConcepts: string[]
  missedConcepts: string[]
}

function LiveWaveform({ stream }: { stream: MediaStream | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rafRef = useRef<number>(0)

  useEffect(() => {
    if (!stream) return
    const audioCtx = new AudioContext()
    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = 256
    audioCtx.createMediaStreamSource(stream).connect(analyser)

    const data = new Uint8Array(analyser.frequencyBinCount)
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!

    const draw = () => {
      rafRef.current = requestAnimationFrame(draw)
      analyser.getByteFrequencyData(data)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const barWidth = (canvas.width / data.length) * 2.5
      let x = 0
      for (let i = 0; i < data.length; i++) {
        const barHeight = (data[i] / 255) * canvas.height
        ctx.fillStyle = `hsla(${260 + (data[i] / 255) * 40}, 70%, 60%, 0.85)`
        ctx.beginPath()
        ctx.roundRect(x, canvas.height - barHeight, barWidth - 1, barHeight, 2)
        ctx.fill()
        x += barWidth
      }
    }
    draw()

    return () => {
      cancelAnimationFrame(rafRef.current)
      audioCtx.close()
    }
  }, [stream])

  return (
    <canvas
      ref={canvasRef}
      width={520}
      height={64}
      className="w-full h-16 rounded-xl bg-gray-950"
    />
  )
}

export default function RecitePage() {
  const { materialId } = useParams<{ materialId: string }>()
  const { t } = useTranslation()
  const lang = useLanguageStore((s) => s.lang)

  const [phase, setPhase] = useState<Phase>('study')
  const [showContent, setShowContent] = useState(true)
  const [liveTranscript, setLiveTranscript] = useState('')
  const [finalTranscript, setFinalTranscript] = useState('')
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [aiResult, setAiResult] = useState<AiEvalResult | null>(null)
  const [showMissed, setShowMissed] = useState(false)
  const [showMatched, setShowMatched] = useState(false)
  const [permissionState, setPermissionState] = useState<PermissionState>('unknown')
  const [micError, setMicError] = useState('')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [recorderReady, setRecorderReady] = useState(false)

  const isActiveRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const finalTranscriptRef = useRef('')
  const wsRef = useRef<WebSocket | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)

  const { data: material, isLoading } = useQuery({
    queryKey: ['material', materialId],
    queryFn: () => api.get(`/materials/${materialId}`).then((r) => r.data),
  })

  useEffect(() => {
    if (navigator.permissions) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((result) => {
          setPermissionState(result.state === 'granted' ? 'granted' : result.state === 'denied' ? 'denied' : 'unknown')
          result.onchange = () => {
            setPermissionState(result.state === 'granted' ? 'granted' : result.state === 'denied' ? 'denied' : 'unknown')
          }
        })
        .catch(() => {})
    }
    return () => cleanup()
  }, [])

  const cleanup = () => {
    isActiveRef.current = false
    if (timerRef.current) clearInterval(timerRef.current)
    wsRef.current?.close()
    wsRef.current = null
    mediaRecorderRef.current = null
    setStream((prev) => {
      prev?.getTracks().forEach((t) => t.stop())
      return null
    })
  }

  const startRecording = useCallback(async () => {
    setMicError('')
    finalTranscriptRef.current = ''
    setFinalTranscript('')
    setLiveTranscript('')
    setElapsedSeconds(0)
    setRecorderReady(false)
    setAiResult(null)

    // 1. Check secure context (mediaDevices requires HTTPS or localhost)
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError(t('recite.errNeedsHttps'))
      return
    }

    let micStream: MediaStream
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
    } catch (err: any) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setPermissionState('denied')
        setMicError(t('recite.errDenied'))
      } else if (err.name === 'NotFoundError') {
        setMicError(t('recite.errNoMic'))
      } else {
        setMicError(t('recite.errAccess', { message: err.message }))
      }
      return
    }

    setPermissionState('granted')
    setStream(micStream)
    isActiveRef.current = true
    setPhase('recording')

    // 2. Get JWT for WebSocket auth
    const token = useAuthStore.getState().token
    if (!token) {
      setMicError(t('recite.errNotAuth'))
      micStream.getTracks().forEach((tr) => tr.stop())
      setPhase('ready')
      return
    }

    // 3. Open WebSocket through Vite proxy
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(`${wsProtocol}//${window.location.host}/ws/stt?token=${token}`)
    wsRef.current = ws

    ws.onopen = () => {
      const sttLang = detectSttLanguage(material?.content ?? '', lang === 'fr' ? 'fr-FR' : 'en-US')
      ws.send(JSON.stringify({ type: 'start', language: sttLang }))
    }

    ws.onmessage = (event) => {
      let msg: any
      try { msg = JSON.parse(event.data) } catch { return }

      if (msg.type === 'ready') {
        // Gateway is connected to Deepgram — start MediaRecorder
        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
          ? 'audio/ogg;codecs=opus'
          : 'audio/webm'

        const recorder = new MediaRecorder(micStream, { mimeType })
        mediaRecorderRef.current = recorder

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
            ws.send(e.data)
          }
        }

        recorder.start(250)
        timerRef.current = setInterval(() => setElapsedSeconds((s) => s + 1), 1000)
        setRecorderReady(true)
      } else if (msg.type === 'transcript') {
        if (msg.isFinal) {
          finalTranscriptRef.current += (finalTranscriptRef.current ? ' ' : '') + msg.text
          setFinalTranscript(finalTranscriptRef.current)
          setLiveTranscript('')
        } else {
          setLiveTranscript(msg.text)
        }
      } else if (msg.type === 'error') {
        setMicError(msg.message ?? t('recite.errService'))
      }
    }

    ws.onerror = () => {
      setMicError(t('recite.errWs'))
    }

    ws.onclose = (e) => {
      // Ignore clean closes initiated by our own stopRecording flow
      if (!isActiveRef.current) return
      isActiveRef.current = false
      if (timerRef.current) clearInterval(timerRef.current)
      mediaRecorderRef.current?.stop()
      mediaRecorderRef.current = null
      wsRef.current = null
      setRecorderReady(false)
      setPhase('ready')
      setMicError(t('recite.errDisconnected'))
    }
  }, [t, material, lang])

  const stopRecording = useCallback(() => {
    isActiveRef.current = false
    if (timerRef.current) clearInterval(timerRef.current)
    setRecorderReady(false)

    // Stop audio capture
    if (mediaRecorderRef.current?.state !== 'inactive') {
      mediaRecorderRef.current?.stop()
    }
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'stop' }))
    }
    stream?.getTracks().forEach((t) => t.stop())
    setStream(null)
    setPhase('evaluating')

    // Wait for final transcripts from Deepgram, then evaluate
    setTimeout(async () => {
      wsRef.current?.close()
      wsRef.current = null

      const fullTranscript = finalTranscriptRef.current
      setFinalTranscript(fullTranscript)
      setLiveTranscript('')

      try {
        const { data } = await api.post('/recitations/evaluate', {
          materialContent: material?.content ?? '',
          transcript: fullTranscript,
        })
        setAiResult(data)
      } catch {
        setAiResult({ score: 0, feedback: t('recite.evalUnavailable'), coveredConcepts: [], missedConcepts: [] })
      }

      setPhase('result')
    }, 2500)
  }, [stream, material, t])

  const reset = () => {
    cleanup()
    finalTranscriptRef.current = ''
    setFinalTranscript('')
    setLiveTranscript('')
    setAiResult(null)
    setElapsedSeconds(0)
    setMicError('')
    setShowMissed(false)
    setShowMatched(false)
    setRecorderReady(false)
    setPhase('study')
    setShowContent(true)
  }

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const wordCount = (material?.content || '').split(/\s+/).filter(Boolean).length

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '80px 24px' }}>
        <div style={{ color: 'var(--fg-3)', fontSize: 14 }}>{t('recite.loading')}</div>
      </div>
    )
  }
  if (!material) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '80px 24px' }}>
        <p style={{ color: 'var(--fg-3)', fontSize: 14 }}>{t('recite.materialNotFound')}</p>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>

      {/* Back link */}
      <Link
        to={`/subjects/${material.subjectId}`}
        onClick={cleanup}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--fg-3)', textDecoration: 'none', marginBottom: 16 }}
      >
        <ArrowLeft size={15} />
        {t('recite.back')}
      </Link>

      {/* Page badge + title */}
      <Badge tone="purple" style={{ marginBottom: 12 }}>
        <Mic size={12} /> {t('recite.reciteMode')} · voice
      </Badge>

      <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 26, letterSpacing: '-0.015em', margin: '0 0 4px', color: 'var(--fg-1)' }}>
        {material.title}
      </h1>
      <p style={{ fontSize: 14, color: 'var(--fg-3)', margin: '0 0 24px' }}>
        {wordCount.toLocaleString()} {t('subjectDetail.words')} · {t('recite.recitePractice')}
      </p>

      {/* ── Mic error banner ── */}
      {micError && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12, padding: '12px 16px', color: 'var(--danger-700)', fontSize: 14, marginBottom: 20, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <div style={{ fontWeight: 600, marginBottom: 2 }}>{t('recite.micIssue')}</div>
            {micError}
          </div>
        </div>
      )}

      {/* ── STUDY PHASE ── */}
      {phase === 'study' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {/* Card header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 24px', borderBottom: '1px solid var(--border-1)' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--fg-1)' }}>{t('recite.studyTitle')}</div>
                <div style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 2 }}>{t('recite.studySubtitle')}</div>
              </div>
              <Button
                variant="secondary"
                size="md"
                icon={showContent ? <EyeOff size={15} /> : <Eye size={15} />}
                onClick={() => setShowContent((v) => !v)}
              >
                {showContent ? t('recite.hide') : t('recite.show')}
              </Button>
            </div>

            {/* Card body */}
            {showContent ? (
              <div style={{ padding: '20px 24px', maxHeight: 400, overflowY: 'auto' }}>
                <p style={{ fontSize: 14, color: 'var(--fg-2)', whiteSpace: 'pre-wrap', lineHeight: 1.7, margin: 0 }}>{material.content}</p>
              </div>
            ) : (
              <div style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--fg-4)' }}>
                <EyeOff size={32} style={{ opacity: 0.35, marginBottom: 8, display: 'block', margin: '0 auto 8px' }} />
                <p style={{ fontSize: 13, margin: 0 }}>{t('recite.hiddenHint')}</p>
              </div>
            )}
          </Card>

          <Button
            variant="purple"
            size="lg"
            full
            icon={<Mic size={18} />}
            onClick={() => { setShowContent(false); setPhase('ready') }}
          >
            {t('recite.readyButton')}
          </Button>
        </div>
      )}

      {/* ── READY PHASE ── */}
      {phase === 'ready' && (
        <Card padding={32} style={{ textAlign: 'center' }}>
          <div style={{
            width: 80, height: 80, borderRadius: '50%',
            background: 'var(--accent-purple-100)', color: 'var(--accent-purple-600)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 24px',
          }}>
            <Mic size={36} />
          </div>

          <h2 style={{ fontWeight: 700, fontSize: 22, color: 'var(--fg-1)', margin: '0 0 10px' }}>
            {t('recite.readyTitle')}
          </h2>
          <p style={{ fontSize: 14, color: 'var(--fg-2)', maxWidth: 340, margin: '0 auto 6px', lineHeight: 1.6 }}>
            {t('recite.readyHint', { title: material.title })}
          </p>
          <p style={{ fontSize: 13, color: 'var(--fg-3)', margin: '0 0 28px' }}>
            {t('recite.readyPermission')}
          </p>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <Button
              variant="secondary"
              size="md"
              onClick={() => { setShowContent(true); setPhase('study') }}
            >
              {t('recite.studyMore')}
            </Button>
            <Button
              variant="purple"
              size="lg"
              icon={<Mic size={16} />}
              disabled={permissionState === 'requesting'}
              onClick={startRecording}
            >
              {t('recite.startRecording')}
            </Button>
          </div>
        </Card>
      )}

      {/* ── RECORDING PHASE ── */}
      {phase === 'recording' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card style={{ border: '2px solid var(--accent-purple-200)', background: 'var(--accent-purple-50)', transition: 'all .2s' }}>
            {/* Top bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#ef4444', animation: 'pulse 1.5s infinite' }} />
                <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg-1)' }}>
                  {recorderReady ? t('recite.recording') : t('recite.connecting')}
                </span>
                <span style={{
                  fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 32,
                  fontVariantNumeric: 'tabular-nums', color: 'var(--accent-purple-700)',
                }}>
                  {fmt(elapsedSeconds)}
                </span>
              </div>
              <Button
                variant="primary"
                size="md"
                icon={<MicOff size={16} />}
                disabled={!recorderReady}
                onClick={stopRecording}
                style={{ background: 'var(--danger-500)' }}
              >
                {t('recite.stopScore')}
              </Button>
            </div>

            {/* Live waveform */}
            <div style={{ marginBottom: 16 }}>
              <LiveWaveform stream={stream} />
            </div>

            {/* Live transcript */}
            <Card padding={16} style={{ border: '1px solid var(--border-1)', minHeight: 100, maxHeight: 200, overflowY: 'auto' }}>
              {(finalTranscript || liveTranscript) ? (
                <p style={{ fontSize: 14, color: 'var(--fg-1)', lineHeight: 1.7, margin: 0 }}>
                  <span style={{ color: 'var(--fg-2)' }}>{finalTranscript}</span>
                  {finalTranscript && liveTranscript && ' '}
                  <span style={{ color: 'var(--accent-purple-600)', fontStyle: 'italic' }}>{liveTranscript}</span>
                </p>
              ) : (
                <p style={{ fontSize: 14, color: 'var(--fg-4)', fontStyle: 'italic', margin: 0 }}>
                  {recorderReady ? t('recite.listening') : t('recite.connectingService')}
                </p>
              )}
            </Card>

            <p style={{ fontSize: 12, color: 'var(--fg-4)', marginTop: 12, textAlign: 'center' }}>
              {t('recite.speakHint')}
            </p>
          </Card>

          <div style={{ background: 'var(--accent-purple-50)', border: '1px solid var(--accent-purple-100)', borderRadius: 12, padding: '12px 16px', fontSize: 14, color: 'var(--accent-purple-700)', textAlign: 'center' }}>
            {t('recite.coverHint')}
          </div>
        </div>
      )}

      {/* ── EVALUATING PHASE ── */}
      {phase === 'evaluating' && (
        <Card style={{ textAlign: 'center', padding: '64px 32px' }}>
          <Loader2 size={40} className="animate-spin" style={{ color: 'var(--accent-purple-600)', margin: '0 auto 16px', display: 'block' }} />
          <h2 style={{ fontWeight: 600, fontSize: 18, color: 'var(--fg-1)', margin: '0 0 8px' }}>{t('recite.analysing')}</h2>
          <p style={{ fontSize: 14, color: 'var(--fg-3)', margin: 0 }}>{t('recite.analysingSub')}</p>
        </Card>
      )}

      {/* ── RESULT PHASE ── */}
      {phase === 'result' && aiResult && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Score card */}
          <Card style={{ textAlign: 'center', padding: '32px 24px' }}>
            <h2 style={{ fontWeight: 700, fontSize: 20, color: 'var(--fg-1)', margin: '0 0 24px' }}>
              {t('recite.recitationComplete')}
            </h2>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
              <ScoreRing score={aiResult.score} size={140} thick={10} label={t('recite.memorized')} />
            </div>
            <p style={{ fontSize: 14, color: 'var(--fg-2)', maxWidth: 300, margin: '0 auto 24px', lineHeight: 1.7 }}>
              {aiResult.feedback}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, paddingTop: 20, borderTop: '1px solid var(--border-1)' }}>
              <div>
                <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--success-600)' }}>{aiResult.coveredConcepts.length}</div>
                <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 2 }}>{t('recite.coveredConcepts')}</div>
              </div>
              <div>
                <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--danger-600)' }}>{aiResult.missedConcepts.length}</div>
                <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 2 }}>{t('recite.missedConcepts')}</div>
              </div>
            </div>
          </Card>

          {/* Missed concepts */}
          {aiResult.missedConcepts.length > 0 && (
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <button
                onClick={() => setShowMissed((v) => !v)}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <XCircle size={16} style={{ color: 'var(--danger-600)' }} />
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg-1)' }}>{t('recite.missedConcepts')} ({aiResult.missedConcepts.length})</span>
                </div>
                {showMissed ? <ChevronUp size={16} style={{ color: 'var(--fg-4)' }} /> : <ChevronDown size={16} style={{ color: 'var(--fg-4)' }} />}
              </button>
              {showMissed && (
                <div style={{ padding: '0 20px 16px', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {aiResult.missedConcepts.map((c) => (
                    <Badge key={c} tone="danger">{c}</Badge>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Covered concepts */}
          {aiResult.coveredConcepts.length > 0 && (
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <button
                onClick={() => setShowMatched((v) => !v)}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CheckCircle2 size={16} style={{ color: 'var(--success-600)' }} />
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg-1)' }}>{t('recite.coveredConcepts')} ({aiResult.coveredConcepts.length})</span>
                </div>
                {showMatched ? <ChevronUp size={16} style={{ color: 'var(--fg-4)' }} /> : <ChevronDown size={16} style={{ color: 'var(--fg-4)' }} />}
              </button>
              {showMatched && (
                <div style={{ padding: '0 20px 16px', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {aiResult.coveredConcepts.map((c) => (
                    <Badge key={c} tone="success">{c}</Badge>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Transcript review */}
          {finalTranscript && (
            <Card padding={20}>
              <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-2)', margin: '0 0 10px' }}>{t('recite.yourTranscript')}</h3>
              <p style={{ fontSize: 14, color: 'var(--fg-2)', lineHeight: 1.7, whiteSpace: 'pre-wrap', maxHeight: 160, overflowY: 'auto', margin: 0 }}>{finalTranscript}</p>
            </Card>
          )}

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: 12 }}>
            <Button
              variant="secondary"
              size="md"
              icon={<RotateCcw size={15} />}
              onClick={reset}
              style={{ flex: 1 }}
            >
              {t('recite.studyAgain')}
            </Button>
            <Button
              variant="purple"
              size="md"
              icon={<Mic size={15} />}
              onClick={() => {
                setAiResult(null)
                setFinalTranscript('')
                setLiveTranscript('')
                finalTranscriptRef.current = ''
                setElapsedSeconds(0)
                setShowMissed(false)
                setShowMatched(false)
                setPhase('ready')
              }}
              style={{ flex: 1 }}
            >
              {t('recite.reciteAgain')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
