import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { calculateRetentionScore, calculateExamReadiness } from '@medtrack/shared'
import { RetentionScore } from '../database/entities/retention-score.entity'
import { Session } from '../database/entities/session.entity'
import { Subject } from '../database/entities/subject.entity'
import { Course } from '../database/entities/course.entity'

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(RetentionScore)
    private readonly retentionRepo: Repository<RetentionScore>,
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
    @InjectRepository(Subject)
    private readonly subjectRepo: Repository<Subject>,
    @InjectRepository(Course)
    private readonly courseRepo: Repository<Course>,
  ) {}

  async getDashboard(userId: string) {
    const courses = await this.courseRepo.find({
      where: { userId },
      relations: ['subjects'],
    })

    const subjectIds = courses.flatMap((c) => c.subjects?.map((s) => s.id) || [])

    // Get recent retention scores per subject
    const subjectCards = await Promise.all(
      courses.flatMap((course) =>
        (course.subjects || []).map(async (subject) => {
          const scores = await this.retentionRepo.find({
            where: { userId, subjectId: subject.id },
            order: { recordedAt: 'DESC' },
            take: 10,
          })

          const currentScore =
            scores.length > 0
              ? calculateRetentionScore(
                  scores.map((s) => ({ score: s.score, completedAt: s.recordedAt })),
                )
              : 0
          const prevScore = scores.length > 1 ? scores[1].score : currentScore
          const trend = currentScore - prevScore

          const daysUntilExam = subject.examDate
            ? Math.ceil((new Date(subject.examDate).getTime() - Date.now()) / 86400000)
            : undefined

          return {
            subjectId: subject.id,
            subjectName: subject.name,
            courseName: course.name,
            score: currentScore,
            trend,
            examDate: subject.examDate,
            daysUntilExam,
          }
        }),
      ),
    )

    const examReadiness = calculateExamReadiness(
      subjectCards.map((c) => ({
        retentionScore: c.score,
        examDate: c.examDate ? new Date(c.examDate) : undefined,
      })),
    )

    // Get weak points (low score subjects)
    const weakPoints = subjectCards
      .filter((s) => s.score < 70)
      .sort((a, b) => {
        const urgencyA = (100 - a.score) * (a.daysUntilExam ? 1 / Math.log2(a.daysUntilExam + 2) : 1)
        const urgencyB = (100 - b.score) * (b.daysUntilExam ? 1 / Math.log2(b.daysUntilExam + 2) : 1)
        return urgencyB - urgencyA
      })
      .slice(0, 5)
      .map((s) => ({
        subjectId: s.subjectId,
        subjectName: s.subjectName,
        topic: s.subjectName,
        score: s.score,
        urgency: s.daysUntilExam ? 1 / Math.log2(s.daysUntilExam + 2) : 1,
      }))

    // Get recent sessions
    const recentSessions = await this.sessionRepo.find({
      where: { userId },
      order: { startedAt: 'DESC' },
      take: 5,
    })

    // Calculate streak
    const streakDays = await this.calculateStreak(userId)

    return {
      examReadiness,
      subjectCards,
      weakPoints,
      streakDays,
      recentSessions,
    }
  }

  async getSubjectHistory(subjectId: string, userId: string) {
    const scores = await this.retentionRepo.find({
      where: { subjectId, userId },
      order: { recordedAt: 'ASC' },
    })

    const sessions = await this.sessionRepo.find({
      where: { subjectId, userId },
      order: { startedAt: 'DESC' },
      take: 20,
    })

    return { scores, sessions }
  }

  private async calculateStreak(userId: string): Promise<number> {
    const sessions = await this.sessionRepo.find({
      where: { userId },
      order: { startedAt: 'DESC' },
      take: 60,
    })

    if (sessions.length === 0) return 0

    let streak = 0
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const daySet = new Set(
      sessions.map((s) => {
        const d = new Date(s.startedAt)
        d.setHours(0, 0, 0, 0)
        return d.getTime()
      }),
    )

    for (let i = 0; i < 60; i++) {
      const day = new Date(today)
      day.setDate(day.getDate() - i)
      if (daySet.has(day.getTime())) streak++
      else break
    }

    return streak
  }
}
