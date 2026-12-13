import React from 'react'

interface CardProps {
  children?: React.ReactNode
  style?: React.CSSProperties
  padding?: number | string
  hoverable?: boolean
  onClick?: () => void
  className?: string
}

export function Card({ children, style, padding = 20, hoverable, onClick, className }: CardProps) {
  return (
    <div
      onClick={onClick}
      className={className}
      style={{
        background: '#fff',
        border: '1px solid var(--border-1)',
        borderRadius: 16,
        padding,
        transition: 'all .15s',
        cursor: onClick ? 'pointer' : 'default',
        boxShadow: '0 1px 2px rgba(16,24,40,.04)',
        ...style,
      }}
      onMouseEnter={hoverable ? (e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--brand-300)'
        ;(e.currentTarget as HTMLDivElement).style.boxShadow = '0 8px 20px rgba(16,24,40,.06)'
      } : undefined}
      onMouseLeave={hoverable ? (e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border-1)'
        ;(e.currentTarget as HTMLDivElement).style.boxShadow = '0 1px 2px rgba(16,24,40,.04)'
      } : undefined}
    >
      {children}
    </div>
  )
}
