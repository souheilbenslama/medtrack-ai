import React from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'purple' | 'indigo'
type Size = 'sm' | 'md' | 'lg' | 'xl'

interface ButtonProps {
  variant?: Variant
  size?: Size
  icon?: React.ReactNode
  iconRight?: React.ReactNode
  children?: React.ReactNode
  onClick?: () => void
  disabled?: boolean
  full?: boolean
  type?: 'button' | 'submit' | 'reset'
  style?: React.CSSProperties
  className?: string
}

const sizes: Record<Size, React.CSSProperties> = {
  sm: { padding: '7px 12px', fontSize: 13, borderRadius: 8 },
  md: { padding: '10px 16px', fontSize: 14, borderRadius: 10 },
  lg: { padding: '14px 22px', fontSize: 15, borderRadius: 12 },
  xl: { padding: '16px 26px', fontSize: 16, borderRadius: 14 },
}

const variants: Record<Variant, React.CSSProperties> = {
  primary:   { background: 'var(--brand-600)', color: '#fff', boxShadow: '0 6px 16px rgba(59,130,246,.25)' },
  secondary: { background: '#fff', color: 'var(--fg-2)', borderColor: 'var(--border-1)' },
  ghost:     { background: 'transparent', color: 'var(--fg-2)' },
  danger:    { background: '#fff', color: 'var(--danger-700)', borderColor: '#fecaca' },
  purple:    { background: 'var(--purple-600)', color: '#fff', boxShadow: '0 6px 16px rgba(168,85,247,.22)' },
  indigo:    { background: 'var(--indigo-600)', color: '#fff', boxShadow: '0 6px 16px rgba(79,70,229,.22)' },
}

export function Button({
  variant = 'primary', size = 'md', icon, iconRight, children,
  onClick, disabled, full, type = 'button', style, className,
}: ButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={className}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        fontFamily: 'var(--font-body)', fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
        border: '1px solid transparent', transition: 'all .15s',
        opacity: disabled ? 0.55 : 1,
        width: full ? '100%' : undefined,
        ...sizes[size],
        ...variants[variant],
        ...style,
      }}
    >
      {icon}{children}{iconRight}
    </button>
  )
}
