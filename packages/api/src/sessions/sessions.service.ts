import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Session } from '../database/entities/session.entity'
import { SessionQuestion } from '../database/entities/session-question.entity'
import { Subject } from '../database/entities/subject.entity'
import { Material } from '../database/entities/material.entity'
import { SrsCard } from '../database/entities/srs-card.entity'
import { RetentionScore } from '../database/entities/retention-score.entity'
import { AiService } from '../ai/ai.service'
import { SrsService } from '../srs/srs.service'
import { CreateSessionDto, SubmitAnswerDto } from './dto/create-session.dto'

@Injectable()
export class SessionsService {
  constructor(
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
    @InjectRepository(SessionQuestion)
    private readonly questionRepo: Repository<SessionQuestion>,
    @InjectRepository(Subject)
    private readonly subjectRepo: Repository<Subject>,
    @InjectRepository(Material)
    private readonly materialRepo: Repository<Material>,
    @InjectRepository(SrsCard)
    private readonly srsCardRepo: Repository<SrsCard>,
    @InjectRepository(RetentionScore)
    private readonly retentionRepo: Repository<RetentionScore>,
    private readonly aiService: AiService,
    private readonly srsService: SrsService,
  ) {}

  async createSession(dto: CreateSessionDto, userId: string): Promise<Session> {
    const subject = await this.subjectRepo.findOne({ where: { id: dto.subjectId } })
    if (!subject) throw new NotFoundException('Subject not found')

    const materials = await this.materialRepo.find({
      where: { subjectId: dto.subjectId },
    })

    const questionCount = dto.questionCount || 5
    const sessionType = dto.sessionType || 'on_demand'

    // Generate questions from materials
    const contentChunks = materials.map((m) => `${m.title}\n\n${m.content}`)
    const generated = await this.aiService.generateQuestions(
      subject.name,
      contentChunks.length > 0 ? contentChunks : [`Subject: ${subject.name}`],
      questionCount,
    )

    // Create session
    const session = this.sessionRepo.create({
      userId,
      subjectId: dto.subjectId,
      sessionType,
      questionCount: generated.length,
      startedAt: new Date(),
    })
    const savedSession = await this.sessionRepo.save(session)

    // Get due SRS cards
    const dueCards = await this.srsService.getDueCards(dto.subjectId)
    const cardMap = new Map(dueCards.map((c) => [c.topic, c]))

    // Create question records
    for (let i = 0; i < generated.length; i++) {
      const q = generated[i]
      const matchingCard = dueCards.find(
        (c) => c.topic.toLowerCase().includes(q.questionText.substring(0, 20).toLowerCase()),
      )
      const question = this.questionRepo.create({
        sessionId: savedSession.id,
        position: i,
        srsCardId: matchingCard?.id || null,
        questionText: q.questionText,
        questionType: q.questionType,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        sourceReference: q.sourceReference,
        difficulty: q.difficulty,
      })
      await this.questionRepo.save(question)
    }

    return this.getSession(savedSession.id)
  }

  async getSession(id: string): Promise<Session> {
    const session = await this.sessionRepo.findOne({
      where: { id },
      relations: ['questions'],
      order: { questions: { position: 'ASC' } },
    })
    if (!session) throw new NotFoundException('Session not found')
    return session
  }

  async deleteSession(id: string, userId: string): Promise<void> {
    const session = await this.sessionRepo.findOne({ where: { id } })
    if (!session) throw new NotFoundException('Session not found')
    if (session.userId !== userId) throw new ForbiddenException('Not your session')
    await this.sessionRepo.remove(session)
  }

  /**
   * Clone an existing session — same questions, cleared answers.
   * The original session (and its answers/score) is untouched.
   */
  async retakeSession(id: string, userId: string): Promise<Session> {
    const original = await this.sessionRepo.findOne({
      where: { id },
      relations: ['questions'],
      order: { questions: { position: 'ASC' } },
    })
    if (!original) throw new NotFoundException('Session not found')
    if (original.userId !== userId) throw new ForbiddenException('Not your session')

    const clone = this.sessionRepo.create({
      userId: original.userId,
      subjectId: original.subjectId,
      sessionType: original.sessionType,
      questionCount: original.questionCount,
      startedAt: new Date(),
    })
    const savedClone = await this.sessionRepo.save(clone)

    for (const q of original.questions) {
      const copy = this.questionRepo.create({
        sessionId: savedClone.id,
        position: q.position,
        srsCardId: q.srsCardId,
        questionText: q.questionText,
        questionType: q.questionType,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        sourceReference: q.sourceReference,
        difficulty: q.difficulty,
      })
      await this.questionRepo.save(copy)
    }

    return this.getSession(savedClone.id)
  }

  async getUserSessions(userId: string, subjectId?: string): Promise<Session[]> {
    const where: any = { userId }
    if (subjectId) where.subjectId = subjectId
    return this.sessionRepo.find({
      where,
      order: { startedAt: 'DESC' },
      take: 20,
    })
  }

  async submitAnswer(sessionId: string, dto: SubmitAnswerDto): Promise<SessionQuestion> {
    const question = await this.questionRepo.findOne({ where: { id: dto.questionId, sessionId } })
    if (!question) throw new NotFoundException('Question not found')

    const isCorrect = this.checkAnswer(question, dto.userAnswer)

    question.userAnswer = dto.userAnswer
    question.isCorrect = isCorrect
    question.confidenceRating = dto.confidenceRating || null

    // Update SRS card if linked
    if (question.srsCardId) {
      const quality = isCorrect ? (dto.confidenceRating ? dto.confidenceRating - 1 : 4) : 2
      await this.srsService.updateCard(question.srsCardId, quality)
    }

    return this.questionRepo.save(question)
  }

  async completeSession(sessionId: string, userId: string): Promise<Session> {
    const session = await this.getSession(sessionId)
    const questions = await this.questionRepo.find({ where: { sessionId } })

    const answered = questions.filter((q) => q.userAnswer !== null)
    const correct = answered.filter((q) => q.isCorrect).length
    const score = answered.length > 0 ? Math.round((correct / answered.length) * 100) : 0

    session.score = score
    session.completedAt = new Date()
    await this.sessionRepo.save(session)

    // Record retention score
    const retentionRecord = this.retentionRepo.create({
      userId,
      subjectId: session.subjectId,
      score,
    })
    await this.retentionRepo.save(retentionRecord)

    return this.getSession(sessionId)
  }

  private checkAnswer(question: SessionQuestion, userAnswer: string): boolean {
    const correct = question.correctAnswer.trim().toLowerCase()
    const user = userAnswer.trim().toLowerCase()

    if (question.questionType === 'mcq' || question.questionType === 'true_false') {
      // Compare just the letter or the full text
      return correct === user || correct.startsWith(user) || user.startsWith(correct)
    }

    // Short answer: check if answer contains key terms
    return correct.includes(user) || user.includes(correct)
  }
}
