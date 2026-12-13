import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  ManyToOne, OneToMany, JoinColumn,
} from 'typeorm'
import type { Session as SharedSession } from '@medtrack/shared'
import { User } from './user.entity'
import { Subject } from './subject.entity'
import { SessionQuestion } from './session-question.entity'

@Entity('sessions')
export class Session implements SharedSession {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column({ name: 'user_id' })
  userId: string

  @ManyToOne(() => Subject, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'subject_id' })
  subject: Subject

  @Column({ name: 'subject_id' })
  subjectId: string

  @Column({ name: 'session_type', default: 'on_demand' })
  sessionType: string

  @Column({ type: 'float', nullable: true })
  score: number | null

  @Column({ name: 'question_count', default: 0 })
  questionCount: number

  @Column({ name: 'started_at', type: 'timestamp' })
  startedAt: Date

  @Column({ name: 'completed_at', type: 'timestamp', nullable: true })
  completedAt: Date | null

  @OneToMany(() => SessionQuestion, (q) => q.session)
  questions: SessionQuestion[]
}
