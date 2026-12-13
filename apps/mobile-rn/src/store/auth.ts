import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import type { User } from '@medtrack/shared'

type AuthUser = Omit<User, 'createdAt'>

interface AuthState {
  token: string | null
  user: AuthUser | null
  isAuthenticated: boolean
  hasHydrated: boolean
  login: (token: string, user: AuthUser, refreshToken?: string) => void
  logout: () => void
  updateUser: (patch: Partial<AuthUser>) => void
  setHydrated: (v: boolean) => void
  setToken: (token: string) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      hasHydrated: false,
      login: (token, user, refreshToken) => {
        if (refreshToken) {
          SecureStore.setItemAsync('refreshToken', refreshToken).catch(() => {})
        }
        set({ token, user, isAuthenticated: true })
      },
      logout: () => {
        SecureStore.deleteItemAsync('refreshToken').catch(() => {})
        set({ token: null, user: null, isAuthenticated: false })
      },
      updateUser: (patch) =>
        set((state) => (state.user ? { user: { ...state.user, ...patch } } : {})),
      setHydrated: (v) => set({ hasHydrated: v }),
      setToken: (token) => set({ token }),
    }),
    {
      name: 'medtrack-auth',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true)
      },
    },
  ),
)
