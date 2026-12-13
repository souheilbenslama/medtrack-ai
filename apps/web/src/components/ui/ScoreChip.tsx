import React from 'react'

interface ScoreChipProps {
  score: number
  size?: 'sm' | 'md'
  style?: React.CSSProperties
}

export function ScoreChip({ score, size = 'md', style }: ScoreChipProps) {
  const c = score >= 90 ? { bg: '#f0fdf4', fg: '#15803d' }
          : score >= 75 ? { bg: '#eff6ff', fg: '#1d4ed8' }
          : score >= 60 ? { bg: '#fefce8', fg: '#a16207' }
          : score >= 40 ? { bg: '#fff7ed', fg: '#c2410c' }
          : { bg: '#fef2f2', fg: '#b91c1c' }
  return (
    <span style={{
      display: 'inline-flex', fontFamily: 'var(--font-display)', fontWeight: 700,
      fontSize: size === 'sm' ? 12 : 13, lineHeight: 1,
      padding: size === 'sm' ? '3px 8px' : '5px 10px',
      borderRadius: 8, background: c.bg, color: c.fg,
      fontVariantNumeric: 'tabular-nums', ...style,
    }}>
      {score}%
    </span>
  )
}
