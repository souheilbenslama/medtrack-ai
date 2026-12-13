import { useState } from 'react'
import {
  View, Text, TouchableOpacity, ScrollView, ActivityIndicator,
  TextInput, Modal, KeyboardAvoidingView, Platform,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter, Stack } from 'expo-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Plus, Calendar } from 'lucide-react-native'
import type { Course, Subject } from '@medtrack/shared'
import api from '../../src/api/client'
import { urgencyDotColor } from '../../src/lib/colors'

export default function CourseDetail() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>()
  const { t } = useTranslation()
  const router = useRouter()
  const qc = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [examDate, setExamDate] = useState('')
  const [error, setError] = useState('')

  const { data: course, isLoading } = useQuery<Course>({
    queryKey: ['course', courseId],
    queryFn: () => api.get(`/courses/${courseId}`).then((r) => r.data),
  })

  const create = useMutation({
    mutationFn: () => {
      const payload: { name: string; examDate?: string } = { name }
      if (examDate) payload.examDate = new Date(examDate).toISOString()
      return api.post(`/courses/${courseId}/subjects`, payload).then((r) => r.data)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['course', courseId] })
      setAdding(false)
      setName('')
      setExamDate('')
      setError('')
    },
    onError: (err) => {
      const e = err as { response?: { data?: { message?: string } } }
      setError(e.response?.data?.message ?? 'Échec')
    },
  })

  const subjects: Subject[] = course?.subjects ?? []

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />

      <View className="px-4 py-3 flex-row items-center justify-between border-b border-gray-100 bg-white">
        <TouchableOpacity onPress={() => router.back()} className="flex-row items-center">
          <ChevronLeft size={22} color="#0f172a" />
          <Text className="text-gray-700 ml-1 text-sm">{t('common.back')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setAdding(true)}
          className="bg-blue-600 rounded-lg px-3 py-1.5 flex-row items-center"
        >
          <Plus size={14} color="#fff" />
          <Text className="text-white font-semibold text-xs ml-1">{t('courses.addSubject')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {isLoading ? (
          <ActivityIndicator size="large" color="#2563eb" style={{ marginTop: 80 }} />
        ) : (
          <>
            <Text className="text-2xl font-bold text-gray-900">{course?.name}</Text>
            {course?.description ? (
              <Text className="text-gray-500 text-sm mt-1 mb-4">{course.description}</Text>
            ) : (
              <View style={{ height: 16 }} />
            )}

            <Text className="text-xs uppercase tracking-wide text-gray-400 font-semibold mb-2">
              {subjects.length} {t('courses.subjects')}
            </Text>

            {subjects.length === 0 ? (
              <View className="bg-white border border-gray-100 rounded-2xl p-8 items-center">
                <Text className="text-gray-400 text-sm">{t('courses.noSubjects')}</Text>
              </View>
            ) : (
              subjects.map((s) => {
                const days = s.examDate
                  ? Math.ceil(
                      (new Date(s.examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
                    )
                  : null
                const dot = urgencyDotColor(days)
                return (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => router.push(`/subjects/${s.id}`)}
                    activeOpacity={0.85}
                    className="bg-white border border-gray-100 rounded-2xl p-4 mb-3 flex-row items-center"
                  >
                    <View className="flex-1">
                      <Text className="text-gray-900 font-semibold text-base" numberOfLines={1}>
                        {s.name}
                      </Text>
                      {s.examDate && (
                        <View className="flex-row items-center mt-1">
                          <Calendar size={12} color="#64748b" />
                          <Text className="text-xs text-gray-500 ml-1">
                            {new Date(s.examDate).toLocaleDateString('fr-FR')} · {days}j
                          </Text>
                        </View>
                      )}
                    </View>
                    <View
                      style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot, marginRight: 8 }}
                    />
                    <ChevronRight size={18} color="#cbd5e1" />
                  </TouchableOpacity>
                )
              })
            )}
          </>
        )}
      </ScrollView>

      {/* Add subject modal */}
      <Modal visible={adding} transparent animationType="slide" onRequestClose={() => setAdding(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}
        >
          <View className="bg-white rounded-t-3xl p-5 pb-8">
            <Text className="text-lg font-bold text-gray-900 mb-4">{t('courses.addSubject')}</Text>

            <Text className="text-xs font-semibold text-gray-700 uppercase mb-1.5 tracking-wide">
              {t('courses.subjectName')}
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('courses.namePlaceholder')}
              placeholderTextColor="#94a3b8"
              className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-4"
            />

            <Text className="text-xs font-semibold text-gray-700 uppercase mb-1.5 tracking-wide">
              {t('courses.examDate')} ({t('common.optional')})
            </Text>
            <TextInput
              value={examDate}
              onChangeText={setExamDate}
              placeholder="AAAA-MM-JJ"
              placeholderTextColor="#94a3b8"
              className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-4"
            />

            {error ? <Text className="text-red-500 text-sm mb-2">{error}</Text> : null}

            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={() => setAdding(false)}
                className="flex-1 border border-gray-200 rounded-xl py-3 items-center"
              >
                <Text className="text-gray-700 font-semibold">{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={!name.trim() || create.isPending}
                onPress={() => create.mutate()}
                className="flex-1 bg-blue-600 rounded-xl py-3 items-center"
                style={{ opacity: !name.trim() || create.isPending ? 0.6 : 1 }}
              >
                {create.isPending ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text className="text-white font-semibold">{t('common.create')}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  )
}
