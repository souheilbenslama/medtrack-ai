import { Stack, Redirect, useSegments } from 'expo-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { View, ActivityIndicator } from 'react-native'
import { useAuthStore } from '../src/store/auth'
import { useLanguageStore } from '../src/store/language'
import { queryClient } from '../src/lib/queryClient'
import '../src/i18n'
import '../global.css'

function AuthRedirect() {
  const segments = useSegments()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const hasHydrated = useAuthStore((s) => s.hasHydrated)
  // touch language store so it hydrates and applies stored language on mount
  useLanguageStore((s) => s.lang)

  if (!hasHydrated) return null

  const inAuthGroup = segments[0] === '(auth)'
  if (!isAuthenticated && !inAuthGroup) return <Redirect href="/(auth)/login" />
  if (isAuthenticated && inAuthGroup) return <Redirect href="/(tabs)" />
  return null
}

function HydrationGate({ children }: { children: React.ReactNode }) {
  const hasHydrated = useAuthStore((s) => s.hasHydrated)
  if (!hasHydrated) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    )
  }
  return <>{children}</>
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" />
          <HydrationGate>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="courses/[courseId]" />
              <Stack.Screen name="subjects/[subjectId]" />
              <Stack.Screen name="session/[sessionId]" options={{ gestureEnabled: false }} />
              <Stack.Screen name="recite/[materialId]" />
            </Stack>
            <AuthRedirect />
          </HydrationGate>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
