import { useEffect } from 'react'
import { View, ActivityIndicator } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import api from '../../src/api/client'
import { useAuthStore } from '../../src/store/auth'

export default function AuthCallbackScreen() {
  const { token } = useLocalSearchParams<{ token: string }>()
  const login = useAuthStore((s) => s.login)
  const router = useRouter()

  useEffect(() => {
    if (!token) {
      router.replace('/(auth)/login')
      return
    }
    const finish = async () => {
      try {
        await SecureStore.setItemAsync('accessToken', token)
        const { data } = await api.get('/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        })
        login(token, data)
        router.replace('/(tabs)')
      } catch {
        await SecureStore.deleteItemAsync('accessToken')
        router.replace('/(auth)/login')
      }
    }
    finish()
  }, [token])

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}>
      <ActivityIndicator size="large" color="#2563eb" />
    </View>
  )
}
