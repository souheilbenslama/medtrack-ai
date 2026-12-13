import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '@medtrack/shared'

type AuthUser = Omit<User, 'createdAt'>

interface AuthState {
  token: string | null
  user: AuthUser | null
  isAuthenticated: boolean
  login: (token: string, user: AuthUser) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      login: (token, user) => set({ token, user, isAuthenticated: true }),
      logout: () => {
        localStorage.removeItem('refreshToken')
        set({ token: null, user: null, isAuthenticated: false })
      },
    }),
    { name: 'medtrack-auth' },
  ),
)
