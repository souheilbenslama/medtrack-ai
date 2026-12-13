import { View, Text, TouchableOpacity } from 'react-native'
import { ChevronRight, Calendar } from 'lucide-react-native'
import { useTranslation } from 'react-i18next'
import type { SubjectCard as SubjectCardType } from '@medtrack/shared'
import { scoreColor, urgencyDotColor } from '../src/lib/colors'

interface Props {
  card: SubjectCardType
  onPress?: () => void
}

export function SubjectCard({ card, onPress }: Props) {
  const { t } = useTranslation()
  const days = card.daysUntilExam
  const dot = urgencyDotColor(days)
  const color = scoreColor(card.score)

  let urgencyLabel = ''
  if (days != null) {
    if (days <= 0) urgencyLabel = t('mobile.today')
    else if (days === 1) urgencyLabel = t('mobile.tomorrow')
    else urgencyLabel = `${days}${t('mobile.daysShort')}`
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      className="bg-white border border-gray-100 rounded-2xl p-4 mb-3 flex-row items-center"
    >
      <View
        className="w-12 h-12 rounded-xl items-center justify-center mr-3"
        style={{ backgroundColor: `${color}1a` }}
      >
        <Text style={{ color, fontWeight: '800', fontSize: 14 }}>{Math.round(card.score)}</Text>
      </View>
      <View className="flex-1">
        <Text className="text-gray-900 font-semibold text-base" numberOfLines={1}>
          {card.subjectName}
        </Text>
        <Text className="text-gray-400 text-xs mt-0.5" numberOfLines={1}>
          {card.courseName}
        </Text>
      </View>
      {urgencyLabel ? (
        <View className="flex-row items-center mr-2">
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot, marginRight: 6 }} />
          <View className="flex-row items-center">
            <Calendar size={12} color="#64748b" />
            <Text className="text-xs text-gray-500 ml-1 font-medium">{urgencyLabel}</Text>
          </View>
        </View>
      ) : null}
      <ChevronRight size={18} color="#cbd5e1" />
    </TouchableOpacity>
  )
}
