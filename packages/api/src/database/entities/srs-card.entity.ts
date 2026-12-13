import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  ManyToOne, JoinColumn,
} from 'typeorm'
import type { SRSCard } from '@medtrack/shared'
import { Subject } from './subject.entity'

@Entity('srs_cards')
export class SrsCard implements SRSCard {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @ManyToOne(() => Subject, (s) => s.srsCards, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'subject_id' })
  subject: Subject

  @Column({ name: 'subject_id' })
  subjectId: string

  @Column()
  topic: string

  @Column({ name: 'easiness_factor', type: 'float', default: 2.5 })
  easinessFactor: number

  @Column({ name: 'interval_days', default: 1 })
  intervalDays: number

  @Column({ name: 'next_review_date', type: 'timestamp' })
  nextReviewDate: Date

  @Column({ default: 0 })
  repetitions: number

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
