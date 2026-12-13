import { useState, useRef, useEffect, useCallback } from 'react'
import {
  View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Linking,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter, Stack } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Audio } from 'expo-av'
import {
  ChevronLeft, Mic, MicOff, RotateCcw, Eye, EyeOff,
  CheckCircle2, XCircle, Brain, ChevronDown, ChevronUp, AlertTriangle,
} from 'lucide-react-native'
import Svg, { Circle } from 'react-native-svg'
import api from '../../src/api/client'
import { useLanguageStore } from '../../src/store/language'

type Phase = 'study' | 'ready' | 'recording' | 'transcribing' | 'evaluating' | 'result'

interface AiEvalResult {
  score: number
  feedback: string
  coveredConcepts: string[]
  missedConcepts: string[]
}

interface Material {
  id: string
  subjectId: string
  title: string
  content: string
}

function ScoreRing({ value }: { value: number }) {
  const { t } = useTranslation()
  const radius = 56
  const circ = 2 * Math.PI * radius
  const offset = circ - (value / 100) * circ
  const color = value >= 75 ? '#16a34a' : value >= 50 ? '#d97706' : '#dc2626'

  return (
    <View className="items-center justify-center self-center" style={{ width: 140, height: 140 }}>
      <Svg width={140} height={140} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={70} cy={70} r={radius} fill="none" stroke="#e5e7eb" strokeWidth={10} />
        <Circle
          cx={70} cy={70} r={radius} fill="none" stroke={color} strokeWidth={10}
          strokeLinecap="round" strokeDasharray={`${circ}`} strokeDashoffset={offset}
        />
      </Svg>
      <View className="absolute items-center">
        <Text className="text-3xl font-bold" style={{ color }}>{value}%</Text>
        <Text className="text-xs text-gray-500 font-medium">{t('recite.memorized')}</Text>
      </View>
    </View>
  )
}

