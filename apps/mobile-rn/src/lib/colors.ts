export const colors = {
  primary: '#2563eb',
  primaryDark: '#1d4ed8',
  indigo: '#4f46e5',
  slate950: '#020617',
  slate900: '#0f172a',
  slate800: '#1e293b',
  slate700: '#334155',
  slate500: '#64748b',
  slate400: '#94a3b8',
  slate300: '#cbd5e1',
  slate200: '#e2e8f0',
  slate100: '#f1f5f9',
  slate50: '#f8fafc',
  white: '#ffffff',
  green: '#10b981',
  green50: '#ecfdf5',
  yellow: '#f59e0b',
  yellow50: '#fffbeb',
  red: '#ef4444',
  red50: '#fef2f2',
  orange: '#f97316',
  orange50: '#fff7ed',
}

export function scoreColor(score: number): string {
  if (score >= 75) return colors.green
  if (score >= 50) return colors.yellow
  return colors.red
}

export function urgencyDotColor(daysUntil: number | undefined | null): string {
  if (daysUntil == null) return colors.slate400
  if (daysUntil <= 7) return colors.red
  if (daysUntil <= 21) return colors.orange
  return colors.green
}
