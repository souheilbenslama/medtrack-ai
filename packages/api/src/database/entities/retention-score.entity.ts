import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  ManyToOne, JoinColumn,
} from 'typeorm'
import type { RetentionScore as SharedRetentionScore } from '@medtrack/shared'
import { User } from './user.entity'
import { Subject } from './subject.entity'

@Entity('retention_scores')
export class RetentionScore implements SharedRetentionScore {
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

  @Column({ type: 'float' })
  score: number

  @CreateDateColumn({ name: 'recorded_at' })
  recordedAt: Date
}
