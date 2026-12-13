import { useState, useEffect, useMemo, useRef } from 'react'
import {
  View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Alert, Dimensions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter, Stack } from 'expo-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import * as Haptics from 'expo-haptics'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withSpring, runOnJS,
} from 'react-native-reanimated'
import {
  CheckCircle, XCircle, ChevronRight, Brain, Trophy, X, Target, Zap, Clock,
} from 'lucide-react-native'
import type { Session, QuizQuestion } from '@medtrack/shared'
import api from '../../src/api/client'

type Question = Pick<
  QuizQuestion,
  | 'id'
  | 'questionText'
  | 'questionType'
  | 'options'
  | 'correctAnswer'
  | 'explanation'
  | 'userAnswer'
  | 'isCorrect'
  | 'confidenceRating'
>

const SCREEN_WIDTH = Dimensions.get('window').width
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.25

function ConfidenceSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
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
    <View className="mt-4">
      <Text className="text-xs text-gray-500 mb-2 font-medium">{t('session.confidenceQ')}</Text>
      <View className="flex-row gap-2">
        {[1, 2, 3, 4, 5].map((v) => (
          <TouchableOpacity
            key={v}
            onPress={() => onChange(v)}
            className={`flex-1 py-2.5 rounded-lg items-center ${
              value === v ? 'bg-blue-600' : 'bg-gray-100'
            }`}
          >
            <Text
              className={`text-sm font-semibold ${value === v ? 'text-white' : 'text-gray-600'}`}
            >
              {v}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text className="text-xs text-gray-500 mt-2 text-center">{labels[value]}</Text>
    </View>
  )
}

export default function SessionScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>()
  const { t } = useTranslation()
  const router = useRouter()
  const qc = useQueryClient()

  const [currentIdx, setCurrentIdx] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [confidence, setConfidence] = useState(3)
  const [sessionResult, setSessionResult] = useState<Session | null>(null)
  const [startedAt] = useState<number>(Date.now())

  const translateX = useSharedValue(0)

  const { data: session, isLoading } = useQuery<Session>({
    queryKey: ['session', sessionId],
    queryFn: () => api.get(`/sessions/${sessionId}`).then((r) => r.data),
  })

  const submitAnswer = useMutation({
    mutationFn: (data: { questionId: string; userAnswer: string; confidenceRating: number }) =>
      api.post(`/sessions/${sessionId}/answer`, data).then((r) => r.data),
  })

  const completeSession = useMutation({
    mutationFn: () => api.post(`/sessions/${sessionId}/complete`).then((r) => r.data),
    onSuccess: (data: Session) => {
      setSessionResult(data)
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const questions: Question[] = useMemo(
    () => (session?.questions ?? []) as Question[],
    [session],
  )
  const current = questions[currentIdx]
  const isLast = currentIdx === questions.length - 1
  const isCorrect = submitted && selectedAnswer === current?.correctAnswer

  // Resume: jump to first unanswered question on first load.
  const didSeekRef = useRef(false)
  useEffect(() => {
    if (didSeekRef.current) return
    if (!questions.length) return
    didSeekRef.current = true
    const firstUnanswered = questions.findIndex((q) => !q.userAnswer)
    if (firstUnanswered > 0) setCurrentIdx(firstUnanswered)
  }, [questions])

  // Reset card position when index changes
  useEffect(() => {
    translateX.value = withTiming(0, { duration: 200 })
  }, [currentIdx, translateX])

  const handleAnswer = async (answer: string) => {
    if (submitted || !current) return
    setSelectedAnswer(answer)
    setSubmitted(true)
    const correct = answer === current.correctAnswer
    Haptics.notificationAsync(
      correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    )
    try {
      await submitAnswer.mutateAsync({
        questionId: current.id,
        userAnswer: answer,
        confidenceRating: confidence,
      })
    } catch {
      // UI already showed feedback
    }
  }

  const goNext = () => {
    Haptics.selectionAsync()
    if (isLast) {
      completeSession.mutate()
    } else {
      setCurrentIdx((i) => i + 1)
      setSelectedAnswer(null)
      setSubmitted(false)
      setConfidence(3)
    }
  }

  const swipe = Gesture.Pan()
    .activeOffsetX([-15, 15])
    .onUpdate((e) => {
      // only allow swiping forward (left) once submitted
      if (submitted && e.translationX < 0) {
        translateX.value = e.translationX
      }
    })
    .onEnd((e) => {
      if (submitted && e.translationX < -SWIPE_THRESHOLD) {
        translateX.value = withTiming(-SCREEN_WIDTH, { duration: 200 }, () => {
          runOnJS(goNext)()
        })
      } else {
        translateX.value = withSpring(0)
      }
    })

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }))

  const confirmExit = () => {
    Alert.alert(t('mobile.session.exitTitle'), t('mobile.session.exitMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('mobile.session.exit'), style: 'destructive', onPress: () => router.replace('/(tabs)') },
    ])
  }

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-slate-50 items-center justify-center">
        <Stack.Screen options={{ headerShown: false }} />
        <Brain size={36} color="#2563eb" />
        <Text className="text-gray-500 mt-3">{t('session.loading')}</Text>
      </SafeAreaView>
    )
  }

  if (sessionResult) {
    const resultQuestions = sessionResult.questions ?? []
    const total = resultQuestions.length
    const correct = resultQuestions.filter((q) => q.isCorrect).length
    const wrong = resultQuestions.filter((q) => q.userAnswer && !q.isCorrect).length
    const skipped = resultQuestions.filter((q) => !q.userAnswer).length
    const confidences = resultQuestions
      .map((q) => q.confidenceRating)
      .filter((c): c is number => typeof c === 'number')
    const avgConfidence =
      confidences.length > 0
        ? confidences.reduce((a, b) => a + b, 0) / confidences.length
        : 0
    const score = sessionResult.score ?? 0
    const isPass = score >= 60
    const elapsedMin = Math.max(1, Math.round((Date.now() - startedAt) / 60_000))

    return (
      <SafeAreaView className="flex-1 bg-slate-50 px-5">
        <Stack.Screen options={{ headerShown: false }} />
        <ScrollView contentContainerStyle={{ paddingVertical: 32 }}>
          <View
            className="bg-white rounded-3xl p-7 items-center"
            style={{ shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 16, elevation: 3 }}
          >
            <View
              className="w-20 h-20 rounded-full items-center justify-center mb-4"
              style={{ backgroundColor: isPass ? '#ecfdf5' : '#fff7ed' }}
            >
              <Trophy size={36} color={isPass ? '#10b981' : '#f97316'} />
            </View>
            <Text className="text-4xl font-bold text-gray-900">{Math.round(score)}%</Text>
            <Text className="text-gray-500 mt-1">{t('mobile.session.sessionComplete')}</Text>

            {/* Breakdown grid */}
            <View className="flex-row gap-3 w-full mt-6">
              <StatBox
                icon={<Target size={18} color="#10b981" />}
                bg="#ecfdf5"
                label={t('mobile.session.correctLabel')}
                value={`${correct}/${total}`}
              />
              <StatBox
                icon={<XCircle size={18} color="#ef4444" />}
                bg="#fef2f2"
                label={t('mobile.session.wrongLabel')}
                value={String(wrong)}
              />
            </View>
            <View className="flex-row gap-3 w-full mt-3">
              <StatBox
                icon={<Zap size={18} color="#6366f1" />}
                bg="#eef2ff"
                label={t('mobile.session.confidenceLabel')}
                value={`${avgConfidence.toFixed(1)}/5`}
              />
              <StatBox
                icon={<Clock size={18} color="#f59e0b" />}
                bg="#fffbeb"
                label={t('mobile.session.timeLabel')}
                value={`${elapsedMin}m`}
              />
            </View>

            {skipped > 0 && (
              <Text className="text-gray-400 text-xs mt-4">
                {skipped} {t('mobile.session.skippedLabel')}
              </Text>
            )}

            <TouchableOpacity
              onPress={() => router.replace('/(tabs)')}
              className="bg-blue-600 rounded-xl py-3.5 px-8 mt-7 w-full items-center"
            >
              <Text className="text-white font-semibold">{t('mobile.session.backHome')}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    )
  }

  if (!current) {
    return (
      <SafeAreaView className="flex-1 bg-slate-50 items-center justify-center">
        <Stack.Screen options={{ headerShown: false }} />
        <Text className="text-gray-500">{t('mobile.noQuestions')}</Text>
        <TouchableOpacity onPress={() => router.back()} className="mt-4 bg-blue-600 rounded-xl px-5 py-2.5">
          <Text className="text-white font-semibold">{t('common.back')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    )
  }

  const progress = ((currentIdx + 1) / questions.length) * 100
  const options = current.options ?? []

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View className="px-4 py-3 flex-row items-center bg-white border-b border-gray-100">
        <TouchableOpacity onPress={confirmExit} className="p-1 mr-3">
          <X size={22} color="#64748b" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-xs text-gray-400 font-medium">
            {t('mobile.session.questionLabel')} {currentIdx + 1} / {questions.length}
          </Text>
          <View className="h-1.5 bg-gray-100 rounded-full mt-1.5 overflow-hidden">
            <View
              style={{ width: `${progress}%`, height: '100%', backgroundColor: '#2563eb', borderRadius: 999 }}
            />
          </View>
        </View>
      </View>

      <GestureDetector gesture={swipe}>
        <Animated.View style={[{ flex: 1 }, cardStyle]}>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
            <View className="bg-white border border-gray-100 rounded-2xl p-5">
              <Text className="text-gray-900 text-base font-semibold leading-6 mb-5">
                {current.questionText}
              </Text>

              {options.map((opt, i) => {
                const letter = opt.charAt(0)
                const isSelected = selectedAnswer === letter
                const isAnswerCorrect = letter === current.correctAnswer
                let bg = '#f8fafc'
                let border = '#e2e8f0'
                let textColor = '#0f172a'

                if (submitted) {
                  if (isAnswerCorrect) {
                    bg = '#ecfdf5'
                    border = '#10b981'
                    textColor = '#065f46'
                  } else if (isSelected) {
                    bg = '#fef2f2'
                    border = '#ef4444'
                    textColor = '#991b1b'
                  }
                } else if (isSelected) {
                  bg = '#eff6ff'
                  border = '#2563eb'
                }

                return (
                  <TouchableOpacity
                    key={i}
                    onPress={() => handleAnswer(letter)}
                    disabled={submitted}
                    activeOpacity={0.85}
                    style={{
                      backgroundColor: bg,
                      borderColor: border,
                      borderWidth: 1.5,
                      borderRadius: 14,
                      padding: 14,
                      marginBottom: 10,
                      flexDirection: 'row',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ flex: 1, color: textColor, fontWeight: isSelected ? '600' : '500', fontSize: 14 }}>
                      {opt}
                    </Text>
                    {submitted && isAnswerCorrect && <CheckCircle size={18} color="#10b981" />}
                    {submitted && isSelected && !isAnswerCorrect && <XCircle size={18} color="#ef4444" />}
                  </TouchableOpacity>
                )
              })}

              {!submitted && <ConfidenceSlider value={confidence} onChange={setConfidence} />}
            </View>

            {submitted && current.explanation ? (
              <View
                className="rounded-2xl p-4 mt-4 border"
                style={{
                  backgroundColor: isCorrect ? '#ecfdf5' : '#fff7ed',
                  borderColor: isCorrect ? '#a7f3d0' : '#fed7aa',
                }}
              >
                <View className="flex-row items-center mb-1.5">
                  {isCorrect ? (
                    <>
                      <CheckCircle size={16} color="#059669" />
                      <Text className="text-green-800 font-semibold text-sm ml-1.5">{t('session.correct')}</Text>
                    </>
                  ) : (
                    <>
                      <XCircle size={16} color="#ea580c" />
                      <Text className="text-orange-800 font-semibold text-sm ml-1.5">
                        {t('session.notQuite', { answer: current.correctAnswer })}
                      </Text>
                    </>
                  )}
                </View>
                <Text className="text-gray-700 text-sm leading-5">{current.explanation}</Text>
              </View>
            ) : null}

            {submitted ? (
              <>
                <Text className="text-center text-gray-400 text-xs mt-3">
                  {t('mobile.session.swipeHint')}
                </Text>
                <TouchableOpacity
                  onPress={goNext}
                  disabled={completeSession.isPending}
                  className="bg-blue-600 rounded-2xl py-4 mt-3 flex-row items-center justify-center"
                  style={{ opacity: completeSession.isPending ? 0.7 : 1 }}
                >
                  {completeSession.isPending ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Text className="text-white font-bold text-base">
                        {isLast ? t('session.completeBtn') : t('session.next')}
                      </Text>
                      <ChevronRight size={18} color="#fff" />
                    </>
                  )}
                </TouchableOpacity>
              </>
            ) : null}
          </ScrollView>
        </Animated.View>
      </GestureDetector>
    </SafeAreaView>
  )
}

function StatBox({
  icon, bg, label, value,
}: { icon: React.ReactNode; bg: string; label: string; value: string }) {
  return (
    <View
      style={{ flex: 1, backgroundColor: bg, borderRadius: 14, padding: 12, alignItems: 'flex-start' }}
    >
      {icon}
      <Text style={{ fontSize: 11, color: '#64748b', marginTop: 6, fontWeight: '600' }}>{label}</Text>
      <Text style={{ fontSize: 18, color: '#0f172a', marginTop: 2, fontWeight: '700' }}>{value}</Text>
    </View>
  )
}
