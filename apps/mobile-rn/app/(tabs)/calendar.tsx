import { useMemo, useState } from 'react'
import {
  View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Modal,
  TextInput, KeyboardAvoidingView, Platform, Alert,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  ChevronLeft, ChevronRight, CalendarDays, Plus, Pencil, Trash2, X,
} from 'lucide-react-native'
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval,
  isSameMonth, isSameDay, isToday, addMonths, subMonths, addDays, subDays,
  format, parseISO,
} from 'date-fns'
import type { Locale } from 'date-fns'
import { fr, enUS } from 'date-fns/locale'
import type { SubjectCard } from '@medtrack/shared'
import api from '../../src/api/client'
import { urgencyDotColor } from '../../src/lib/colors'
import { useLanguageStore } from '../../src/store/language'

interface CalEvent {
  id: string
  title: string
  description?: string
  date: string
  type: string
  color: string
}

type ExamEntry = SubjectCard & { examDate: string }

const WEEK_DAYS_FR = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const WEEK_DAYS_EN = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

const EVENT_TYPES: { value: string; labelKey: string; color: string }[] = [
  { value: 'exam', labelKey: 'calendar.typeExam', color: '#ef4444' },
  { value: 'study', labelKey: 'calendar.typeStudy', color: '#6366f1' },
  { value: 'review', labelKey: 'calendar.typeReview', color: '#f59e0b' },
  { value: 'event', labelKey: 'calendar.typeOther', color: '#10b981' },
]

