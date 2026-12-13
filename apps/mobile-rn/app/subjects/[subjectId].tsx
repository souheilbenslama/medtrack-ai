import {
  View, Text, TouchableOpacity, ScrollView, ActivityIndicator,
  TextInput, Modal, KeyboardAvoidingView, Platform, Alert,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter, Stack } from 'expo-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  ChevronLeft, Calendar, Play, FileText, Mic, Plus, Pencil, Trash2,
  AlignLeft, FileUp, Upload,
} from 'lucide-react-native'
import { useState } from 'react'
import * as DocumentPicker from 'expo-document-picker'
import { format, parseISO } from 'date-fns'
import { fr as frLocale, enUS } from 'date-fns/locale'
import type { Subject, Material } from '@medtrack/shared'
import api from '../../src/api/client'
import { useLanguageStore } from '../../src/store/language'

type InputMode = 'text' | 'pdf'

export default function SubjectDetail() {
  const { subjectId } = useLocalSearchParams<{ subjectId: string }>()
  const { t } = useTranslation()
  const router = useRouter()
  const qc = useQueryClient()
  const lang = useLanguageStore((s) => s.lang)
  const dateLocale = lang === 'en' ? enUS : frLocale
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Material | null>(null)
  const [form, setForm] = useState<{
    title: string
    content: string
    pdfPath?: string | null
    pdfName?: string | null
    pdfBytes?: number | null
  }>({ title: '', content: '' })
  const [formError, setFormError] = useState('')
  const [mode, setMode] = useState<InputMode>('text')
  const [pdfName, setPdfName] = useState<string | null>(null)
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useState('')

  const { data: subject, isLoading } = useQuery<Subject>({
    queryKey: ['subject', subjectId],
    queryFn: () => api.get(`/subjects/${subjectId}`).then((r) => r.data),
  })

  const { data: materials = [] } = useQuery<Material[]>({
    queryKey: ['materials', subjectId],
    queryFn: () => api.get(`/subjects/${subjectId}/materials`).then((r) => r.data),
    enabled: !!subjectId,
  })

  const { data: history } = useQuery<{
    sessions: Array<{
      id: string; startedAt: string; questionCount: number; sessionType: string
      score: number | null; completedAt: string | null
    }>
  }>({
    queryKey: ['subject-history', subjectId],
    queryFn: () => api.get(`/analytics/subjects/${subjectId}/history`).then((r) => r.data),
    enabled: !!subjectId,
  })

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['subject', subjectId] })
    qc.invalidateQueries({ queryKey: ['materials', subjectId] })
    qc.invalidateQueries({ queryKey: ['subject-history', subjectId] })
  }

  const discardSession = useMutation({
    mutationFn: (id: string) => api.delete(`/sessions/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subject-history', subjectId] }),
  })

  const retakeSession = useMutation({
    mutationFn: (id: string) =>
      api.post(`/sessions/${id}/retake`).then((r) => r.data as { id: string }),
    onSuccess: (session) => {
      qc.invalidateQueries({ queryKey: ['subject-history', subjectId] })
      router.push(`/session/${session.id}`)
    },
  })

  const confirmDiscard = (id: string) => {
    Alert.alert(
      t('subjectDetail.discard'),
      t('subjectDetail.discardConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('subjectDetail.discard'),
          style: 'destructive',
          onPress: () => discardSession.mutate(id),
        },
      ],
    )
  }

  const saveMaterial = useMutation({
    mutationFn: () => {
      if (editing) {
        return api.patch(`/materials/${editing.id}`, form).then((r) => r.data)
      }
      return api.post(`/subjects/${subjectId}/materials`, form).then((r) => r.data)
    },
    onSuccess: () => {
      invalidateAll()
      closeModal()
    },
    onError: (err) => {
      const e = err as { response?: { data?: { message?: string } } }
      setFormError(e.response?.data?.message ?? 'Erreur')
    },
  })

  const deleteMaterial = useMutation({
    mutationFn: (id: string) => api.delete(`/materials/${id}`),
    onSuccess: invalidateAll,
  })

  const startSession = useMutation({
    mutationFn: () =>
      api
        .post('/sessions', { subjectId, sessionType: 'on_demand', questionCount: 5 })
        .then((r) => r.data),
    onSuccess: (session: { id: string }) => {
      router.replace(`/session/${session.id}`)
    },
    onError: (err) => {
      const e = err as { response?: { data?: { message?: string } } }
      setError(e.response?.data?.message ?? 'Échec du démarrage de la session')
    },
  })

  const days = subject?.examDate
    ? Math.ceil((new Date(subject.examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null

  const openAdd = () => {
    setEditing(null)
    setForm({ title: '', content: '' })
    setFormError('')
    setMode('text')
    setPdfName(null)
    setExtractError('')
    setModalOpen(true)
  }

  const openEdit = (m: Material) => {
    setEditing(m)
    setForm({ title: m.title, content: m.content })
    setFormError('')
    setMode('text')
    setPdfName(null)
    setExtractError('')
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditing(null)
    setForm({ title: '', content: '' })
    setFormError('')
    setMode('text')
    setPdfName(null)
    setExtractError('')
  }

  const switchMode = (next: InputMode) => {
    if (next === mode) return
    setMode(next)
    setExtractError('')
    setFormError('')
  }

  const pickPdf = async () => {
    setExtractError('')
    let result: DocumentPicker.DocumentPickerResult
    try {
      result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      })
    } catch (e: any) {
      setExtractError(e?.message || t('subjectDetail.addMaterialModal.failedPdf'))
      return
    }
    if (result.canceled) return
    const asset = result.assets?.[0]
    if (!asset) return
    setPdfName(asset.name)
    setExtracting(true)
    if (!form.title) {
      setForm((f) => ({ ...f, title: asset.name.replace(/\.pdf$/i, '') }))
    }
    try {
      const fd = new FormData()
      fd.append('pdf', {
        uri: asset.uri,
        name: asset.name || 'document.pdf',
        type: asset.mimeType || 'application/pdf',
      } as unknown as Blob)
      const { data } = await api.post('/materials/extract-pdf', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60_000,
      })
      const text = (data?.text ?? '').trim()
      if (!text) {
        setExtractError(t('subjectDetail.addMaterialModal.noTextFound'))
        setPdfName(null)
        return
      }
      setForm((f) => ({
        ...f,
        content: text,
        pdfPath: data?.pdfPath ?? null,
        pdfName: data?.pdfName ?? null,
        pdfBytes: data?.pdfBytes ?? null,
      }))
    } catch (err) {
      const e = err as { response?: { data?: { message?: string } } }
      setExtractError(
        e.response?.data?.message ?? t('subjectDetail.addMaterialModal.failedPdf'),
      )
      setPdfName(null)
    } finally {
      setExtracting(false)
    }
  }

  const confirmDelete = (m: Material) => {
    Alert.alert(t('subjectDetail.deleteConfirm'), m.title, [
      { text: t('subjectDetail.addMaterialModal.cancel'), style: 'cancel' },
      {
        text: t('subjectDetail.delete'),
        style: 'destructive',
        onPress: () => deleteMaterial.mutate(m.id),
      },
    ])
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />

      <View className="px-4 py-3 flex-row items-center justify-between border-b border-gray-100 bg-white">
        <TouchableOpacity onPress={() => router.back()} className="flex-row items-center">
          <ChevronLeft size={22} color="#0f172a" />
          <Text className="text-gray-700 ml-1 text-sm">{t('subjectDetail.backToCourses')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={openAdd}
          className="bg-blue-600 rounded-lg px-3 py-1.5 flex-row items-center"
        >
          <Plus size={14} color="#fff" />
          <Text className="text-white font-semibold text-xs ml-1">
            {t('subjectDetail.addShort')}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {isLoading ? (
          <ActivityIndicator size="large" color="#2563eb" style={{ marginTop: 80 }} />
        ) : (
          <>
            <Text className="text-2xl font-bold text-gray-900">{subject?.name}</Text>
            {subject?.description ? (
              <Text className="text-gray-500 text-sm mt-1">{subject.description}</Text>
            ) : null}

            {subject?.examDate && (
              <View className="flex-row items-center mt-3 bg-blue-50 self-start px-3 py-1.5 rounded-full">
                <Calendar size={14} color="#2563eb" />
                <Text className="text-blue-700 font-semibold text-xs ml-1.5">
                  {t('subjectDetail.exam')} · {new Date(subject.examDate).toLocaleDateString('fr-FR')}
                  {days != null ? ` · ${days}j` : ''}
                </Text>
              </View>
            )}

            <View className="flex-row items-center justify-between mt-6 mb-2">
              <Text className="text-xs uppercase tracking-wide text-gray-400 font-semibold">
                {t('subjectDetail.studyMaterials')} · {materials.length}
              </Text>
            </View>

            {materials.length === 0 ? (
              <View className="bg-white border border-gray-100 border-dashed rounded-2xl p-6 items-center">
                <FileText size={28} color="#cbd5e1" />
                <Text className="text-gray-400 text-sm mt-2 text-center">
                  {t('subjectDetail.emptyMaterialsHint')}
                </Text>
                <TouchableOpacity onPress={openAdd} className="mt-3">
                  <Text className="text-blue-600 font-semibold text-sm">
                    {t('subjectDetail.addMaterial')}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              materials.map((m) => {
                const wordCount = m.content
                  ? m.content.trim().split(/\s+/).filter(Boolean).length
                  : 0
                return (
                  <View
                    key={m.id}
                    className="bg-white border border-gray-100 rounded-2xl p-4 mb-3"
                  >
                    <View className="flex-row items-start">
                      <View className="w-10 h-10 bg-blue-50 rounded-xl items-center justify-center mr-3">
                        <FileText size={18} color="#2563eb" />
                      </View>
                      <View className="flex-1 mr-2">
                        <Text className="text-gray-900 font-semibold text-base" numberOfLines={2}>
                          {m.title}
                        </Text>
                        <Text className="text-gray-400 text-xs mt-0.5">
                          {new Date(m.createdAt).toLocaleDateString('fr-FR')}
                          {wordCount > 0 ? ` · ${wordCount} ${t('subjectDetail.words')}` : ''}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => openEdit(m)}
                        className="p-2"
                        accessibilityLabel={t('subjectDetail.edit')}
                      >
                        <Pencil size={16} color="#64748b" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => confirmDelete(m)}
                        className="p-2"
                        accessibilityLabel={t('subjectDetail.delete')}
                      >
                        <Trash2 size={16} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                      onPress={() => router.push(`/recite/${m.id}` as never)}
                      className="flex-row items-center justify-center py-2 mt-3 border border-purple-200 rounded-lg"
                    >
                      <Mic size={14} color="#7c3aed" />
                      <Text className="text-xs font-medium text-purple-700 ml-1.5">
                        {t('subjectDetail.reciteTest')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )
              })
            )}

            {error ? <Text className="text-red-500 text-sm mt-4">{error}</Text> : null}

            {(history?.sessions ?? []).length > 0 && (
              <View className="mt-6">
                <Text className="text-sm font-bold text-gray-900 mb-2">
                  {t('subjectDetail.sessionHistory')}
                </Text>
                <View className="bg-white border border-gray-100 rounded-2xl">
                  {(history?.sessions ?? []).map((s, i) => {
                    const incomplete = s.score == null
                    const typeLabel = t(
                      `subjectDetail.sessionType.${s.sessionType}` as never,
                      { defaultValue: s.sessionType },
                    )
                    return (
                      <View
                        key={s.id}
                        className={`px-4 py-3 ${i > 0 ? 'border-t border-gray-100' : ''}`}
                      >
                        <View className="flex-row items-center justify-between">
                          <View className="flex-1 pr-3">
                            <Text className="text-gray-900 text-sm">
                              {format(parseISO(s.startedAt), 'MMM d, yyyy', { locale: dateLocale })}
                            </Text>
                            <Text className="text-gray-500 text-xs mt-0.5">
                              {s.questionCount} {t('subjectDetail.questionsLabel')} · {typeLabel}
                            </Text>
                          </View>
                          {incomplete ? (
                            <Text className="text-red-600 text-xs font-semibold">
                              {t('subjectDetail.inProgress')}
                            </Text>
                          ) : (
                            <Text
                              className={`text-sm font-bold ${
                                (s.score ?? 0) >= 70
                                  ? 'text-green-600'
                                  : (s.score ?? 0) >= 40
                                  ? 'text-yellow-600'
                                  : 'text-red-600'
                              }`}
                            >
                              {s.score}%
                            </Text>
                          )}
                        </View>
                        <View className="flex-row mt-2 -mx-1">
                          {incomplete && (
                            <TouchableOpacity
                              onPress={() => router.push(`/session/${s.id}`)}
                              className="flex-1 mx-1 py-2 rounded-lg bg-blue-50 items-center"
                            >
                              <Text className="text-blue-700 text-xs font-semibold">
                                {t('subjectDetail.resume')}
                              </Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            onPress={() => retakeSession.mutate(s.id)}
                            disabled={retakeSession.isPending}
                            className="flex-1 mx-1 py-2 rounded-lg bg-gray-100 items-center"
                          >
                            <Text className="text-gray-700 text-xs font-semibold">
                              {t('subjectDetail.retake')}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => confirmDiscard(s.id)}
                            className="flex-1 mx-1 py-2 rounded-lg bg-red-50 items-center"
                          >
                            <Text className="text-red-600 text-xs font-semibold">
                              {t('subjectDetail.discard')}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )
                  })}
                </View>
              </View>
            )}

            <TouchableOpacity
              onPress={() => startSession.mutate()}
              disabled={startSession.isPending}
              className="bg-blue-600 rounded-2xl py-4 mt-6 flex-row items-center justify-center"
              style={{ opacity: startSession.isPending ? 0.7 : 1 }}
            >
              {startSession.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Play size={18} color="#fff" />
                  <Text className="text-white font-bold text-base ml-2">
                    {t('subjectDetail.startSession')}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}
        >
          <View className="bg-white rounded-t-3xl p-5 pb-8">
            <Text className="text-lg font-bold text-gray-900 mb-1">
              {editing
                ? t('subjectDetail.addMaterialModal.editTitle')
                : t('subjectDetail.addMaterialModal.title')}
            </Text>
            {!editing && (
              <Text className="text-xs text-gray-500 mb-4">
                {t('subjectDetail.addMaterialModal.notesHint')}
              </Text>
            )}

            {!editing && (
              <View className="flex-row bg-gray-100 p-1 rounded-xl mb-4">
                <TouchableOpacity
                  onPress={() => switchMode('text')}
                  className={`flex-1 flex-row items-center justify-center py-2 rounded-lg ${
                    mode === 'text' ? 'bg-white' : ''
                  }`}
                >
                  <AlignLeft size={14} color={mode === 'text' ? '#1d4ed8' : '#64748b'} />
                  <Text
                    className={`ml-1.5 text-sm font-medium ${
                      mode === 'text' ? 'text-blue-700' : 'text-gray-500'
                    }`}
                  >
                    {t('subjectDetail.addMaterialModal.pasteNotes')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => switchMode('pdf')}
                  className={`flex-1 flex-row items-center justify-center py-2 rounded-lg ${
                    mode === 'pdf' ? 'bg-white' : ''
                  }`}
                >
                  <FileUp size={14} color={mode === 'pdf' ? '#1d4ed8' : '#64748b'} />
                  <Text
                    className={`ml-1.5 text-sm font-medium ${
                      mode === 'pdf' ? 'text-blue-700' : 'text-gray-500'
                    }`}
                  >
                    {t('subjectDetail.addMaterialModal.uploadPdf')}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <Text className="text-xs font-semibold text-gray-700 uppercase mb-1.5 tracking-wide mt-1">
              {t('subjectDetail.addMaterialModal.titleLabel')}
            </Text>
            <TextInput
              value={form.title}
              onChangeText={(v) => setForm((f) => ({ ...f, title: v }))}
              placeholder={t('subjectDetail.addMaterialModal.titlePlaceholder')}
              placeholderTextColor="#94a3b8"
              className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-4"
            />

            {!editing && mode === 'pdf' && (
              <View className="mb-4">
                <TouchableOpacity
                  onPress={pickPdf}
                  disabled={extracting}
                  className={`border-2 border-dashed rounded-xl px-4 py-6 items-center ${
                    pdfName && form.content
                      ? 'border-green-400 bg-green-50'
                      : extractError
                      ? 'border-red-300 bg-red-50'
                      : 'border-gray-300 bg-gray-50'
                  }`}
                >
                  {extracting ? (
                    <>
                      <ActivityIndicator color="#2563eb" />
                      <Text className="text-sm text-blue-600 font-medium mt-2">
                        {t('subjectDetail.addMaterialModal.extracting')}
                      </Text>
                    </>
                  ) : pdfName && form.content ? (
                    <>
                      <FileText size={28} color="#22c55e" />
                      <Text className="text-sm font-semibold text-green-700 mt-2 text-center">
                        {pdfName}
                      </Text>
                      <Text className="text-xs text-green-600 mt-0.5">
                        {form.content.trim().split(/\s+/).filter(Boolean).length}{' '}
                        {t('subjectDetail.addMaterialModal.wordsExtracted')}
                      </Text>
                      <Text className="text-xs text-gray-500 mt-1">
                        {t('subjectDetail.addMaterialModal.clickDifferent')}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Upload size={28} color="#94a3b8" />
                      <Text className="text-sm font-semibold text-gray-700 mt-2">
                        {t('subjectDetail.addMaterialModal.clickUpload')}
                      </Text>
                      <Text className="text-xs text-gray-500 mt-0.5 text-center">
                        {t('subjectDetail.addMaterialModal.extractHint')}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
                {extractError ? (
                  <Text className="text-red-500 text-xs mt-2">{extractError}</Text>
                ) : null}
              </View>
            )}

            <Text className="text-xs font-semibold text-gray-700 uppercase mb-1.5 tracking-wide">
              {t('subjectDetail.addMaterialModal.notesLabel')}
            </Text>
            <TextInput
              value={form.content}
              onChangeText={(v) => setForm((f) => ({ ...f, content: v }))}
              placeholder={t('subjectDetail.addMaterialModal.notesPlaceholder')}
              placeholderTextColor="#94a3b8"
              multiline
              textAlignVertical="top"
              className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-4"
              style={{ minHeight: 140, maxHeight: 200 }}
            />

            {formError ? (
              <Text className="text-red-500 text-sm mb-2">{formError}</Text>
            ) : null}

            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={closeModal}
                className="flex-1 border border-gray-200 rounded-xl py-3 items-center"
              >
                <Text className="text-gray-700 font-semibold">
                  {t('subjectDetail.addMaterialModal.cancel')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={
                  !form.title.trim() ||
                  !form.content.trim() ||
                  saveMaterial.isPending ||
                  extracting
                }
                onPress={() => saveMaterial.mutate()}
                className="flex-1 bg-blue-600 rounded-xl py-3 items-center"
                style={{
                  opacity:
                    !form.title.trim() ||
                    !form.content.trim() ||
                    saveMaterial.isPending ||
                    extracting
                      ? 0.6
                      : 1,
                }}
              >
                {saveMaterial.isPending ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text className="text-white font-semibold">
                    {t('subjectDetail.addMaterialModal.save')}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  )
}
