import { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter, Stack } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft } from 'lucide-react-native'
import api from '../../src/api/client'

export default function NewCourse() {
  const { t } = useTranslation()
  const router = useRouter()
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')

  const create = useMutation({
    mutationFn: () =>
      api.post('/courses', { name, description: description || undefined }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['courses'] })
      router.back()
    },
    onError: (err) => {
      const e = err as { response?: { data?: { message?: string } } }
      setError(e.response?.data?.message ?? 'Échec de la création du cours')
    },
  })

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="px-4 py-3 flex-row items-center border-b border-gray-100">
        <TouchableOpacity onPress={() => router.back()} className="mr-2 p-1">
          <ChevronLeft size={22} color="#0f172a" />
        </TouchableOpacity>
        <Text className="text-lg font-bold text-gray-900">{t('courses.addCourse')}</Text>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView contentContainerStyle={{ padding: 16 }}>
          <Text className="text-xs font-semibold text-gray-700 uppercase mb-1.5 tracking-wide">
            {t('courses.courseName')}
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t('courses.namePlaceholder')}
            placeholderTextColor="#94a3b8"
            className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-4"
          />

          <Text className="text-xs font-semibold text-gray-700 uppercase mb-1.5 tracking-wide">
            {t('courses.description')}
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder={t('courses.descriptionPlaceholder')}
            placeholderTextColor="#94a3b8"
            multiline
            numberOfLines={3}
            className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-4"
            style={{ minHeight: 88, textAlignVertical: 'top' }}
          />

          {error ? <Text className="text-red-500 text-sm mb-2">{error}</Text> : null}

          <TouchableOpacity
            disabled={!name.trim() || create.isPending}
            onPress={() => create.mutate()}
            className="bg-blue-600 rounded-xl py-3.5 items-center mt-2"
            style={{ opacity: !name.trim() || create.isPending ? 0.6 : 1 }}
          >
            {create.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="text-white font-semibold text-base">{t('common.create')}</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
