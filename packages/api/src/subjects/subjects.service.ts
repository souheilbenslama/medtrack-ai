import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Subject } from '../database/entities/subject.entity'
import { Course } from '../database/entities/course.entity'
import { CreateSubjectDto, UpdateSubjectDto } from './dto/create-subject.dto'

@Injectable()
export class SubjectsService {
  constructor(
    @InjectRepository(Subject)
    private readonly subjectRepo: Repository<Subject>,
    @InjectRepository(Course)
    private readonly courseRepo: Repository<Course>,
  ) {}

  async findByCourse(courseId: string, userId: string): Promise<Subject[]> {
    const course = await this.courseRepo.findOne({ where: { id: courseId, userId } })
    if (!course) throw new NotFoundException('Course not found')

    return this.subjectRepo.find({
      where: { courseId },
      relations: ['materials'],
      order: { createdAt: 'DESC' },
    })
  }

  async findOne(id: string): Promise<Subject> {
    const subject = await this.subjectRepo.findOne({
      where: { id },
      relations: ['materials', 'srsCards', 'course'],
    })
    if (!subject) throw new NotFoundException('Subject not found')
    return subject
  }

  async create(courseId: string, dto: CreateSubjectDto, userId: string): Promise<Subject> {
    const course = await this.courseRepo.findOne({ where: { id: courseId, userId } })
    if (!course) throw new NotFoundException('Course not found')

    const subject = this.subjectRepo.create({
      courseId,
      name: dto.name,
      description: dto.description,
      examDate: dto.examDate ? new Date(dto.examDate) : null,
    })
    return this.subjectRepo.save(subject)
  }

  async update(id: string, dto: UpdateSubjectDto): Promise<Subject> {
    const subject = await this.findOne(id)
    if (dto.name) subject.name = dto.name
    if (dto.description !== undefined) subject.description = dto.description
    if (dto.examDate !== undefined) subject.examDate = dto.examDate ? new Date(dto.examDate) : null
    return this.subjectRepo.save(subject)
  }

  async delete(id: string): Promise<void> {
    const subject = await this.findOne(id)
    await this.subjectRepo.remove(subject)
  }
}
