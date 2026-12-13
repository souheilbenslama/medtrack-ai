import {
  Entity, PrimaryGeneratedColumn, Column,
  ManyToOne, JoinColumn,
} from 'typeorm'
import type { QuizQuestion } from '@medtrack/shared'
import { Session } from './session.entity'

@Entity('session_questions')
export class SessionQuestion implements QuizQuestion {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @ManyToOne(() => Session, (s) => s.questions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session: Session

  @Column({ name: 'session_id' })
  sessionId: string

  @Column({ default: 0 })
  position: number

  @Column({ name: 'srs_card_id', nullable: true })
  srsCardId: string | null

  @Column({ name: 'question_text', type: 'text' })
  questionText: string

  @Column({ name: 'question_type', default: 'mcq' })
  questionType: string

  @Column({ name: 'options_json', type: 'jsonb', nullable: true })
  options: string[] | null

  @Column({ name: 'correct_answer' })
  correctAnswer: string

  @Column({ name: 'user_answer', nullable: true })
  userAnswer: string | null

  @Column({ name: 'is_correct', nullable: true })
  isCorrect: boolean | null

  @Column({ name: 'confidence_rating', nullable: true })
  confidenceRating: number | null

  @Column({ type: 'text', nullable: true })
  explanation: string | null

  @Column({ name: 'source_ref', type: 'text', nullable: true })
  sourceReference: string | null

  @Column({ default: 1 })
  difficulty: number
}
