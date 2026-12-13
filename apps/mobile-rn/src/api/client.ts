import axios from 'axios'
import Constants from 'expo-constants'
import * as SecureStore from 'expo-secure-store'
import { useAuthStore } from '../store/auth'

declare const process: { env: Record<string, string | undefined> }

const envUrl = (process?.env?.EXPO_PUBLIC_API_URL as string | undefined) ?? ''
const baseURL =
  envUrl ||
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ||
  'http://localhost:3001'

const api = axios.create({
  baseURL: `${baseURL.replace(/\/$/, '')}/api`,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30_000,
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let isRefreshing = false
let failedQueue: Array<{ resolve: (value: unknown) => void; reject: (reason?: unknown) => void }> = []

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error)
    } else {
      resolve(token)
    }
  })
  failedQueue = []
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`
          return api(originalRequest)
        }).catch((err) => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      const storedRefreshToken = await SecureStore.getItemAsync('refreshToken')

      if (!storedRefreshToken) {
        useAuthStore.getState().logout()
        return Promise.reject(error)
      }

      try {
        const { data } = await axios.post(
          `${baseURL.replace(/\/$/, '')}/api/auth/refresh`,
          { refreshToken: storedRefreshToken },
        )

        const { accessToken, refreshToken: newRefreshToken } = data
        useAuthStore.getState().setToken(accessToken)
        await SecureStore.setItemAsync('refreshToken', newRefreshToken)

        processQueue(null, accessToken)
        originalRequest.headers.Authorization = `Bearer ${accessToken}`
        return api(originalRequest)
      } catch (refreshError) {
        processQueue(refreshError, null)
        useAuthStore.getState().logout()
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  },
)

export async function logoutUser() {
  try {
    await api.post('/auth/logout')
  } finally {
    useAuthStore.getState().logout()
  }
}

export default api
