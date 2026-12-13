import { ScrollView, View, Text, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { BookOpen, ChevronRight, Plus } from 'lucide-react-native'
import type { Course } from '@medtrack/shared'
import api from '../../src/api/client'

const COURSE_GRADIENTS = [
  ['#3b82f6', '#6366f1'],
  ['#10b981', '#14b8a6'],
  ['#f59e0b', '#f97316'],
  ['#ec4899', '#f43f5e'],
  ['#8b5cf6', '#a855f7'],
] as const

export default function CoursesTab() {
  const { t } = useTranslation()
  const router = useRouter()

  const { data, isLoading, refetch, isRefetching } = useQuery<Course[]>({
    queryKey: ['courses'],
    queryFn: () => api.get('/courses').then((r) => r.data),
  })

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <View className="px-4 pt-4 pb-2 flex-row items-center justify-between">
        <View>
          <Text className="text-2xl font-bold text-gray-900">{t('courses.title')}</Text>
          <Text className="text-sm text-gray-400 mt-0.5">
            {data?.length ?? 0} {t('mobile.coursesCount')}
          </Text>
        </View>
        <TouchableOpacity
          className="bg-blue-600 rounded-xl px-4 py-2.5 flex-row items-center"
          onPress={() => router.push('/courses/new')}
        >
          <Plus size={16} color="#fff" />
          <Text className="text-white font-semibold text-sm ml-1">{t('common.add')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#2563eb" />}
      >
        {isLoading ? (
          <View className="py-20 items-center">
            <ActivityIndicator size="large" color="#2563eb" />
          </View>
        ) : !data || data.length === 0 ? (
          <View className="bg-white border border-gray-100 rounded-2xl p-10 items-center">
            <BookOpen size={36} color="#cbd5e1" />
            <Text className="text-gray-900 font-semibold mt-3">{t('courses.noCoursesYet')}</Text>
            <Text className="text-gray-400 text-sm text-center mt-1">{t('courses.createFirst')}</Text>
          </View>
        ) : (
          data.map((course, idx) => {
            const gradient = COURSE_GRADIENTS[idx % COURSE_GRADIENTS.length]
            return (
              <TouchableOpacity
                key={course.id}
                onPress={() => router.push(`/courses/${course.id}`)}
                activeOpacity={0.85}
                className="bg-white border border-gray-100 rounded-2xl mb-3 overflow-hidden"
              >
                <View
                  style={{ backgroundColor: gradient[0], height: 6 }}
                />
                <View className="p-4 flex-row items-center">
                  <View
                    className="w-12 h-12 rounded-xl items-center justify-center mr-3"
                    style={{ backgroundColor: `${gradient[0]}1f` }}
                  >
                    <BookOpen size={20} color={gradient[0]} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-semibold text-gray-900 text-base" numberOfLines={1}>
                      {course.name}
                    </Text>
                    {course.description ? (
                      <Text className="text-gray-400 text-xs mt-0.5" numberOfLines={1}>
                        {course.description}
                      </Text>
                    ) : (
                      <Text className="text-gray-400 text-xs mt-0.5">
                        {course.subjects?.length ?? 0} {t('courses.subjects')}
                      </Text>
                    )}
                  </View>
                  <ChevronRight size={18} color="#cbd5e1" />
                </View>
              </TouchableOpacity>
            )
          })
        )}
      </ScrollView>
    </SafeAreaView>
  )
}
