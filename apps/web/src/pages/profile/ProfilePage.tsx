import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../store/auth'
import { useLanguageStore } from '../../store/language'
import api from '../../api/client'
import {
  ChevronLeft, ChevronRight, BookOpen, Clock,
  GraduationCap, CalendarDays, Globe,
} from 'lucide-react'
import {
  format, addMonths, subMonths, startOfMonth, endOfMonth,
  startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth,
  isSameDay, isToday, differenceInCalendarDays,
} from 'date-fns'
import type { SubjectCard } from '@medtrack/shared'

type ExamEntry = SubjectCard & { examDate: string }

function examDotColor(daysUntilExam: number) {
  if (daysUntilExam <= 7) return 'bg-red-500'
  if (daysUntilExam <= 21) return 'bg-orange-400'
  return 'bg-green-500'
}

function MiniCalendar({ exams }: { exams: ExamEntry[] }) {
  const [month, setMonth] = useState(new Date())

  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 })
  const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 })
  const days = eachDayOfInterval({ start, end })

  const examsByDate = new Map<string, ExamEntry[]>()
  exams.forEach((e) => {
    const key = format(new Date(e.examDate), 'yyyy-MM-dd')
    if (!examsByDate.has(key)) examsByDate.set(key, [])
    examsByDate.get(key)!.push(e)
  })

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-semibold text-gray-800">
          {format(month, 'MMM yyyy')}
        </span>
        <div className="flex gap-1">
          <button
            onClick={() => setMonth((m) => subMonths(m, 1))}
            className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-gray-100 text-gray-500"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setMonth((m) => addMonths(m, 1))}
            className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-gray-100 text-gray-500"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 mb-1">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
          <div key={i} className="text-center text-[10px] font-medium text-gray-400 py-0.5">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5">
        {days.map((day) => {
          const key = format(day, 'yyyy-MM-dd')
          const dayExams = examsByDate.get(key) || []
          const inMonth = isSameMonth(day, month)
          const today = isToday(day)
          const dotColor = dayExams.length > 0
            ? examDotColor(differenceInCalendarDays(new Date(dayExams[0].examDate), new Date()))
            : null

          return (
            <div key={key} className="flex flex-col items-center py-0.5">
              <span className={`w-6 h-6 flex items-center justify-center rounded-full text-[11px] font-medium
                ${today ? 'bg-blue-600 text-white' : ''}
                ${!inMonth ? 'text-gray-300' : !today ? 'text-gray-700' : ''}
              `}>
                {format(day, 'd')}
              </span>
              {dotColor && inMonth ? (
                <span className={`w-1.5 h-1.5 rounded-full ${dotColor} mt-0.5`} />
              ) : (
                <span className="w-1.5 h-1.5 mt-0.5" />
              )}
            </div>
          )
        })}
      </div>

      <div className="flex items-center gap-3 mt-3 pt-3 border-t border-gray-100">
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-red-500" />
          <span className="text-[10px] text-gray-500">≤ 7j</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-orange-400" />
          <span className="text-[10px] text-gray-500">≤ 21j</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-green-500" />
          <span className="text-[10px] text-gray-500">+21j</span>
        </div>
      </div>
    </div>
  )
}

