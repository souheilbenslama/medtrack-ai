import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Brain } from 'lucide-react'
import { useAuthStore } from '../../store/auth'
import api from '../../api/client'

export default function AuthCallback() {
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const token = params.get('token')
    const refreshToken = params.get('refreshToken')

    if (!token) {
      navigate('/login', { replace: true })
      return
    }

    // Attempt to hand off to Expo Go on mobile. Chrome on Android will open
    // Expo Go when it sees an exp:// URL, then the app reads the token from
    // the deep link. On desktop browsers this silently fails and we fall
    // through to the normal web auth flow after a short delay.
    window.location.href = `exp://localhost:8081/--/auth/callback?token=${token}`

    // Web fallback: runs if the browser doesn't navigate away (i.e. not mobile + Expo Go)
    setTimeout(async () => {
      if (refreshToken) localStorage.setItem('refreshToken', refreshToken)
      try {
        const { data } = await api.get('/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        })
        login(token, data)
        navigate('/', { replace: true })
      } catch {
        localStorage.removeItem('refreshToken')
        navigate('/login', { replace: true })
      }
    }, 1200)
  }, [login, navigate])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white gap-4">
      <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30 animate-pulse">
        <Brain className="w-6 h-6 text-white" />
      </div>
      <p className="text-gray-500 text-sm">Signing you in&hellip;</p>
    </div>
  )
}
