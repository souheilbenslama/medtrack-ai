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
import * as WebBrowser from 'expo-web-browser'
import api from '../../src/api/client'
import { useAuthStore } from '../../src/store/auth'
import * as SecureStore from 'expo-secure-store'

WebBrowser.maybeCompleteAuthSession()

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})
type FormValues = z.infer<typeof schema>

export default function Login() {
  const router = useRouter()
  const { t } = useTranslation()
  const login = useAuthStore((s) => s.login)
  const [serverError, setServerError] = useState<string>('')
  const [googleLoading, setGoogleLoading] = useState(false)

  const apiBase = (process.env.EXPO_PUBLIC_API_URL as string ?? 'http://localhost:3001').replace(/\/$/, '')
  const frontendBase = apiBase.replace(':3001', ':5000')

  const handleGoogleLogin = async () => {
    setGoogleLoading(true)
    setServerError('')
    try {
      // Open Google auth in the system browser. After auth, the web callback
      // page redirects to exp://localhost:8081/--/auth/callback?token=...
      // which Android Chrome hands off to Expo Go automatically.
      // The app/auth/callback.tsx screen then handles the token.
      await WebBrowser.openBrowserAsync(`${apiBase}/api/auth/google`)
    } catch (e: any) {
      setServerError(e?.message || 'Google sign-in failed')
    } finally {
      setGoogleLoading(false)
    }
  }
  const [loading, setLoading] = useState(false)

  const { control, handleSubmit, formState: { errors } } = useForm<FormValues>({
    defaultValues: { email: '', password: '' },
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
      const { data } = await api.post('/auth/login', parsed.data)
      login(data.accessToken, data.user, data.refreshToken)
      router.replace('/(tabs)')
    } catch (err) {
      const e = err as { response?: { data?: { message?: string } } }
      setServerError(e.response?.data?.message || t('mobile.auth.defaultLoginError'))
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
          {/* Logo */}
          <View className="items-center mb-10">
            <View className="w-16 h-16 bg-blue-600 rounded-2xl items-center justify-center mb-4 shadow-lg">
              <Brain size={32} color="#ffffff" />
            </View>
            <Text className="text-white text-2xl font-bold">
              MedTrack <Text className="text-blue-400">AI</Text>
            </Text>
            <Text className="text-slate-400 text-sm mt-1">{t('auth.signInSubtitle')}</Text>
          </View>

          {/* Form card */}
          <View className="bg-white rounded-3xl p-6">
            <Text className="text-gray-900 text-xl font-bold mb-1">{t('auth.welcomeBack')}</Text>
            <Text className="text-gray-500 text-sm mb-6">{t('auth.signInSubtitle')}</Text>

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
                  autoComplete="email"
                  keyboardType="email-address"
                  className="border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-base text-gray-900 mb-4"
                />
              )}
            />
            {errors.email && <Text className="text-red-500 text-xs -mt-3 mb-3">{errors.email.message}</Text>}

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
                <Text className="text-white font-semibold text-base">{t('auth.signIn')}</Text>
              )}
            </TouchableOpacity>

            {/* Divider */}
            <View className="flex-row items-center my-4">
              <View className="flex-1 h-px bg-gray-200" />
              <Text className="text-gray-400 text-xs px-2">or</Text>
              <View className="flex-1 h-px bg-gray-200" />
            </View>

            <TouchableOpacity
              onPress={handleGoogleLogin}
              disabled={googleLoading}
              className="border border-gray-200 bg-white rounded-xl py-3.5 items-center flex-row justify-center gap-2"
              style={{ opacity: googleLoading ? 0.6 : 1 }}
            >
              {googleLoading
                ? <ActivityIndicator size="small" color="#4285F4" />
                : <Text className="text-gray-700 font-semibold text-base">Continue with Google</Text>
              }
            </TouchableOpacity>

            <View className="flex-row justify-center mt-5">
              <Text className="text-gray-500 text-sm">{t('auth.noAccount')} </Text>
              <Link href="/(auth)/register" asChild>
                <TouchableOpacity>
                  <Text className="text-blue-600 font-semibold text-sm">{t('auth.createOne')}</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  )
}
