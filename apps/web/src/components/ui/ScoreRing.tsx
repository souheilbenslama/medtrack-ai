import React from 'react'

interface ScoreRingProps {
  score?: number
  size?: number
  thick?: number
  label?: string
}

export function ScoreRing({ score = 0, size = 120, thick = 10, label = 'memorized' }: ScoreRingProps) {
  const r = (size - thick) / 2
  const c = 2 * Math.PI * r
  const off = c - (score / 100) * c
  const color = score >= 75 ? 'var(--success-600)'
              : score >= 60 ? '#ca8a04'
              : score >= 40 ? '#ea580c'
              : 'var(--danger-600)'
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-1)" strokeWidth={thick} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={thick}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off}
          style={{ transition: 'stroke-dashoffset .6s' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ font: `700 ${size * 0.24}px/1 var(--font-display)`, color, fontVariantNumeric: 'tabular-nums' }}>{score}%</div>
        <div style={{ fontSize: 11, color: 'var(--fg-3)', fontWeight: 500, marginTop: 2 }}>{label}</div>
      </div>
    </div>
  )
}
