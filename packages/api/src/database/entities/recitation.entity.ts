import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { User } from './user.entity'
import { Material } from './material.entity'
import { Subject } from './subject.entity'

@Entity('recitations')
export class Recitation {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column({ name: 'user_id' })
  userId: string

  @ManyToOne(() => Material, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'material_id' })
  material: Material

  @Column({ name: 'material_id' })
  materialId: string

  @ManyToOne(() => Subject, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'subject_id' })
  subject: Subject

  @Column({ name: 'subject_id' })
  subjectId: string

  @Column({ type: 'text' })
  transcript: string

  @Column({ type: 'float' })
  score: number

  @Column({ name: 'duration_seconds', type: 'int' })
  durationSeconds: number

  @Column({ name: 'total_keywords', type: 'int' })
  totalKeywords: number

  @Column({ name: 'matched_keywords', type: 'jsonb' })
  matchedKeywords: string[]

  @Column({ name: 'missed_keywords', type: 'jsonb' })
  missedKeywords: string[]

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
