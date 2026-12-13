import { useState, useRef } from 'react'
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Stethoscope,
  BookOpen,
  ClipboardList,
  Upload,
  RotateCcw,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  XCircle,
  User,
  Activity,
  Pill,
  FlaskConical,
  Brain,
  ChevronDown,
  ChevronRight,
} from 'lucide-react-native'
import type { LucideIcon } from 'lucide-react-native'
import type { Course, Subject } from '@medtrack/shared'
import api from '../../src/api/client'

type Step = 'source' | 'generating' | 'case' | 'submitting' | 'result'
type SourceType = 'course' | 'subject' | 'text'

interface CaseSimulation {
  simulationId?: string
  patientInfo: { age: number; gender: string; occupation: string; chiefComplaint: string }
  historyOfPresentIllness: string
  pastMedicalHistory: string[]
  medications: string[]
  vitalSigns: {
    bloodPressure: string
    heartRate: string
    respiratoryRate: string
    temperature: string
    oxygenSaturation: string
  }
  physicalExamination: {
    general: string
    cardiovascular: string
    respiratory: string
    abdomen: string
    other: string
  }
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

function VitalBadge({ label, value }: { label: string; value: string }) {
  return (
    <View className="bg-blue-50 border border-blue-100 rounded-xl px-2 py-2 flex-1 items-center">
      <Text className="text-[9px] font-medium text-blue-400 uppercase">{label}</Text>
      <Text className="text-xs font-bold text-blue-800 mt-0.5" numberOfLines={1}>
        {value}
      </Text>
    </View>
  )
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(true)
  return (
    <View className="bg-white border border-gray-200 rounded-2xl overflow-hidden mb-3">
      <TouchableOpacity
        onPress={() => setOpen((o) => !o)}
        className="flex-row items-center justify-between px-4 py-3"
        activeOpacity={0.7}
      >
        <View className="flex-row items-center">
          <Icon size={16} color="#3b82f6" />
          <Text className="text-sm font-semibold text-gray-900 ml-2">{title}</Text>
        </View>
        {open ? (
          <ChevronDown size={16} color="#9ca3af" />
        ) : (
          <ChevronRight size={16} color="#9ca3af" />
        )}
      </TouchableOpacity>
      {open && <View className="px-4 pb-4">{children}</View>}
    </View>
  )
}

export default function SimulationsTab() {
  const { t } = useTranslation()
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
  const scrollRef = useRef<ScrollView>(null)

  const { data: courses = [] } = useQuery<Course[]>({
    queryKey: ['courses'],
    queryFn: () => api.get<Course[]>('/courses').then((r) => r.data),
  })

  const { data: subjects = [] } = useQuery<Subject[]>({
    queryKey: ['subjects-for-sim', selectedCourseId],
    queryFn: () =>
      selectedCourseId
        ? api
            .get<Subject[]>(`/courses/${selectedCourseId}/subjects`)
            .then((r) => r.data)
        : Promise.resolve<Subject[]>([]),
    enabled: !!selectedCourseId && sourceType === 'subject',
  })

  const generateCase = async () => {
    setError('')
    setStep('generating')
    try {
      let data: CaseSimulation
      if (sourceType === 'subject' && selectedSubjectId) {
        data = await api
          .post(`/simulations/generate/subject/${selectedSubjectId}`)
          .then((r) => r.data)
      } else if (sourceType === 'course' && selectedCourseId) {
        data = await api
          .post(`/simulations/generate/course/${selectedCourseId}`)
          .then((r) => r.data)
      } else {
        data = await api
          .post('/simulations/generate/text', { topic: textTopic, content: textContent })
          .then((r) => r.data)
      }
      setCaseData(data)
      setStep('case')
      scrollRef.current?.scrollTo({ y: 0, animated: false })
    } catch {
      setError(t('simulations.failedGenerate'))
      setStep('source')
    }
  }

  const submitDiagnosis = async () => {
    if (!diagnosis.trim() || !caseData) return
    setStep('submitting')
    try {
      const result = await api
        .post('/simulations/evaluate', {
          simulationId: caseData.simulationId,
          studentDiagnosis: diagnosis,
          studentReasoning: reasoning,
        })
        .then((r) => r.data)
      setEvaluation(result)
      setStep('result')
      scrollRef.current?.scrollTo({ y: 0, animated: false })
    } catch {
      setError(t('simulations.failedEvaluate'))
      setStep('case')
    }
  }

  const reset = () => {
    setStep('source')
    setCaseData(null)
    setEvaluation(null)
    setDiagnosis('')
    setReasoning('')
    setError('')
    setSelectedCourseId('')
    setSelectedSubjectId('')
    setTextTopic('')
    setTextContent('')
  }

  const canGenerate =
    (sourceType === 'course' && !!selectedCourseId) ||
    (sourceType === 'subject' && !!selectedSubjectId) ||
    (sourceType === 'text' && !!textTopic.trim())

  const SOURCE_TYPES: { id: SourceType; label: string; icon: LucideIcon; desc: string }[] = [
    {
      id: 'course',
      label: t('simulations.myCourses'),
      icon: BookOpen,
      desc: t('simulations.pickCourse'),
    },
    {
      id: 'subject',
      label: t('simulations.mySubjects'),
      icon: ClipboardList,
      desc: t('simulations.pickSubject'),
    },
    {
      id: 'text',
      label: t('simulations.uploadPaste'),
      icon: Upload,
      desc: t('simulations.fileOrText'),
    },
  ]

  const resultGradient =
    evaluation && evaluation.score >= 70
      ? '#10b981'
      : evaluation && evaluation.score >= 40
        ? '#f59e0b'
        : '#ef4444'

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <View className="px-4 pt-4 pb-2 flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <View className="flex-row items-center">
              <Stethoscope size={22} color="#2563eb" />
              <Text className="text-2xl font-bold text-gray-900 ml-2">
                {t('simulations.title')}
              </Text>
            </View>
            <Text className="text-xs text-gray-400 mt-0.5" numberOfLines={2}>
              {t('simulations.subtitle')}
            </Text>
          </View>
          {(step === 'case' || step === 'result') && (
            <TouchableOpacity
              onPress={reset}
              className="flex-row items-center border border-gray-200 rounded-xl px-3 py-2 bg-white"
            >
              <RotateCcw size={14} color="#64748b" />
              <Text className="text-xs text-gray-600 font-semibold ml-1.5">
                {t('simulations.newCase')}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
        >
          {error ? (
            <View className="mb-4 flex-row items-center bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
              <AlertCircle size={16} color="#dc2626" />
              <Text className="text-sm text-red-700 ml-2 flex-1">{error}</Text>
            </View>
          ) : null}

          {/* STEP 1: Source selection */}
          {step === 'source' && (
            <View>
              <View className="bg-white border border-gray-200 rounded-2xl p-4 mb-4">
                <Text className="text-sm font-semibold text-gray-700 mb-3">
                  {t('simulations.chooseSource')}
                </Text>
                <View className="flex-row gap-2 mb-4">
                  {SOURCE_TYPES.map((tp) => {
                    const active = sourceType === tp.id
                    return (
                      <TouchableOpacity
                        key={tp.id}
                        onPress={() => setSourceType(tp.id)}
                        className={`flex-1 items-center p-3 rounded-xl border-2 ${
                          active ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'
                        }`}
                        activeOpacity={0.8}
                      >
                        <tp.icon size={18} color={active ? '#2563eb' : '#9ca3af'} />
                        <Text
                          className={`text-xs font-semibold mt-1.5 text-center ${
                            active ? 'text-blue-700' : 'text-gray-700'
                          }`}
                        >
                          {tp.label}
                        </Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>

                {sourceType === 'course' && (
                  <View>
                    <Text className="text-[11px] font-medium text-gray-500 mb-2">
                      {t('simulations.selectCourse')}
                    </Text>
                    {courses.length === 0 ? (
                      <Text className="text-sm text-gray-400 italic">
                        {t('simulations.noCoursesYet')}
                      </Text>
                    ) : (
                      <View>
                        {courses.map((c) => {
                          const active = selectedCourseId === c.id
                          return (
                            <TouchableOpacity
                              key={c.id}
                              onPress={() => setSelectedCourseId(c.id)}
                              className={`p-3 rounded-xl border mb-2 ${
                                active
                                  ? 'border-blue-500 bg-blue-50'
                                  : 'border-gray-200 bg-white'
                              }`}
                            >
                              <Text
                                className={`text-sm font-semibold ${
                                  active ? 'text-blue-800' : 'text-gray-800'
                                }`}
                              >
                                {c.name}
                              </Text>
                              <Text className="text-xs text-gray-400 mt-0.5">
                                {c.subjects?.length ?? 0} {t('courses.subjects')}
                              </Text>
                            </TouchableOpacity>
                          )
                        })}
                      </View>
                    )}
                  </View>
                )}

                {sourceType === 'subject' && (
                  <View>
                    <Text className="text-[11px] font-medium text-gray-500 mb-2">
                      {t('simulations.selectCourseFirst')}
                    </Text>
                    <View className="flex-row flex-wrap gap-2 mb-3">
                      {courses.map((c) => {
                        const active = selectedCourseId === c.id
                        return (
                          <TouchableOpacity
                            key={c.id}
                            onPress={() => {
                              setSelectedCourseId(c.id)
                              setSelectedSubjectId('')
                            }}
                            className={`px-3 py-2 rounded-xl border ${
                              active
                                ? 'border-blue-500 bg-blue-50'
                                : 'border-gray-200 bg-white'
                            }`}
                          >
                            <Text
                              className={`text-xs font-semibold ${
                                active ? 'text-blue-700' : 'text-gray-700'
                              }`}
                            >
                              {c.name}
                            </Text>
                          </TouchableOpacity>
                        )
                      })}
                    </View>
                    {selectedCourseId ? (
                      <View>
                        <Text className="text-[11px] font-medium text-gray-500 mb-2">
                          {t('simulations.pickSubjectLabel')}
                        </Text>
                        {subjects.length === 0 ? (
                          <Text className="text-sm text-gray-400 italic">
                            {t('simulations.noSubjectsYet')}
                          </Text>
                        ) : (
                          subjects.map((s) => {
                            const active = selectedSubjectId === s.id
                            return (
                              <TouchableOpacity
                                key={s.id}
                                onPress={() => setSelectedSubjectId(s.id)}
                                className={`p-3 rounded-xl border mb-2 ${
                                  active
                                    ? 'border-blue-500 bg-blue-50'
                                    : 'border-gray-200 bg-white'
                                }`}
                              >
                                <Text
                                  className={`text-sm font-semibold ${
                                    active ? 'text-blue-800' : 'text-gray-800'
                                  }`}
                                >
                                  {s.name}
                                </Text>
                                <Text className="text-xs text-gray-400 mt-0.5">
                                  {s.materials?.length ?? 0} {t('courses.materials')}
                                </Text>
                              </TouchableOpacity>
                            )
                          })
                        )}
                      </View>
                    ) : null}
                  </View>
                )}

                {sourceType === 'text' && (
                  <View>
                    <Text className="text-[11px] font-medium text-gray-500 mb-1.5">
                      {t('simulations.topic')}
                    </Text>
                    <TextInput
                      value={textTopic}
                      onChangeText={setTextTopic}
                      placeholder={t('simulations.topicPlaceholder')}
                      placeholderTextColor="#9ca3af"
                      className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white text-gray-900 mb-3"
                    />
                    <Text className="text-[11px] font-medium text-gray-500 mb-1.5">
                      {t('simulations.pasteNotes')}
                    </Text>
                    <TextInput
                      value={textContent}
                      onChangeText={setTextContent}
                      placeholder={t('simulations.pasteNotesPlaceholder')}
                      placeholderTextColor="#9ca3af"
                      multiline
                      numberOfLines={5}
                      textAlignVertical="top"
                      className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white text-gray-900 min-h-[110px]"
                    />
                  </View>
                )}
              </View>

              <TouchableOpacity
                onPress={generateCase}
                disabled={!canGenerate}
                className={`flex-row items-center justify-center rounded-2xl py-4 ${
                  canGenerate ? 'bg-blue-600' : 'bg-gray-200'
                }`}
                activeOpacity={0.85}
              >
                <Sparkles size={16} color={canGenerate ? '#fff' : '#9ca3af'} />
                <Text
                  className={`font-semibold text-sm ml-2 ${
                    canGenerate ? 'text-white' : 'text-gray-400'
                  }`}
                >
                  {t('simulations.generateCase')}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* STEP 2: Generating */}
          {step === 'generating' && (
            <View className="bg-white border border-gray-200 rounded-2xl px-6 py-16 items-center">
              <View className="w-14 h-14 bg-blue-100 rounded-2xl items-center justify-center">
                <ActivityIndicator size="large" color="#2563eb" />
              </View>
              <Text className="font-bold text-gray-900 mt-4">
                {t('simulations.generating')}
              </Text>
              <Text className="text-xs text-gray-400 mt-1 text-center">
                {t('simulations.generatingSubtitle')}
              </Text>
            </View>
          )}

          {/* STEP 3: Case presentation */}
          {(step === 'case' || step === 'submitting') && caseData && (
            <View>
              <View
                className="rounded-2xl p-4 mb-3"
                style={{ backgroundColor: '#1d4ed8' }}
              >
                <View className="flex-row items-center mb-1">
                  <User size={14} color="#fff" />
                  <Text className="text-white text-xs ml-1.5 font-medium opacity-80">
                    {t('simulations.patient')}
                  </Text>
                  <View className="bg-white/20 rounded-full px-2 py-0.5 ml-2">
                    <Text className="text-[10px] text-white capitalize">
                      {caseData.difficulty}
                    </Text>
                  </View>
                </View>
                <Text className="text-white text-lg font-bold">
                  {caseData.patientInfo.age}y {caseData.patientInfo.gender} ·{' '}
                  {caseData.patientInfo.occupation}
                </Text>
                <Text className="text-blue-100 text-sm font-medium mt-1">
                  {caseData.patientInfo.chiefComplaint}
                </Text>
              </View>

              <View className="flex-row gap-1.5 mb-3">
                <VitalBadge label="PA" value={caseData.vitalSigns.bloodPressure} />
                <VitalBadge label="FC" value={caseData.vitalSigns.heartRate} />
                <VitalBadge label="FR" value={caseData.vitalSigns.respiratoryRate} />
                <VitalBadge label="T°" value={caseData.vitalSigns.temperature} />
                <VitalBadge label="SpO₂" value={caseData.vitalSigns.oxygenSaturation} />
              </View>

              <Section icon={ClipboardList} title={t('simulations.historyTitle')}>
                <Text className="text-sm text-gray-700 leading-5">
                  {caseData.historyOfPresentIllness}
                </Text>
              </Section>

              <Section icon={Activity} title={t('simulations.pastHistory')}>
                {caseData.pastMedicalHistory.length === 0 ? (
                  <Text className="text-sm text-gray-400 italic">—</Text>
                ) : (
                  caseData.pastMedicalHistory.map((item, i) => (
                    <View key={i} className="flex-row mb-1">
                      <Text className="text-blue-400 mr-2">•</Text>
                      <Text className="text-sm text-gray-700 flex-1">{item}</Text>
                    </View>
                  ))
                )}
              </Section>

              <Section icon={Pill} title={t('simulations.medications')}>
                {caseData.medications.length === 0 ? (
                  <Text className="text-sm text-gray-400 italic">—</Text>
                ) : (
                  caseData.medications.map((m, i) => (
                    <View key={i} className="flex-row mb-1">
                      <Text className="text-blue-400 mr-2">•</Text>
                      <Text className="text-sm text-gray-700 flex-1">{m}</Text>
                    </View>
                  ))
                )}
              </Section>

              <Section icon={User} title={t('simulations.physicalExam')}>
                {Object.entries(caseData.physicalExamination).map(([key, val]) => (
                  <View key={key} className="flex-row mb-2">
                    <Text className="text-[11px] font-semibold text-gray-400 w-20 capitalize">
                      {key}:
                    </Text>
                    <Text className="text-sm text-gray-700 flex-1">{val}</Text>
                  </View>
                ))}
              </Section>

              <Section icon={FlaskConical} title={t('simulations.investigations')}>
                {caseData.investigations.map((inv, i) => (
                  <View key={i} className="bg-gray-50 rounded-xl px-3 py-2.5 mb-2">
                    <Text className="text-[10px] font-bold text-gray-400 uppercase">
                      {inv.test}
                    </Text>
                    <Text className="text-sm font-medium text-gray-800 mt-0.5">
                      {inv.result}
                    </Text>
                  </View>
                ))}
              </Section>

              <View className="bg-white border-2 border-blue-200 rounded-2xl p-4 mt-2">
                <View className="flex-row items-center mb-3">
                  <Brain size={16} color="#2563eb" />
                  <Text className="text-sm font-bold text-gray-900 ml-2">
                    {t('simulations.yourDiagnosis')}
                  </Text>
                </View>
                <Text className="text-[11px] font-medium text-gray-500 mb-1.5">
                  {t('simulations.diagnosisLabel')} *
                </Text>
                <TextInput
                  value={diagnosis}
                  onChangeText={setDiagnosis}
                  placeholder={t('simulations.diagnosisPlaceholder')}
                  placeholderTextColor="#9ca3af"
                  className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white text-gray-900 mb-3"
                />
                <Text className="text-[11px] font-medium text-gray-500 mb-1.5">
                  {t('simulations.reasoningLabel')}
                </Text>
                <TextInput
                  value={reasoning}
                  onChangeText={setReasoning}
                  placeholder={t('simulations.reasoningPlaceholder')}
                  placeholderTextColor="#9ca3af"
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white text-gray-900 min-h-[80px] mb-3"
                />
                <TouchableOpacity
                  onPress={submitDiagnosis}
                  disabled={!diagnosis.trim() || step === 'submitting'}
                  className={`flex-row items-center justify-center rounded-xl py-3 ${
                    diagnosis.trim() && step !== 'submitting'
                      ? 'bg-blue-600'
                      : 'bg-gray-200'
                  }`}
                  activeOpacity={0.85}
                >
                  {step === 'submitting' ? (
                    <>
                      <ActivityIndicator size="small" color="#fff" />
                      <Text className="text-white font-semibold text-sm ml-2">
                        {t('simulations.evaluating')}
                      </Text>
                    </>
                  ) : (
                    <>
                      <CheckCircle2
                        size={16}
                        color={diagnosis.trim() ? '#fff' : '#9ca3af'}
                      />
                      <Text
                        className={`font-semibold text-sm ml-2 ${
                          diagnosis.trim() ? 'text-white' : 'text-gray-400'
                        }`}
                      >
                        {t('simulations.submitDiagnosis')}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* STEP 4: Result */}
          {step === 'result' && evaluation && caseData && (
            <View>
              <View
                className="rounded-2xl p-5 mb-3"
                style={{ backgroundColor: resultGradient }}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-white/80 text-xs font-medium mb-1">
                      {t('simulations.yourResult')}
                    </Text>
                    <View className="flex-row items-center">
                      {evaluation.isCorrect ? (
                        <CheckCircle2 size={26} color="#fff" />
                      ) : evaluation.score >= 40 ? (
                        <AlertCircle size={26} color="#fff" />
                      ) : (
                        <XCircle size={26} color="#fff" />
                      )}
                      <View className="ml-2 flex-1">
                        <Text className="text-white text-lg font-bold" numberOfLines={2}>
                          {evaluation.verdict}
                        </Text>
                      </View>
                    </View>
                    <Text className="text-white/90 text-xs mt-1">
                      {evaluation.feedback}
                    </Text>
                  </View>
                  <View className="items-center">
                    <Text className="text-white text-4xl font-black">
                      {evaluation.score}
                    </Text>
                    <Text className="text-white/70 text-xs">/ 100</Text>
                  </View>
                </View>
              </View>

              <View className="bg-white border border-gray-200 rounded-2xl p-4 mb-3">
                <Text className="text-[11px] font-semibold text-gray-400 uppercase mb-1">
                  {t('simulations.correctDiagnosis')}
                </Text>
                <Text className="text-base font-bold text-gray-900">
                  {evaluation.correctDiagnosis}
                </Text>
                <Text className="text-sm text-gray-600 mt-2 leading-5">
                  {evaluation.explanation}
                </Text>
              </View>

              <View className="bg-green-50 border border-green-100 rounded-2xl p-4 mb-3">
                <View className="flex-row items-center mb-2">
                  <CheckCircle2 size={16} color="#15803d" />
                  <Text className="text-sm font-semibold text-green-800 ml-2">
                    {t('simulations.gotRight')}
                  </Text>
                </View>
                {evaluation.strengths.length > 0 ? (
                  evaluation.strengths.map((s, i) => (
                    <View key={i} className="flex-row mb-1">
                      <Text className="text-green-500 mr-2">✓</Text>
                      <Text className="text-sm text-green-700 flex-1">{s}</Text>
                    </View>
                  ))
                ) : (
                  <Text className="text-sm text-green-600 italic">
                    {t('simulations.keepPracticing')}
                  </Text>
                )}
              </View>

              <View className="bg-amber-50 border border-amber-100 rounded-2xl p-4 mb-3">
                <View className="flex-row items-center mb-2">
                  <AlertCircle size={16} color="#b45309" />
                  <Text className="text-sm font-semibold text-amber-800 ml-2">
                    {t('simulations.improve')}
                  </Text>
                </View>
                {evaluation.improvements.length > 0 ? (
                  evaluation.improvements.map((s, i) => (
                    <View key={i} className="flex-row mb-1">
                      <Text className="text-amber-500 mr-2">→</Text>
                      <Text className="text-sm text-amber-700 flex-1">{s}</Text>
                    </View>
                  ))
                ) : (
                  <Text className="text-sm text-amber-600 italic">
                    {t('simulations.nothingToImprove')}
                  </Text>
                )}
              </View>

              <View className="bg-blue-50 border border-blue-100 rounded-2xl p-4 mb-3 flex-row">
                <Brain size={20} color="#2563eb" />
                <View className="ml-2 flex-1">
                  <Text className="text-[11px] font-semibold text-blue-600 uppercase mb-1">
                    {t('simulations.keyLearning')}
                  </Text>
                  <Text className="text-sm text-blue-900">{evaluation.keyLearning}</Text>
                </View>
              </View>

              {evaluation.differentialDiagnoses && evaluation.differentialDiagnoses.length > 0 && (
                <View className="bg-white border border-gray-200 rounded-2xl p-4 mb-3">
                  <Text className="text-[11px] font-semibold text-gray-400 uppercase mb-2">
                    {t('simulations.differentials')}
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {evaluation.differentialDiagnoses.map((d, i) => (
                      <View key={i} className="bg-gray-100 rounded-full px-3 py-1">
                        <Text className="text-xs text-gray-600">{d}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {evaluation.keyTeachingPoints && evaluation.keyTeachingPoints.length > 0 && (
                <View className="bg-white border border-gray-200 rounded-2xl p-4 mb-3">
                  <Text className="text-[11px] font-semibold text-gray-400 uppercase mb-2">
                    {t('simulations.teachingPoints')}
                  </Text>
                  {evaluation.keyTeachingPoints.map((p, i) => (
                    <View key={i} className="flex-row mb-1.5">
                      <Text className="text-blue-400 mr-2">•</Text>
                      <Text className="text-sm text-gray-700 flex-1">{p}</Text>
                    </View>
                  ))}
                </View>
              )}

              <TouchableOpacity
                onPress={reset}
                className="flex-row items-center justify-center bg-blue-600 rounded-2xl py-4 mt-2"
                activeOpacity={0.85}
              >
                <Sparkles size={16} color="#fff" />
                <Text className="text-white font-semibold text-sm ml-2">
                  {t('simulations.tryAnother')}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
