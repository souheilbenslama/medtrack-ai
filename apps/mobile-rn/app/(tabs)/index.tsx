import { ScrollView, View, Text, RefreshControl, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { Flame } from 'lucide-react-native'
import type { DashboardData } from '@medtrack/shared'
import api from '../../src/api/client'
import { useAuthStore } from '../../src/store/auth'
import { ReadinessGauge } from '../../components/ReadinessGauge'
import { SubjectCard } from '../../components/SubjectCard'
import { WeakPointList } from '../../components/WeakPointList'

function greeting(t: (k: string) => string): string {
  const h = new Date().getHours()
  if (h < 12) return t('dashboard.goodMorning')
  if (h < 18) return t('dashboard.goodAfternoon')
  return t('dashboard.goodEvening')
}

export default function Dashboard() {
  const { t } = useTranslation()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)

  const { data, isLoading, refetch, isRefetching } = useQuery<DashboardData>({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/analytics/dashboard').then((r) => r.data),
  })

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#2563eb" />}
      >
        {/* Header */}
        <View className="mb-5">
          <Text className="text-gray-400 text-sm">{greeting(t)},</Text>
          <Text className="text-gray-900 text-2xl font-bold mt-0.5">
            {user?.name ?? t('mobile.student')}
          </Text>
        </View>

        {isLoading ? (
          <View className="py-20 items-center">
            <ActivityIndicator size="large" color="#2563eb" />
          </View>
        ) : (
          <>
            {/* Readiness card */}
            <View className="bg-white border border-gray-100 rounded-3xl p-6 mb-4 items-center">
              <Text className="text-gray-500 text-sm font-medium mb-3">{t('dashboard.examReadiness')}</Text>
              <ReadinessGauge score={data?.examReadiness ?? 0} />
              <View className="flex-row items-center mt-4 bg-orange-50 px-3 py-1.5 rounded-full">
                <Flame size={14} color="#f97316" />
                <Text className="text-orange-600 font-semibold text-sm ml-1.5">
                  {data?.streakDays ?? 0} {t('dashboard.dayStreak')}
                </Text>
              </View>
            </View>

            {/* Subject performance */}
            <Text className="text-gray-900 font-bold text-lg mb-3 mt-2">
              {t('dashboard.subjectPerformance')}
            </Text>
            {data && data.subjectCards.length > 0 ? (
              data.subjectCards.map((c) => (
                <SubjectCard
                  key={c.subjectId}
                  card={c}
                  onPress={() => router.push(`/subjects/${c.subjectId}`)}
                />
              ))
            ) : (
              <View className="bg-white border border-gray-100 rounded-2xl p-6 items-center">
                <Text className="text-gray-400 text-sm text-center">{t('dashboard.noSubjects')}</Text>
                <Text className="text-gray-400 text-xs text-center mt-1">{t('dashboard.addSubjects')}</Text>
              </View>
            )}

            {/* Weak points */}
            <Text className="text-gray-900 font-bold text-lg mb-3 mt-6">
              {t('dashboard.weakPoints')}
            </Text>
            <WeakPointList weakPoints={data?.weakPoints ?? []} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}
