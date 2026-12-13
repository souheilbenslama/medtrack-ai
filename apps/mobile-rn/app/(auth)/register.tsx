import { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, ActivityIndicator,
} from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view'
import { Link, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { Brain } from 'lucide-react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import api from '../../src/api/client'
import { useAuthStore } from '../../src/store/auth'

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  school: z.string().optional(),
})
type FormValues = z.infer<typeof schema>

export default function Register() {
  const router = useRouter()
  const { t } = useTranslation()
  const login = useAuthStore((s) => s.login)
  const [serverError, setServerError] = useState<string>('')
  const [loading, setLoading] = useState(false)

  const { control, handleSubmit, formState: { errors } } = useForm<FormValues>({
    defaultValues: { email: '', password: '', name: '', school: '' },
  })

  const onSubmit = async (values: FormValues) => {
    const parsed = schema.safeParse(values)
    if (!parsed.success) {
      setServerError(parsed.error.issues[0]?.message ?? 'Invalid input')
      return
    }
    setServerError('')
    setLoading(true)
    try {
      const payload: Record<string, string> = {
        email: parsed.data.email,
        password: parsed.data.password,
        name: parsed.data.name,
      }
      if (parsed.data.school) payload.school = parsed.data.school
      const { data } = await api.post('/auth/register', payload)
      login(data.accessToken, data.user, data.refreshToken)
      router.replace('/(tabs)')
    } catch (err) {
      const e = err as { response?: { data?: { message?: string } } }
      setServerError(e.response?.data?.message || t('mobile.auth.defaultRegError'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-950">
      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid
        extraScrollHeight={24}
      >
          <View className="items-center mb-8">
            <View className="w-14 h-14 bg-blue-600 rounded-2xl items-center justify-center mb-3 shadow-lg">
              <Brain size={28} color="#ffffff" />
            </View>
            <Text className="text-white text-xl font-bold">
              MedTrack <Text className="text-blue-400">AI</Text>
            </Text>
          </View>

          <View className="bg-white rounded-3xl p-6">
            <Text className="text-gray-900 text-xl font-bold mb-1">{t('auth.signUp')}</Text>
            <Text className="text-gray-500 text-sm mb-6">{t('mobile.auth.registerHint')}</Text>

            <Text className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-1.5">{t('auth.name')}</Text>
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  value={value}
                  onChangeText={onChange}
                  placeholder="Jean Dupont"
                  placeholderTextColor="#94a3b8"
                  className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-4"
                />
              )}
            />
            {errors.name && <Text className="text-red-500 text-xs -mt-3 mb-3">{errors.name.message}</Text>}

            <Text className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-1.5">{t('auth.email')}</Text>
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  value={value}
                  onChangeText={onChange}
                  placeholder={t('auth.emailPlaceholder')}
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-4"
                />
              )}
            />
            {errors.email && <Text className="text-red-500 text-xs -mt-3 mb-3">{errors.email.message}</Text>}

            <Text className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-1.5">{t('auth.school')}</Text>
            <Controller
              control={control}
              name="school"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  value={value}
                  onChangeText={onChange}
                  placeholder="Faculté de Médecine Paris"
                  placeholderTextColor="#94a3b8"
                  className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-4"
                />
              )}
            />

            <Text className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-1.5">{t('auth.password')}</Text>
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  value={value}
                  onChangeText={onChange}
                  placeholder="••••••••"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry
                  className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-2"
                />
              )}
            />
            {errors.password && <Text className="text-red-500 text-xs mb-2">{errors.password.message}</Text>}

            {serverError ? (
              <Text className="text-red-500 text-sm mb-2">{serverError}</Text>
            ) : null}

            <TouchableOpacity
              onPress={handleSubmit(onSubmit)}
              disabled={loading}
              className="bg-blue-600 rounded-xl py-3.5 items-center mt-3"
              style={{ opacity: loading ? 0.7 : 1 }}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text className="text-white font-semibold text-base">{t('auth.signUp')}</Text>
              )}
            </TouchableOpacity>

            <View className="flex-row justify-center mt-5">
              <Text className="text-gray-500 text-sm">{t('auth.haveAccount')} </Text>
              <Link href="/(auth)/login" asChild>
                <TouchableOpacity>
                  <Text className="text-blue-600 font-semibold text-sm">{t('auth.signIn')}</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  )
}
