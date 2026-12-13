import React from 'react'

interface ProgressBarProps {
  value?: number
  tone?: 'brand' | 'score'
}

export function ProgressBar({ value = 0, tone = 'brand' }: ProgressBarProps) {
  const color = tone === 'score'
    ? (value >= 75 ? 'var(--success-500)' : value >= 60 ? 'var(--warn-500)' : value >= 40 ? '#f97316' : 'var(--danger-500)')
    : 'var(--brand-500)'
  return (
    <div style={{ height: 6, background: 'var(--surface-1)', borderRadius: 999, overflow: 'hidden' }}>
      <div style={{ width: `${value}%`, height: '100%', background: color, borderRadius: 999, transition: 'width .3s' }} />
    </div>
  )
}
