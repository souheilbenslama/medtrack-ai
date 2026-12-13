import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AnalyticsService } from './analytics.service'
import { AnalyticsController } from './analytics.controller'
import { RetentionScore } from '../database/entities/retention-score.entity'
import { Session } from '../database/entities/session.entity'
import { Subject } from '../database/entities/subject.entity'
import { Course } from '../database/entities/course.entity'

@Module({
  imports: [TypeOrmModule.forFeature([RetentionScore, Session, Subject, Course])],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
