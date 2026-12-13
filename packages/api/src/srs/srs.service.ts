import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, LessThanOrEqual } from 'typeorm'
import { sm2Update } from '@medtrack/shared'
import { SrsCard } from '../database/entities/srs-card.entity'

@Injectable()
export class SrsService {
  constructor(
    @InjectRepository(SrsCard)
    private readonly srsCardRepo: Repository<SrsCard>,
  ) {}

  async getDueCards(subjectId: string, date: Date = new Date()): Promise<SrsCard[]> {
    return this.srsCardRepo.find({
      where: {
        subjectId,
        nextReviewDate: LessThanOrEqual(date),
      },
      order: { nextReviewDate: 'ASC' },
      take: 20,
    })
  }

  async updateCard(cardId: string, quality: number): Promise<SrsCard> {
    const card = await this.srsCardRepo.findOne({ where: { id: cardId } })
    if (!card) throw new Error('SRS card not found')

    const { easinessFactor, intervalDays, repetitions, nextReviewDate } = sm2Update(card, quality)
    card.easinessFactor = easinessFactor
    card.intervalDays = intervalDays
    card.repetitions = repetitions
    card.nextReviewDate = nextReviewDate

    return this.srsCardRepo.save(card)
  }
}
