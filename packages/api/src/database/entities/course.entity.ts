import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  ManyToOne, OneToMany, JoinColumn,
} from 'typeorm'
import type { Course as SharedCourse } from '@medtrack/shared'
import { User } from './user.entity'
import { Subject } from './subject.entity'

@Entity('courses')
export class Course implements SharedCourse {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @ManyToOne(() => User, (u) => u.courses, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column({ name: 'user_id' })
  userId: string

  @Column()
  name: string

  @Column({ nullable: true })
  description: string | null

  @OneToMany(() => Subject, (s) => s.course)
  subjects: Subject[]

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
