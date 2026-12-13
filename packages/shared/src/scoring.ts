/**
 * Calculate subject retention score with time-decay weighting.
 * More recent sessions contribute more to the score.
 */
export function calculateRetentionScore(
  sessions: Array<{ score: number; completedAt: Date }>
): number {
  if (sessions.length === 0) return 0

  const sorted = [...sessions].sort(
    (a, b) => b.completedAt.getTime() - a.completedAt.getTime()
  )

  const decayFactor = 0.85
  let weightedSum = 0
  let totalWeight = 0

  sorted.forEach((session, index) => {
    const weight = Math.pow(decayFactor, index)
    weightedSum += session.score * weight
    totalWeight += weight
  })

  return Math.round(weightedSum / totalWeight)
}

/**
 * Calculate overall exam readiness score.
 * Subjects with exams sooner have higher weight.
 */
export function calculateExamReadiness(
  subjects: Array<{ retentionScore: number; examDate?: Date }>
): number {
  if (subjects.length === 0) return 0

  const subjectsWithDates = subjects.filter((s) => s.examDate)

  if (subjectsWithDates.length === 0) {
    const total = subjects.reduce((sum, s) => sum + s.retentionScore, 0)
    return Math.round(total / subjects.length)
  }

  const now = Date.now()
  let weightedSum = 0
  let totalWeight = 0

  subjectsWithDates.forEach((subject) => {
    const daysLeft = Math.max(1, (subject.examDate!.getTime() - now) / 86400000)
    const urgency = 1 / Math.log2(daysLeft + 2)
    weightedSum += subject.retentionScore * urgency
    totalWeight += urgency
  })

  return totalWeight === 0 ? 0 : Math.round(weightedSum / totalWeight)
}
