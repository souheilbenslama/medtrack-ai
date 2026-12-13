import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { RecitationsService } from './recitations.service'
import { RecitationsController } from './recitations.controller'
import { Recitation } from '../database/entities/recitation.entity'
import { Material } from '../database/entities/material.entity'
import { RetentionScore } from '../database/entities/retention-score.entity'
import { SrsModule } from '../srs/srs.module'
import { AiModule } from '../ai/ai.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([Recitation, Material, RetentionScore]),
    SrsModule,
    AiModule,
  ],
  controllers: [RecitationsController],
  providers: [RecitationsService],
  exports: [RecitationsService],
})
export class RecitationsModule {}
