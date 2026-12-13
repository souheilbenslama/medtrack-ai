export interface SRSUpdateInput {
  easinessFactor: number
  intervalDays: number
  repetitions: number
}

export interface SRSUpdateOutput {
  easinessFactor: number
  intervalDays: number
  repetitions: number
  nextReviewDate: Date
}

/**
 * Update an SRS card using the SM-2 algorithm.
 * @param card - Current card state
 * @param quality - Answer quality: 0-5 (0=blackout, 5=perfect recall)
 * @returns Updated card state with next review date
 */
export function sm2Update(card: SRSUpdateInput, quality: number): SRSUpdateOutput {
  if (quality < 0 || quality > 5) throw new Error('quality must be 0-5')

  if (quality < 3) {
    return {
      easinessFactor: Math.max(1.3, card.easinessFactor - 0.2),
      intervalDays: 1,
      repetitions: 0,
      nextReviewDate: new Date(Date.now() + 86400000)
    }
  }

  const newEF = Math.max(
    1.3,
    card.easinessFactor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)
  )

  let newInterval: number
  if (card.repetitions === 0) newInterval = 1
  else if (card.repetitions === 1) newInterval = 6
  else newInterval = Math.round(card.intervalDays * newEF)

  return {
    easinessFactor: newEF,
    intervalDays: newInterval,
    repetitions: card.repetitions + 1,
    nextReviewDate: new Date(Date.now() + newInterval * 86400000)
  }
}
