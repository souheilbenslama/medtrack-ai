import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { SubjectsService } from './subjects.service'
import { SubjectsController } from './subjects.controller'
import { Subject } from '../database/entities/subject.entity'
import { Course } from '../database/entities/course.entity'

@Module({
  imports: [TypeOrmModule.forFeature([Subject, Course])],
  controllers: [SubjectsController],
  providers: [SubjectsService],
  exports: [SubjectsService],
})
export class SubjectsModule {}
