import React from 'react'
import { Brain } from 'lucide-react'

interface LogoProps {
  size?: number
}

export function Logo({ size = 36 }: LogoProps) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{
        width: size, height: size, borderRadius: size * 0.26,
        background: 'var(--brand-600)', color: '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 6px 16px rgba(59,130,246,.25)',
      }}>
        <Brain size={size * 0.55} />
      </div>
      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: size * 0.52, color: 'var(--fg-1)', letterSpacing: '-0.01em' }}>
        MedTrack <span style={{ color: 'var(--brand-600)' }}>AI</span>
      </div>
    </div>
  )
}