export default function RecitePage() {
  const { materialId } = useLocalSearchParams<{ materialId: string }>()
  const { t } = useTranslation()
  const router = useRouter()
  const lang = useLanguageStore((s) => s.lang)

  const [phase, setPhase] = useState<Phase>('study')
  const [showContent, setShowContent] = useState(true)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [transcript, setTranscript] = useState('')
  const [aiResult, setAiResult] = useState<AiEvalResult | null>(null)
  const [showMissed, setShowMissed] = useState(false)
  const [showMatched, setShowMatched] = useState(false)
  const [micError, setMicError] = useState('')

  const recordingRef = useRef<Audio.Recording | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const { data: material, isLoading } = useQuery<Material>({
    queryKey: ['material', materialId],
    queryFn: () => api.get(`/materials/${materialId}`).then((r) => r.data),
  })

  const cleanup = useCallback(async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    const rec = recordingRef.current
    recordingRef.current = null
    if (rec) {
      try { await rec.stopAndUnloadAsync() } catch {}
    }
    try {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false })
    } catch {}
  }, [])

  useEffect(() => {
    return () => { void cleanup() }
  }, [cleanup])

  const startRecording = useCallback(async () => {
    setMicError('')
    setTranscript('')
    setElapsedSeconds(0)
    setAiResult(null)

    try {
      const perm = await Audio.requestPermissionsAsync()
      if (!perm.granted) {
        setMicError(t('recite.errDenied'))
        return
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      })

      const rec = new Audio.Recording()
      await rec.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY)
      await rec.startAsync()
      recordingRef.current = rec

      setPhase('recording')
      timerRef.current = setInterval(() => setElapsedSeconds((s) => s + 1), 1000)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setMicError(t('recite.errAccess', { message }))
    }
  }, [t])

  const stopRecording = useCallback(async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }

    const rec = recordingRef.current
    recordingRef.current = null
    if (!rec) return

    setPhase('transcribing')

    let uri: string | null = null
    try {
      await rec.stopAndUnloadAsync()
      uri = rec.getURI()
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setMicError(t('recite.errAccess', { message }))
      setPhase('ready')
      return
    } finally {
      try { await Audio.setAudioModeAsync({ allowsRecordingIOS: false }) } catch {}
    }

    if (!uri) {
      setMicError(t('recite.errService'))
      setPhase('ready')
      return
    }

    // Upload audio for transcription
    const sttLang = lang === 'fr' ? 'fr-FR' : 'en-US'
    let transcribed = ''
    try {
      const form = new FormData()
      // React Native FormData accepts { uri, name, type } objects
      form.append('audio', {
        uri,
        name: 'recitation.m4a',
        type: 'audio/m4a',
      } as unknown as Blob)

      const { data } = await api.post(
        `/transcribe?language=${encodeURIComponent(sttLang)}`,
        form,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      )
      transcribed = (data?.transcript ?? '').trim()
      setTranscript(transcribed)
    } catch {
      setMicError(t('recite.errUpload'))
      setPhase('ready')
      return
    }

    if (!transcribed) {
      setMicError(t('recite.noSpeech'))
      setPhase('ready')
      return
    }

    setPhase('evaluating')
    try {
      const { data } = await api.post('/recitations/evaluate', {
        materialContent: material?.content ?? '',
        transcript: transcribed,
      })
      setAiResult(data)
    } catch {
      setAiResult({
        score: 0,
        feedback: t('recite.evalUnavailable'),
        coveredConcepts: [],
        missedConcepts: [],
      })
    }
    setPhase('result')
  }, [lang, material, t])

  const reset = useCallback(async () => {
    await cleanup()
    setTranscript('')
    setAiResult(null)
    setElapsedSeconds(0)
    setMicError('')
    setShowMissed(false)
    setShowMatched(false)
    setPhase('study')
    setShowContent(true)
  }, [cleanup])

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const wordCount = (material?.content || '').split(/\s+/).filter(Boolean).length

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-slate-50 items-center justify-center">
        <ActivityIndicator size="large" color="#7c3aed" />
        <Text className="text-gray-400 mt-3">{t('recite.loading')}</Text>
      </SafeAreaView>
    )
  }

  if (!material) {
    return (
      <SafeAreaView className="flex-1 bg-slate-50 items-center justify-center">
        <Text className="text-gray-500">{t('recite.materialNotFound')}</Text>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />

      <View className="px-4 py-3 flex-row items-center justify-between border-b border-gray-100 bg-white">
        <TouchableOpacity
          onPress={async () => { await cleanup(); router.back() }}
          className="flex-row items-center flex-1"
        >
          <ChevronLeft size={22} color="#0f172a" />
          <View className="ml-2 flex-1">
            <Text className="text-sm font-semibold text-gray-900" numberOfLines={1}>
              {material.title}
            </Text>
            <Text className="text-xs text-gray-500">
              {wordCount.toLocaleString()} {t('subjectDetail.words')} · {t('recite.recitePractice')}
            </Text>
          </View>
        </TouchableOpacity>
        <View className="flex-row items-center ml-2">
          <Brain size={16} color="#9333ea" />
          <Text className="text-xs font-medium text-purple-700 ml-1">
            {t('recite.reciteMode')}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {micError ? (
          <View className="bg-red-50 border border-red-200 rounded-2xl p-4 flex-row items-start mb-4">
            <AlertTriangle size={18} color="#ef4444" />
            <View className="ml-3 flex-1">
              <Text className="text-sm font-semibold text-red-800">
                {t('recite.micIssue')}
              </Text>
              <Text className="text-sm text-red-700 mt-0.5">{micError}</Text>
              {micError === t('recite.errDenied') && (
                <TouchableOpacity onPress={() => Linking.openSettings()} className="mt-2">
                  <Text className="text-sm text-red-800 font-semibold underline">
                    {t('common.settings') || 'Open Settings'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : null}

        {/* STUDY */}
        {phase === 'study' && (
          <>
            <View className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <View className="flex-row items-center justify-between px-5 py-4 border-b border-gray-100">
                <View className="flex-1 mr-3">
                  <Text className="font-semibold text-gray-900">
                    {t('recite.studyTitle')}
                  </Text>
                  <Text className="text-xs text-gray-500 mt-0.5">
                    {t('recite.studySubtitle')}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowContent((v) => !v)}
                  className="flex-row items-center px-3 py-1.5 rounded-lg bg-gray-50"
                >
                  {showContent
                    ? <EyeOff size={14} color="#6b7280" />
                    : <Eye size={14} color="#6b7280" />}
                  <Text className="text-xs text-gray-600 ml-1.5">
                    {showContent ? t('recite.hide') : t('recite.show')}
                  </Text>
                </TouchableOpacity>
              </View>
              {showContent ? (
                <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ padding: 20 }}>
                  <Text className="text-sm text-gray-700 leading-6">
                    {material.content}
                  </Text>
                </ScrollView>
              ) : (
                <View className="px-6 py-10 items-center">
                  <EyeOff size={28} color="#d1d5db" />
                  <Text className="text-sm text-gray-400 mt-2 text-center">
                    {t('recite.hiddenHint')}
                  </Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              onPress={() => { setShowContent(false); setPhase('ready') }}
              className="bg-purple-600 rounded-2xl py-4 mt-5 flex-row items-center justify-center"
            >
              <Mic size={18} color="#fff" />
              <Text className="text-white font-bold text-base ml-2">
                {t('recite.readyButton')}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {/* READY */}
        {phase === 'ready' && (
          <View className="bg-white rounded-2xl border border-gray-200 p-8 items-center">
            <View className="w-20 h-20 bg-purple-100 rounded-full items-center justify-center mb-5">
              <Mic size={36} color="#7c3aed" />
            </View>
            <Text className="text-xl font-bold text-gray-900 mb-2 text-center">
              {t('recite.readyTitle')}
            </Text>
            <Text className="text-gray-500 text-sm text-center mb-1">
              {t('recite.readyHint', { title: material.title })}
            </Text>
            <Text className="text-xs text-gray-400 text-center mb-6">
              {t('recite.readyPermission')}
            </Text>
            <View className="w-full">
              <TouchableOpacity
                onPress={startRecording}
                className="w-full py-3 bg-purple-600 rounded-xl flex-row items-center justify-center"
              >
                <Mic size={16} color="#fff" />
                <Text className="text-sm font-semibold text-white ml-2">
                  {t('recite.startRecording')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => { setShowContent(true); setPhase('study') }}
                className="w-full py-3 border border-gray-300 rounded-xl items-center justify-center mt-2"
              >
                <Text className="text-sm font-medium text-gray-700">
                  {t('recite.studyMore')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* RECORDING */}
        {phase === 'recording' && (
          <View className="bg-white rounded-2xl border-2 border-purple-300 p-6">
            <View className="flex-row items-center justify-between mb-5">
              <View className="flex-row items-center">
                <View className="w-3 h-3 bg-red-500 rounded-full mr-2" />
                <Text className="text-sm font-semibold text-gray-800">
                  {t('recite.recording')}
                </Text>
                <Text className="text-sm text-gray-400 bg-gray-100 px-2 py-0.5 rounded-md ml-2">
                  {fmt(elapsedSeconds)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={stopRecording}
                className="flex-row items-center bg-red-600 px-5 py-2.5 rounded-xl"
              >
                <MicOff size={16} color="#fff" />
                <Text className="text-white font-semibold text-sm ml-2">
                  {t('recite.stopScore')}
                </Text>
              </TouchableOpacity>
            </View>

            <View className="bg-purple-50 rounded-xl p-6 items-center">
              <View className="w-16 h-16 rounded-full bg-purple-100 items-center justify-center">
                <Mic size={28} color="#7c3aed" />
              </View>
              <Text className="text-sm text-purple-700 mt-3 text-center">
                {t('recite.listening')}
              </Text>
            </View>

            <Text className="text-xs text-gray-400 mt-4 text-center">
              {t('recite.speakHint')}
            </Text>

            <View className="bg-purple-50 border border-purple-100 rounded-xl p-3 mt-4">
              <Text className="text-xs text-purple-700 text-center">
                {t('recite.coverHint')}
              </Text>
            </View>
          </View>
        )}

        {/* TRANSCRIBING */}
        {phase === 'transcribing' && (
          <View className="bg-white rounded-2xl border border-gray-200 p-12 items-center">
            <ActivityIndicator size="large" color="#7c3aed" />
            <Text className="text-base font-semibold text-gray-900 mt-4">
              {t('recite.transcribing')}
            </Text>
            <Text className="text-sm text-gray-500 mt-1">
              {t('recite.transcribingSub')}
            </Text>
          </View>
        )}

        {/* EVALUATING */}
        {phase === 'evaluating' && (
          <View className="bg-white rounded-2xl border border-gray-200 p-12 items-center">
            <ActivityIndicator size="large" color="#7c3aed" />
            <Text className="text-base font-semibold text-gray-900 mt-4">
              {t('recite.analysing')}
            </Text>
            <Text className="text-sm text-gray-500 mt-1">
              {t('recite.analysingSub')}
            </Text>
          </View>
        )}

        {/* RESULT */}
        {phase === 'result' && aiResult && (
          <View>
            <View className="bg-white rounded-2xl border border-gray-200 p-6 items-center">
              <Text className="text-lg font-bold text-gray-900 mb-5">
                {t('recite.recitationComplete')}
              </Text>
              <ScoreRing value={aiResult.score} />
              <Text className="text-sm text-gray-600 mt-4 text-center leading-5">
                {aiResult.feedback}
              </Text>
              <View className="flex-row mt-5 pt-5 border-t border-gray-100 w-full">
                <View className="flex-1 items-center">
                  <Text className="text-2xl font-bold text-green-600">
                    {aiResult.coveredConcepts.length}
                  </Text>
                  <Text className="text-xs text-gray-500 mt-0.5">
                    {t('recite.coveredConcepts')}
                  </Text>
                </View>
                <View className="flex-1 items-center">
                  <Text className="text-2xl font-bold text-red-500">
                    {aiResult.missedConcepts.length}
                  </Text>
                  <Text className="text-xs text-gray-500 mt-0.5">
                    {t('recite.missedConcepts')}
                  </Text>
                </View>
              </View>
            </View>

            {aiResult.missedConcepts.length > 0 && (
              <View className="bg-white rounded-2xl border border-gray-200 mt-4 overflow-hidden">
                <TouchableOpacity
                  onPress={() => setShowMissed((v) => !v)}
                  className="flex-row items-center justify-between px-5 py-4"
                >
                  <View className="flex-row items-center">
                    <XCircle size={16} color="#ef4444" />
                    <Text className="text-sm font-semibold text-gray-900 ml-2">
                      {t('recite.missedConcepts')} ({aiResult.missedConcepts.length})
                    </Text>
                  </View>
                  {showMissed
                    ? <ChevronUp size={16} color="#9ca3af" />
                    : <ChevronDown size={16} color="#9ca3af" />}
                </TouchableOpacity>
                {showMissed && (
                  <View className="px-5 pb-4 flex-row flex-wrap">
                    {aiResult.missedConcepts.map((c) => (
                      <View
                        key={c}
                        className="bg-red-50 border border-red-200 px-2.5 py-1 rounded-full mr-2 mb-2"
                      >
                        <Text className="text-xs text-red-700">{c}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {aiResult.coveredConcepts.length > 0 && (
              <View className="bg-white rounded-2xl border border-gray-200 mt-3 overflow-hidden">
                <TouchableOpacity
                  onPress={() => setShowMatched((v) => !v)}
                  className="flex-row items-center justify-between px-5 py-4"
                >
                  <View className="flex-row items-center">
                    <CheckCircle2 size={16} color="#16a34a" />
                    <Text className="text-sm font-semibold text-gray-900 ml-2">
                      {t('recite.coveredConcepts')} ({aiResult.coveredConcepts.length})
                    </Text>
                  </View>
                  {showMatched
                    ? <ChevronUp size={16} color="#9ca3af" />
                    : <ChevronDown size={16} color="#9ca3af" />}
                </TouchableOpacity>
                {showMatched && (
                  <View className="px-5 pb-4 flex-row flex-wrap">
                    {aiResult.coveredConcepts.map((c) => (
                      <View
                        key={c}
                        className="bg-green-50 border border-green-200 px-2.5 py-1 rounded-full mr-2 mb-2"
                      >
                        <Text className="text-xs text-green-700">{c}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {transcript ? (
              <View className="bg-white rounded-2xl border border-gray-200 p-5 mt-3">
                <Text className="text-sm font-semibold text-gray-700 mb-2">
                  {t('recite.yourTranscript')}
                </Text>
                <ScrollView style={{ maxHeight: 160 }}>
                  <Text className="text-sm text-gray-600 leading-5">
                    {transcript}
                  </Text>
                </ScrollView>
              </View>
            ) : null}

            <View className="flex-row mt-4">
              <TouchableOpacity
                onPress={reset}
                className="flex-1 flex-row items-center justify-center py-3 border border-gray-300 rounded-xl mr-2"
              >
                <RotateCcw size={16} color="#374151" />
                <Text className="text-sm font-medium text-gray-700 ml-2">
                  {t('recite.studyAgain')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setAiResult(null)
                  setTranscript('')
                  setElapsedSeconds(0)
                  setMicError('')
                  setShowMissed(false)
                  setShowMatched(false)
                  setPhase('ready')
                }}
                className="flex-1 flex-row items-center justify-center py-3 bg-purple-600 rounded-xl ml-2"
              >
                <Mic size={16} color="#fff" />
                <Text className="text-sm font-semibold text-white ml-2">
                  {t('recite.reciteAgain')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}
