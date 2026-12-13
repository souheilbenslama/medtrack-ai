import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { SessionsService } from './sessions.service'
import { SessionsController } from './sessions.controller'
import { Session } from '../database/entities/session.entity'
import { SessionQuestion } from '../database/entities/session-question.entity'
import { Subject } from '../database/entities/subject.entity'
import { Material } from '../database/entities/material.entity'
import { SrsCard } from '../database/entities/srs-card.entity'
import { RetentionScore } from '../database/entities/retention-score.entity'
import { AiModule } from '../ai/ai.module'
import { SrsModule } from '../srs/srs.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([Session, SessionQuestion, Subject, Material, SrsCard, RetentionScore]),
    AiModule,
    SrsModule,
  ],
  controllers: [SessionsController],
  providers: [SessionsService],
  exports: [SessionsService],
})
export class SessionsModule {}
