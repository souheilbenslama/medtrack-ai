import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  ManyToOne, JoinColumn,
} from 'typeorm'
import { User } from './user.entity'

@Entity('calendar_events')
export class CalendarEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column({ name: 'user_id' })
  userId: string

  @Column()
  title: string

  @Column({ nullable: true })
  description: string

  @Column({ type: 'date' })
  date: string

  @Column({ default: 'event' })
  type: string

  @Column({ default: '#6366f1' })
  color: string

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
