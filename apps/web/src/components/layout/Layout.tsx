import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import {
  LayoutDashboard, BookOpen, Stethoscope, CalendarDays,
  Mic, UserCircle, Flame, LogOut, History,
} from 'lucide-react'
import { Logo } from '../ui/Logo'
import { logoutUser } from '../../api/client'
import { useAuthStore } from '../../store/auth'
import api from '../../api/client'

interface NavItemProps {
  to: string
  label: string
  icon: React.ReactNode
  active: boolean
}

function NavItem({ to, label, icon, active }: NavItemProps) {
  return (
    <Link to={to} style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '9px 12px', borderRadius: 10,
      background: active ? 'var(--brand-50)' : 'transparent',
      color: active ? 'var(--brand-700)' : 'var(--fg-2)',
      fontFamily: 'var(--font-body)', fontWeight: active ? 600 : 500, fontSize: 14,
      textDecoration: 'none', transition: 'all .15s',
    }}
    onMouseEnter={(e) => { if (!active) (e.currentTarget as HTMLAnchorElement).style.background = 'var(--surface-1)' }}
    onMouseLeave={(e) => { if (!active) (e.currentTarget as HTMLAnchorElement).style.background = 'transparent' }}
    >
      {icon}{label}
    </Link>
  )
}

export default function Layout() {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)

  const { data: dashboard } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/analytics/dashboard').then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  })

  const navItems = [
    { to: '/dashboard',   label: t('nav.dashboard'),   icon: <LayoutDashboard size={16} /> },
    { to: '/courses',     label: t('nav.courses'),     icon: <BookOpen size={16} /> },
    { to: '/sessions',    label: t('nav.sessions'),    icon: <History size={16} /> },
    { to: '/simulations', label: t('nav.simulations'), icon: <Stethoscope size={16} /> },
    { to: '/calendar',    label: t('nav.calendar'),    icon: <CalendarDays size={16} /> },
    { to: '/recite',      label: t('nav.recite'),      icon: <Mic size={16} /> },
    { to: '/profile',     label: t('nav.profile'),     icon: <UserCircle size={16} /> },
  ]

  const initials = user?.name
    ? user.name.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase()
    : '?'

  const streak = dashboard?.streakDays ?? 0

  const handleLogout = async () => {
    try { await logoutUser() } catch {}
    navigate('/login')
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-app)', display: 'grid', gridTemplateColumns: '240px 1fr' }}>
      <aside style={{
        background: '#fff', borderRight: '1px solid var(--border-1)',
        padding: '18px 14px', display: 'flex', flexDirection: 'column', gap: 20,
        position: 'sticky', top: 0, height: '100vh', overflowY: 'auto',
      }}>
        <div style={{ padding: '0 4px' }}>
          <Logo size={32} />
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {navItems.map((item) => (
            <NavItem
              key={item.to}
              to={item.to}
              label={item.label}
              icon={item.icon}
              active={
                item.to === '/recite'
                  ? location.pathname.startsWith('/recite')
                  : location.pathname === item.to || location.pathname.startsWith(item.to + '/')
              }
            />
          ))}
        </nav>

        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {streak > 0 && (
            <div style={{
              padding: '10px 12px', borderRadius: 12,
              background: '#fff7ed', border: '1px solid #fed7aa',
              display: 'flex', alignItems: 'center', gap: 8,
              color: '#c2410c', fontFamily: 'var(--font-body)', fontSize: 13, fontWeight: 600,
            }}>
              <Flame size={16} color="#f97316" /> {streak}-day streak
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 4px' }}>
            <div style={{
              width: 32, height: 32, borderRadius: 9999,
              background: 'var(--brand-100)', color: 'var(--brand-700)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 13, fontWeight: 700, flexShrink: 0,
            }}>{initials}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.name || ''}
              </div>
              <div style={{ fontSize: 11, color: 'var(--fg-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.email || ''}
              </div>
            </div>
            <button onClick={handleLogout} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--fg-4)', flexShrink: 0 }}>
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <main style={{ padding: '28px 36px', overflow: 'auto', minHeight: '100vh' }}>
        <Outlet />
      </main>
    </div>
  )
}
