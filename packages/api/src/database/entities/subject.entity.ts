import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  ManyToOne, OneToMany, JoinColumn,
} from 'typeorm'
import type { Subject as SharedSubject } from '@medtrack/shared'
import { Course } from './course.entity'
import { Material } from './material.entity'
import { SrsCard } from './srs-card.entity'

@Entity('subjects')
export class Subject implements SharedSubject {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @ManyToOne(() => Course, (c) => c.subjects, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course: Course

  @Column({ name: 'course_id' })
  courseId: string

  @Column()
  name: string

  @Column({ nullable: true })
  description: string | null

  @Column({ name: 'exam_date', nullable: true, type: 'timestamp' })
  examDate: Date | null

  @OneToMany(() => Material, (m) => m.subject)
  materials: Material[]

  @OneToMany(() => SrsCard, (c) => c.subject)
  srsCards: SrsCard[]

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
