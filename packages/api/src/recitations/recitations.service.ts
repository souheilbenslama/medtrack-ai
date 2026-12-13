import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Recitation } from '../database/entities/recitation.entity'
import { Material } from '../database/entities/material.entity'
import { RetentionScore } from '../database/entities/retention-score.entity'
import { SrsService } from '../srs/srs.service'
import { AiService, RecitationEvaluation } from '../ai/ai.service'
import { CreateRecitationDto } from './dto/create-recitation.dto'

@Injectable()
export class RecitationsService {
  constructor(
    @InjectRepository(Recitation)
    private readonly recitationRepo: Repository<Recitation>,
    @InjectRepository(Material)
    private readonly materialRepo: Repository<Material>,
    @InjectRepository(RetentionScore)
    private readonly retentionRepo: Repository<RetentionScore>,
    private readonly srsService: SrsService,
    private readonly aiService: AiService,
  ) {}

  async create(dto: CreateRecitationDto, userId: string): Promise<Recitation> {
    const material = await this.materialRepo.findOne({ where: { id: dto.materialId } })
    if (!material) throw new NotFoundException('Material not found')

    // Save recitation record
    const recitation = this.recitationRepo.create({
      userId,
      materialId: dto.materialId,
      subjectId: material.subjectId,
      transcript: dto.transcript,
      score: dto.score,
      durationSeconds: dto.durationSeconds,
      totalKeywords: dto.totalKeywords,
      matchedKeywords: dto.matchedKeywords,
      missedKeywords: dto.missedKeywords,
    })
    const saved = await this.recitationRepo.save(recitation)

    // Record retention score (same pattern as SessionsService.completeSession)
    const retentionRecord = this.retentionRepo.create({
      userId,
      subjectId: material.subjectId,
      score: dto.score,
    })
    await this.retentionRepo.save(retentionRecord)

    // Update due SRS cards for this subject
    await this.updateSrsCards(material.subjectId, dto.score)

    return saved
  }

  async findByMaterial(materialId: string, userId: string): Promise<Recitation[]> {
    return this.recitationRepo.find({
      where: { materialId, userId },
      order: { createdAt: 'DESC' },
      take: 20,
    })
  }

  async findBySubject(subjectId: string, userId: string): Promise<Recitation[]> {
    return this.recitationRepo.find({
      where: { subjectId, userId },
      order: { createdAt: 'DESC' },
      take: 20,
      relations: ['material'],
    })
  }

  async findOne(id: string): Promise<Recitation> {
    const recitation = await this.recitationRepo.findOne({ where: { id } })
    if (!recitation) throw new NotFoundException('Recitation not found')
    return recitation
  }

  async evaluateRecitation(materialContent: string, transcript: string): Promise<RecitationEvaluation> {
    return this.aiService.evaluateRecitation(materialContent, transcript)
  }

  private async updateSrsCards(subjectId: string, score: number): Promise<void> {
    // Map percentage (0-100) to SM-2 quality (0-5)
    const quality = score >= 90 ? 5 : score >= 75 ? 4 : score >= 50 ? 3 : score >= 25 ? 2 : 1

    const dueCards = await this.srsService.getDueCards(subjectId)
    for (const card of dueCards) {
      await this.srsService.updateCard(card.id, quality)
    }
  }
}
