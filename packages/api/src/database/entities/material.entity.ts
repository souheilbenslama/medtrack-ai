import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  ManyToOne, JoinColumn,
} from 'typeorm'
import type { Material as SharedMaterial } from '@medtrack/shared'
import { Subject } from './subject.entity'

@Entity('materials')
export class Material implements SharedMaterial {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @ManyToOne(() => Subject, (s) => s.materials, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'subject_id' })
  subject: Subject

  @Column({ name: 'subject_id' })
  subjectId: string

  @Column()
  title: string

  @Column({ type: 'text' })
  content: string

  @Column({ default: 'ready' })
  status: string

  @Column({ name: 'pdf_path', type: 'text', nullable: true })
  pdfPath: string | null

  @Column({ name: 'pdf_name', type: 'text', nullable: true })
  pdfName: string | null

  @Column({ name: 'pdf_bytes', type: 'int', nullable: true })
  pdfBytes: number | null

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
