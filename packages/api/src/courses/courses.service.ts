import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Course } from '../database/entities/course.entity'
import { CreateCourseDto } from './dto/create-course.dto'

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private readonly courseRepo: Repository<Course>,
  ) {}

  async findAll(userId: string): Promise<Course[]> {
    return this.courseRepo.find({
      where: { userId },
      relations: ['subjects'],
      order: { createdAt: 'DESC' },
    })
  }

  async create(dto: CreateCourseDto, userId: string): Promise<Course> {
    const course = this.courseRepo.create({ ...dto, userId })
    return this.courseRepo.save(course)
  }

  async delete(id: string, userId: string): Promise<void> {
    const course = await this.courseRepo.findOne({ where: { id, userId } })
    if (!course) throw new NotFoundException('Course not found')
    await this.courseRepo.remove(course)
  }

  async findOne(id: string, userId: string): Promise<Course> {
    const course = await this.courseRepo.findOne({
      where: { id, userId },
      relations: ['subjects'],
    })
    if (!course) throw new NotFoundException('Course not found')
    return course
  }
}
