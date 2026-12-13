import { View, Text } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { WeakPoint } from '@medtrack/shared'
import { AlertTriangle } from 'lucide-react-native'

interface Props {
  weakPoints: WeakPoint[]
}

export function WeakPointList({ weakPoints }: Props) {
  const { t } = useTranslation()

  function urgencyBadge(urgency: number): { label: string; bg: string; fg: string } {
    if (urgency >= 70) return { label: t('mobile.weak.critical'), bg: '#fef2f2', fg: '#dc2626' }
    if (urgency >= 40) return { label: t('mobile.weak.high'), bg: '#fff7ed', fg: '#ea580c' }
    return { label: t('mobile.weak.moderate'), bg: '#fefce8', fg: '#ca8a04' }
  }

  if (weakPoints.length === 0) {
    return (
      <View className="bg-white border border-gray-100 rounded-2xl p-6 items-center">
        <AlertTriangle size={24} color="#cbd5e1" />
        <Text className="text-gray-400 text-sm mt-2 text-center">
          {t('mobile.weak.noWeakHint')}
        </Text>
      </View>
    )
  }

  return (
    <View className="bg-white border border-gray-100 rounded-2xl p-4">
      {weakPoints.slice(0, 5).map((wp, idx) => {
        const badge = urgencyBadge(wp.urgency)
        return (
          <View
            key={`${wp.subjectId}-${wp.topic}-${idx}`}
            className={`flex-row items-center justify-between py-3 ${
              idx < weakPoints.length - 1 ? 'border-b border-gray-100' : ''
            }`}
          >
            <View className="flex-1 mr-3">
              <Text className="text-gray-900 font-medium text-sm" numberOfLines={1}>
                {wp.topic}
              </Text>
              <Text className="text-gray-400 text-xs mt-0.5" numberOfLines={1}>
                {wp.subjectName} · {t('mobile.weak.score')} {Math.round(wp.score)}
              </Text>
            </View>
            <View
              style={{ backgroundColor: badge.bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}
            >
              <Text style={{ color: badge.fg, fontWeight: '700', fontSize: 11 }}>{badge.label}</Text>
            </View>
          </View>
        )
      })}
    </View>
  )
}