export default function CalendarScreen() {
  const { t } = useTranslation()
  const lang = useLanguageStore((s) => s.lang)
  const locale = lang === 'en' ? enUS : fr
  const weekDays = lang === 'en' ? WEEK_DAYS_EN : WEEK_DAYS_FR
  const [month, setMonth] = useState(new Date())
  const [selected, setSelected] = useState<Date | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CalEvent | null>(null)
  const [editingExam, setEditingExam] = useState<ExamEntry | null>(null)
  const queryClient = useQueryClient()

  const { data: events } = useQuery<CalEvent[]>({
    queryKey: ['calendar-events'],
    queryFn: () => api.get('/calendar/events').then((r) => r.data),
  })
  const { data: dashboard, isLoading } = useQuery<{ subjectCards: SubjectCard[] }>({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/analytics/dashboard').then((r) => r.data),
  })

  type EventDto = {
    title: string; description: string; date: string; type: string; color: string
  }

  const createMutation = useMutation({
    mutationFn: (dto: EventDto) => api.post('/calendar/events', dto).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendar-events'] }),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: EventDto }) =>
      api.patch(`/calendar/events/${id}`, dto).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendar-events'] }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/calendar/events/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendar-events'] }),
  })

  const updateExamMutation = useMutation({
    mutationFn: ({ subjectId, examDate }: { subjectId: string; examDate: string | null }) =>
      api.patch(`/subjects/${subjectId}`, { examDate }).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
  })

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 })
    return eachDayOfInterval({ start, end })
  }, [month])

  const exams: ExamEntry[] = useMemo(() => {
    return (dashboard?.subjectCards ?? []).filter(
      (c): c is ExamEntry => Boolean(c.examDate),
    )
  }, [dashboard])

  const eventsByDay = (day: Date) =>
    (events ?? []).filter((e) => isSameDay(parseISO(e.date), day))
  const examsByDay = (day: Date) =>
    exams.filter((e) => isSameDay(parseISO(e.examDate), day))

  const confirmDelete = (ev: CalEvent) => {
    Alert.alert(ev.title, t('calendar.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => deleteMutation.mutate(ev.id),
      },
    ])
  }

  const confirmDeleteExam = (exam: ExamEntry) => {
    Alert.alert(exam.subjectName, t('calendar.clearExamConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('calendar.clearExam'),
        style: 'destructive',
        onPress: () => updateExamMutation.mutate({ subjectId: exam.subjectId, examDate: null }),
      },
    ])
  }

  const closeModal = () => { setModalOpen(false); setEditingEvent(null); setEditingExam(null) }
  const openCreate = () => { setEditingEvent(null); setEditingExam(null); setModalOpen(true) }
  const openEdit = (ev: CalEvent) => { setEditingExam(null); setEditingEvent(ev); setModalOpen(true) }
  const openEditExam = (ex: ExamEntry) => { setEditingEvent(null); setEditingExam(ex); setModalOpen(true) }

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <View className="px-4 pt-4 pb-2 flex-row items-center justify-between">
        <Text className="text-2xl font-bold text-gray-900">{t('nav.calendar')}</Text>
        <TouchableOpacity
          onPress={openCreate}
          className="flex-row items-center bg-blue-600 rounded-xl px-3 py-2"
          activeOpacity={0.85}
        >
          <Plus size={16} color="#fff" />
          <Text className="text-white text-sm font-semibold ml-1">{t('calendar.newEvent')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {/* Month switcher */}
        <View className="bg-white border border-gray-100 rounded-2xl p-4">
          <View className="flex-row items-center justify-between mb-4">
            <TouchableOpacity onPress={() => setMonth(subMonths(month, 1))} className="p-1.5">
              <ChevronLeft size={20} color="#0f172a" />
            </TouchableOpacity>
            <Text className="text-base font-bold text-gray-900 capitalize">
              {format(month, 'LLLL yyyy', { locale })}
            </Text>
            <TouchableOpacity onPress={() => setMonth(addMonths(month, 1))} className="p-1.5">
              <ChevronRight size={20} color="#0f172a" />
            </TouchableOpacity>
          </View>

          <View className="flex-row mb-1">
            {weekDays.map((w, i) => (
              <View key={i} style={{ flex: 1, alignItems: 'center' }}>
                <Text className="text-xs text-gray-400 font-semibold">{w}</Text>
              </View>
            ))}
          </View>

          {Array.from({ length: Math.ceil(days.length / 7) }).map((_, weekIdx) => (
            <View key={weekIdx} className="flex-row">
              {days.slice(weekIdx * 7, weekIdx * 7 + 7).map((d: Date) => {
                const inMonth = isSameMonth(d, month)
                const today = isToday(d)
                const isSelected = selected && isSameDay(d, selected)
                const dayExams = examsByDay(d)
                const dayEvents = eventsByDay(d)
                const dots = [
                  ...dayExams.map((e) => urgencyDotColor(e.daysUntilExam)),
                  ...dayEvents.map((e) => e.color),
                ].slice(0, 3)
                return (
                  <TouchableOpacity
                    key={d.toISOString()}
                    onPress={() => setSelected(d)}
                    activeOpacity={0.7}
                    style={{
                      flex: 1,
                      aspectRatio: 1,
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: 1,
                      borderRadius: 10,
                      backgroundColor: isSelected ? '#dbeafe' : 'transparent',
                      opacity: inMonth ? 1 : 0.3,
                      borderWidth: today && !isSelected ? 1 : 0,
                      borderColor: '#93c5fd',
                    }}
                  >
                    <View
                      style={{
                        width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
                        backgroundColor: today ? '#2563eb' : 'transparent',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12, fontWeight: '600',
                          color: today ? '#fff' : '#0f172a',
                        }}
                      >
                        {format(d, 'd')}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', marginTop: 2, height: 4 }}>
                      {dots.map((c, i) => (
                        <View
                          key={i}
                          style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: c, marginHorizontal: 1 }}
                        />
                      ))}
                    </View>
                  </TouchableOpacity>
                )
              })}
            </View>
          ))}
        </View>

        {/* Selected day events */}
        {selected ? (
          <View className="mt-4">
            <Text className="text-gray-900 font-bold text-base mb-2 capitalize">
              {format(selected, 'EEEE d LLLL', { locale })}
            </Text>

            {examsByDay(selected).length === 0 && eventsByDay(selected).length === 0 ? (
              <View className="bg-white border border-gray-100 rounded-2xl p-6 items-center">
                <CalendarDays size={28} color="#cbd5e1" />
                <Text className="text-gray-400 text-sm mt-2">{t('mobile.calendar.noEventsThisDay')}</Text>
              </View>
            ) : (
              <View>
                {examsByDay(selected).map((e) => (
                  <View
                    key={e.subjectId}
                    className="bg-white border border-gray-100 rounded-2xl p-4 mb-2 flex-row items-center"
                  >
                    <View
                      style={{
                        width: 8, height: 8, borderRadius: 4, marginRight: 10,
                        backgroundColor: urgencyDotColor(e.daysUntilExam),
                      }}
                    />
                    <View className="flex-1">
                      <Text className="text-gray-900 font-semibold" numberOfLines={1}>
                        {t('mobile.calendar.exam')} · {e.subjectName}
                      </Text>
                      <Text className="text-gray-400 text-xs mt-0.5">{e.courseName}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => openEditExam(e)}
                      hitSlop={8}
                      className="p-2"
                    >
                      <Pencil size={16} color="#94a3b8" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => confirmDeleteExam(e)}
                      hitSlop={8}
                      className="p-2 -mr-1"
                    >
                      <Trash2 size={16} color="#94a3b8" />
                    </TouchableOpacity>
                  </View>
                ))}
                {eventsByDay(selected).map((ev) => (
                  <View
                    key={ev.id}
                    className="bg-white border border-gray-100 rounded-2xl p-4 mb-2 flex-row items-center"
                  >
                    <View
                      style={{ width: 8, height: 8, borderRadius: 4, marginRight: 10, backgroundColor: ev.color }}
                    />
                    <View className="flex-1">
                      <Text className="text-gray-900 font-semibold" numberOfLines={1}>{ev.title}</Text>
                      <Text className="text-gray-400 text-xs mt-0.5 capitalize">{ev.type}</Text>
                      {ev.description ? (
                        <Text className="text-gray-500 text-xs mt-1">{ev.description}</Text>
                      ) : null}
                    </View>
                    <TouchableOpacity
                      onPress={() => openEdit(ev)}
                      hitSlop={8}
                      className="p-2"
                    >
                      <Pencil size={16} color="#94a3b8" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => confirmDelete(ev)}
                      hitSlop={8}
                      className="p-2 -mr-1"
                    >
                      <Trash2 size={16} color="#94a3b8" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            <TouchableOpacity
              onPress={openCreate}
              activeOpacity={0.8}
              className="mt-2 flex-row items-center justify-center border-2 border-dashed border-gray-200 rounded-2xl py-3"
            >
              <Plus size={16} color="#94a3b8" />
              <Text className="text-gray-400 text-sm font-medium ml-1">
                {t('calendar.addEventOn', { date: format(selected, 'MMM d', { locale }) })}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {isLoading && (
          <View className="py-6 items-center">
            <ActivityIndicator color="#2563eb" />
          </View>
        )}
      </ScrollView>

      <EventModal
        visible={modalOpen && !editingExam}
        defaultDate={selected ?? new Date()}
        editing={editingEvent}
        locale={locale}
        onClose={closeModal}
        onSave={(dto) => {
          const onError = (err: any) => {
            Alert.alert(
              t('common.error'),
              err?.response?.data?.message ?? String(err?.message ?? err),
            )
          }
          if (editingEvent) {
            updateMutation.mutate(
              { id: editingEvent.id, dto },
              { onSuccess: closeModal, onError },
            )
          } else {
            createMutation.mutate(dto, { onSuccess: closeModal, onError })
          }
        }}
        saving={createMutation.isPending || updateMutation.isPending}
      />

      <ExamDateModal
        visible={modalOpen && !!editingExam}
        exam={editingExam}
        locale={locale}
        onClose={closeModal}
        onSave={(examDate) => {
          if (!editingExam) return
          updateExamMutation.mutate(
            { subjectId: editingExam.subjectId, examDate },
            {
              onSuccess: closeModal,
              onError: (err: any) => Alert.alert(
                t('common.error'),
                err?.response?.data?.message ?? String(err?.message ?? err),
              ),
            },
          )
        }}
        saving={updateExamMutation.isPending}
      />
    </SafeAreaView>
  )
}

function EventModal({
  visible, defaultDate, editing, locale, onClose, onSave, saving,
}: {
  visible: boolean
  defaultDate: Date
  editing?: CalEvent | null
  locale: Locale
  onClose: () => void
  onSave: (dto: {
    title: string; description: string; date: string; type: string; color: string
  }) => void
  saving: boolean
}) {
  const { t } = useTranslation()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState<Date>(defaultDate)
  const [type, setType] = useState('event')
  const [color, setColor] = useState('#10b981')

  // Reset form each time the modal opens; seed from `editing` when set.
  const [lastVisible, setLastVisible] = useState(false)
  if (visible !== lastVisible) {
    setLastVisible(visible)
    if (visible) {
      if (editing) {
        setTitle(editing.title)
        setDescription(editing.description ?? '')
        setDate(parseISO(editing.date))
        setType(editing.type)
        setColor(editing.color)
      } else {
        setTitle('')
        setDescription('')
        setDate(defaultDate)
        setType('event')
        setColor('#10b981')
      }
    }
  }

  const handleTypeChange = (tv: string) => {
    setType(tv)
    const found = EVENT_TYPES.find((e) => e.value === tv)
    if (found) setColor(found.color)
  }

  const submit = () => {
    const trimmed = title.trim()
    if (!trimmed) return
    onSave({
      title: trimmed,
      description: description.trim(),
      date: format(date, 'yyyy-MM-dd'),
      type,
      color,
    })
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}
      >
        <View className="bg-white rounded-t-3xl p-5 pb-8">
          <View className="flex-row items-center justify-between mb-4">
            <Text className="text-lg font-bold text-gray-900">
              {editing ? t('calendar.editEventTitle') : t('calendar.newEventTitle')}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <X size={20} color="#64748b" />
            </TouchableOpacity>
          </View>

          <Text className="text-xs font-semibold text-gray-700 uppercase mb-1.5 tracking-wide">
            {t('calendar.eventTitle')}
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={t('calendar.eventTitlePlaceholder')}
            placeholderTextColor="#94a3b8"
            className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-4"
            autoFocus
          />

          <Text className="text-xs font-semibold text-gray-700 uppercase mb-1.5 tracking-wide">
            {t('calendar.eventType')}
          </Text>
          <View className="flex-row flex-wrap -mx-1 mb-4">
            {EVENT_TYPES.map((tp) => {
              const active = type === tp.value
              return (
                <View key={tp.value} style={{ width: '50%', paddingHorizontal: 4, marginBottom: 8 }}>
                  <TouchableOpacity
                    onPress={() => handleTypeChange(tp.value)}
                    className={`flex-row items-center px-3 py-2.5 rounded-xl border ${
                      active ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'
                    }`}
                    activeOpacity={0.8}
                  >
                    <View
                      style={{
                        width: 8, height: 8, borderRadius: 4, marginRight: 8, backgroundColor: tp.color,
                      }}
                    />
                    <Text className={`text-sm font-medium ${active ? 'text-blue-700' : 'text-gray-600'}`}>
                      {t(tp.labelKey)}
                    </Text>
                  </TouchableOpacity>
                </View>
              )
            })}
          </View>

          <Text className="text-xs font-semibold text-gray-700 uppercase mb-1.5 tracking-wide">
            {t('calendar.eventDate')}
          </Text>
          <View className="flex-row items-center justify-between border border-gray-200 bg-gray-50 rounded-xl px-2 py-2 mb-4">
            <TouchableOpacity onPress={() => setDate((d) => subDays(d, 1))} className="p-2">
              <ChevronLeft size={20} color="#0f172a" />
            </TouchableOpacity>
            <Text className="text-base font-semibold text-gray-900 capitalize">
              {format(date, 'EEE d LLLL yyyy', { locale })}
            </Text>
            <TouchableOpacity onPress={() => setDate((d) => addDays(d, 1))} className="p-2">
              <ChevronRight size={20} color="#0f172a" />
            </TouchableOpacity>
          </View>

          <Text className="text-xs font-semibold text-gray-700 uppercase mb-1.5 tracking-wide">
            {t('calendar.eventNotes')}
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder={t('calendar.eventNotesPlaceholder')}
            placeholderTextColor="#94a3b8"
            multiline
            numberOfLines={3}
            className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-5"
            style={{ textAlignVertical: 'top', minHeight: 70 }}
          />

          <View className="flex-row">
            <TouchableOpacity
              onPress={onClose}
              disabled={saving}
              className="flex-1 border border-gray-200 rounded-xl py-3 items-center mr-2"
              activeOpacity={0.8}
            >
              <Text className="text-gray-600 text-sm font-medium">{t('common.cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={submit}
              disabled={saving || !title.trim()}
              className={`flex-1 rounded-xl py-3 items-center ml-2 ${
                saving || !title.trim() ? 'bg-blue-300' : 'bg-blue-600'
              }`}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text className="text-white text-sm font-semibold">
                  {editing ? t('common.save') : t('calendar.saveEvent')}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

function ExamDateModal({
  visible, exam, locale, onClose, onSave, saving,
}: {
  visible: boolean
  exam: ExamEntry | null
  locale: Locale
  onClose: () => void
  onSave: (examDate: string) => void
  saving: boolean
}) {
  const { t } = useTranslation()
  const [date, setDate] = useState<Date>(new Date())

  const [lastVisible, setLastVisible] = useState(false)
  if (visible !== lastVisible) {
    setLastVisible(visible)
    if (visible && exam) setDate(parseISO(exam.examDate))
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}
      >
        <View className="bg-white rounded-t-3xl p-5 pb-8">
          <View className="flex-row items-center justify-between mb-4">
            <Text className="text-lg font-bold text-gray-900">
              {t('calendar.editExamDateTitle')}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <X size={20} color="#64748b" />
            </TouchableOpacity>
          </View>

          {exam ? (
            <View className="bg-red-50 border border-red-100 rounded-xl px-4 py-3 mb-4">
              <Text className="text-gray-900 font-semibold">{exam.subjectName}</Text>
              <Text className="text-gray-500 text-xs mt-0.5">{exam.courseName}</Text>
            </View>
          ) : null}

          <Text className="text-xs font-semibold text-gray-700 uppercase mb-1.5 tracking-wide">
            {t('calendar.eventDate')}
          </Text>
          <View className="flex-row items-center justify-between border border-gray-200 bg-gray-50 rounded-xl px-2 py-2 mb-5">
            <TouchableOpacity onPress={() => setDate((d) => subDays(d, 1))} className="p-2">
              <ChevronLeft size={20} color="#0f172a" />
            </TouchableOpacity>
            <Text className="text-base font-semibold text-gray-900 capitalize">
              {format(date, 'EEE d LLLL yyyy', { locale })}
            </Text>
            <TouchableOpacity onPress={() => setDate((d) => addDays(d, 1))} className="p-2">
              <ChevronRight size={20} color="#0f172a" />
            </TouchableOpacity>
          </View>

          <View className="flex-row">
            <TouchableOpacity
              onPress={onClose}
              disabled={saving}
              className="flex-1 border border-gray-200 rounded-xl py-3 items-center mr-2"
              activeOpacity={0.8}
            >
              <Text className="text-gray-600 text-sm font-medium">{t('common.cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => onSave(format(date, 'yyyy-MM-dd'))}
              disabled={saving}
              className={`flex-1 rounded-xl py-3 items-center ml-2 ${saving ? 'bg-blue-300' : 'bg-blue-600'}`}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text className="text-white text-sm font-semibold">{t('common.save')}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