export default function ProfilePage() {
  const { user } = useAuthStore()
  const { t } = useTranslation()
  const { lang, setLang } = useLanguageStore()

  const { data: dashboard } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/analytics/dashboard').then((r) => r.data),
  })

  const allExams: ExamEntry[] = (dashboard?.subjectCards || [])
    .filter((s: any) => s.examDate)
    .map((s: any) => ({
      subjectId: s.subjectId,
      subjectName: s.subjectName,
      courseName: s.courseName,
      examDate: s.examDate,
      score: s.score,
      daysUntilExam: s.daysUntilExam,
    }))

  const upcomingExams = [...allExams]
    .filter((e) => (e.daysUntilExam ?? -1) >= 0)
    .sort((a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime())

  const initials = user?.name
    ? user.name.split(' ').map((p: string) => p[0]).join('').toUpperCase().slice(0, 2)
    : '?'

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">{t('profile.title')}</h1>
        <p className="text-gray-400 text-sm mt-1">Gérez votre profil et vos préférences</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── LEFT: profile card + mini calendar ── */}
        <div className="space-y-4">
          <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
            <div className="h-16 bg-gradient-to-r from-blue-600 to-indigo-600" />
            <div className="px-5 pb-5 -mt-8">
            <div className="flex flex-col items-center text-center mb-4">
              <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-700 rounded-2xl flex items-center justify-center mb-3 shadow-lg shadow-blue-100">
                <span className="text-white text-lg font-bold">{initials}</span>
              </div>
              <h2 className="font-bold text-gray-900">{user?.name}</h2>
              <p className="text-sm text-gray-500">{user?.email}</p>
              {user?.school && (
                <div className="flex items-center gap-1.5 mt-1.5 text-sm text-gray-600">
                  <GraduationCap className="w-3.5 h-3.5 text-blue-500" />
                  <span className="text-xs">{user.school}</span>
                </div>
              )}
            </div>
            <div className="space-y-2 pt-3 border-t border-gray-100">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 flex items-center gap-2 text-xs">
                  <CalendarDays className="w-3.5 h-3.5" /> {t('profile.upcomingExams')}
                </span>
                <span className="font-semibold text-gray-900 text-sm">{upcomingExams.length}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 flex items-center gap-2 text-xs">
                  <BookOpen className="w-3.5 h-3.5" /> {t('profile.totalSubjects')}
                </span>
                <span className="font-semibold text-gray-900 text-sm">
                  {dashboard?.subjectCards?.length ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 flex items-center gap-2 text-xs">
                  <Clock className="w-3.5 h-3.5" /> {t('profile.studyStreak')}
                </span>
                <span className="font-semibold text-gray-900 text-sm">
                  {dashboard?.streakDays ?? 0}j 🔥
                </span>
              </div>
            </div>
            </div>
          </div>

          <MiniCalendar exams={allExams} />
        </div>

        {/* ── RIGHT: upcoming exams + settings ── */}
        <div className="lg:col-span-2 space-y-4">

          {/* Upcoming exams */}
          <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-blue-500" />
              {t('profile.upcomingExams')}
            </h3>

            {upcomingExams.length === 0 ? (
              <div className="text-center py-10">
                <CalendarDays className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                <p className="text-sm text-gray-400">{t('profile.noExams')}</p>
                <p className="text-xs text-gray-400 mt-1">{t('profile.addExamHint')}</p>
                <Link
                  to="/courses"
                  className="mt-4 inline-flex items-center gap-2 text-sm text-blue-600 font-medium hover:underline"
                >
                  <BookOpen className="w-4 h-4" /> {t('profile.goToCourses')}
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {upcomingExams.map((e) => {
                  const days = e.daysUntilExam ?? 0
                  const dotColor = examDotColor(days)
                  const urgencyLabel =
                    days === 0 ? t('profile.today')
                    : days === 1 ? t('profile.tomorrow')
                    : t('profile.daysLeft', { count: days })
                  const urgencyTextColor =
                    days <= 7 ? 'text-red-600' : days <= 21 ? 'text-orange-600' : 'text-green-600'
                  const urgencyBg =
                    days <= 7 ? 'bg-red-50' : days <= 21 ? 'bg-orange-50' : 'bg-green-50'

                  return (
                    <Link
                      key={e.subjectId}
                      to={`/subjects/${e.subjectId}`}
                      className="flex items-center justify-between p-3.5 rounded-xl border border-gray-100 hover:border-gray-200 hover:bg-gray-50 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${dotColor}`} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate group-hover:text-blue-700">
                            {e.subjectName}
                          </p>
                          <p className="text-xs text-gray-400">
                            {e.courseName} · {format(new Date(e.examDate), 'EEE MMM d, yyyy')}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0 ml-3">
                        <span className={`text-xs font-medium ${
                          e.score >= 70 ? 'text-green-600' : e.score >= 40 ? 'text-yellow-600' : 'text-red-600'
                        }`}>
                          {e.score}%
                        </span>
                        <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${urgencyBg} ${urgencyTextColor}`}>
                          {urgencyLabel}
                        </span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>

          {/* Language settings */}
          <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-900 mb-1 flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-500" />
              {t('profile.languageSettings')}
            </h3>
            <p className="text-xs text-gray-400 mb-4">{t('profile.languageDesc')}</p>

            <div className="flex gap-3">
              <button
                onClick={() => setLang('fr')}
                className={`flex-1 flex items-center justify-center gap-2.5 py-3 rounded-xl border-2 text-sm font-semibold transition-all ${
                  lang === 'fr'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                }`}
              >
                <span className="text-lg">🇫🇷</span>
                {t('common.french')}
                {lang === 'fr' && <span className="text-[10px] bg-blue-200 text-blue-700 rounded-full px-1.5 py-0.5 font-bold">✓</span>}
              </button>
              <button
                onClick={() => setLang('en')}
                className={`flex-1 flex items-center justify-center gap-2.5 py-3 rounded-xl border-2 text-sm font-semibold transition-all ${
                  lang === 'en'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                }`}
              >
                <span className="text-lg">🇬🇧</span>
                {t('common.english')}
                {lang === 'en' && <span className="text-[10px] bg-blue-200 text-blue-700 rounded-full px-1.5 py-0.5 font-bold">✓</span>}
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
