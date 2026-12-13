import React from 'react'

type Tone = 'neutral' | 'brand' | 'success' | 'warn' | 'danger' | 'streak' | 'purple'

interface BadgeProps {
  children?: React.ReactNode
  tone?: Tone
  icon?: React.ReactNode
  style?: React.CSSProperties
  className?: string
}

const tones: Record<Tone, { bg: string; border: string; fg: string }> = {
  neutral: { bg: 'var(--surface-1)', border: 'var(--border-1)', fg: 'var(--fg-2)' },
  brand:   { bg: '#eff6ff', border: '#bfdbfe', fg: 'var(--brand-700)' },
  success: { bg: '#f0fdf4', border: '#bbf7d0', fg: 'var(--success-700)' },
  warn:    { bg: '#fff7ed', border: '#fed7aa', fg: 'var(--warn-700)' },
  danger:  { bg: '#fef2f2', border: '#fecaca', fg: 'var(--danger-700)' },
  streak:  { bg: '#fff7ed', border: '#fed7aa', fg: '#c2410c' },
  purple:  { bg: '#faf5ff', border: '#e9d5ff', fg: '#7e22ce' },
}

export function Badge({ children, tone = 'neutral', icon, style, className }: BadgeProps) {
  const t = tones[tone]
  return (
    <span
      className={className}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        font: '500 12px/1 var(--font-body)', padding: '5px 10px',
        borderRadius: 9999, background: t.bg, color: t.fg,
        border: `1px solid ${t.border}`,
        ...style,
      }}
    >
      {icon}{children}
    </span>
  )
}
