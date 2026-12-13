import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany,
} from 'typeorm'
import type { User as SharedUser } from '@medtrack/shared'
import { Course } from './course.entity'

@Entity('users')
export class User implements SharedUser {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ unique: true })
  email: string

  @Column({ name: 'password_hash' })
  passwordHash: string

  @Column()
  name: string

  @Column({ nullable: true })
  school: string | null

  @Column({ default: 'UTC' })
  timezone: string

  @Column({ name: 'exam_type', default: 'custom' })
  examType: string

  @Column({ name: 'subscription_tier', default: 'free' })
  subscriptionTier: 'free' | 'pro' | 'premium'

  @Column({ name: 'refresh_token', type: 'text', nullable: true })
  refreshToken: string | null

  @OneToMany(() => Course, (c) => c.user)
  courses: Course[]

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
