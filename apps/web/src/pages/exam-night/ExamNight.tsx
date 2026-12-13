import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import api from '../../api/client'
import { Moon, Play, ArrowLeft, AlertTriangle } from 'lucide-react'

export default function ExamNight() {
  const { subjectId } = useParams<{ subjectId: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()

  const { data: subject } = useQuery({
    queryKey: ['subject', subjectId],
    queryFn: () => api.get(`/subjects/${subjectId}`).then((r) => r.data),
  })

  const { data: history } = useQuery({
    queryKey: ['subject-history', subjectId],
    queryFn: () => api.get(`/analytics/subjects/${subjectId}/history`).then((r) => r.data),
  })

  const startFinalReview = useMutation({
    mutationFn: () =>
      api.post('/sessions', { subjectId, sessionType: 'exam_night', questionCount: 20 }),
    onSuccess: (res) => navigate(`/session/${res.data.id}`),
  })

  const currentScore =
    history?.scores && history.scores.length > 0
      ? history.scores[history.scores.length - 1].score
      : null

  return (
    <div className="p-8 max-w-2xl">
      <Link to={`/subjects/${subjectId}`} className="flex items-center gap-2 text-gray-500 hover:text-gray-700 text-sm mb-6">
        <ArrowLeft className="w-4 h-4" />
        {t('examNight.back')}
      </Link>

      <div className="text-center mb-8">
        <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Moon className="w-8 h-8 text-indigo-600" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">{t('examNight.briefingTitle')}</h1>
        <p className="text-gray-500 mt-2">{subject?.name}</p>
      </div>

      {/* Readiness score */}
      {currentScore !== null && (
        <div
          className={`rounded-2xl p-6 text-center mb-6 ${
            currentScore >= 70 ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
          }`}
        >
          <div
            className={`text-5xl font-bold mb-1 ${
              currentScore >= 70 ? 'text-green-700' : 'text-red-700'
            }`}
          >
            {currentScore}%
          </div>
          <div className="text-sm text-gray-600">{t('examNight.currentRetention')}</div>
          <div
            className={`mt-2 text-sm font-medium ${
              currentScore >= 70 ? 'text-green-700' : 'text-red-700'
            }`}
          >
            {currentScore >= 70 ? t('examNight.goodShape') : t('examNight.focusWeak')}
          </div>
        </div>
      )}

      {/* Warning if no materials */}
      {(!subject?.materials || subject.materials.length === 0) && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-yellow-800">{t('examNight.noMaterials')}</p>
            <p className="text-xs text-yellow-700 mt-0.5">
              {t('examNight.noMaterialsHint')}
            </p>
          </div>
        </div>
      )}

      {/* Final review session */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6">
        <h2 className="font-semibold text-gray-900 mb-2">{t('examNight.finalReview')}</h2>
        <p className="text-sm text-gray-500 mb-6">
          {t('examNight.finalReviewDesc')}
        </p>

        <button
          onClick={() => startFinalReview.mutate()}
          disabled={startFinalReview.isPending}
          className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-3.5 rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-60"
        >
          <Play className="w-4 h-4" />
          {startFinalReview.isPending ? t('examNight.generatingQuestions') : t('examNight.startFinalReview')}
        </button>
      </div>

      <p className="text-xs text-gray-400 text-center mt-6">
        {t('examNight.sleepHint')} 🎓
      </p>
    </div>
  )
}
