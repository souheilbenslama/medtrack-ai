import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { BullModule } from '@nestjs/bull'
import { SrsService } from './srs.service'
import { SrsProcessor } from './srs.processor'
import { SrsCard } from '../database/entities/srs-card.entity'
import { SRS_QUEUE } from './srs.queue'

@Module({
  imports: [
    TypeOrmModule.forFeature([SrsCard]),
    BullModule.registerQueue({ name: SRS_QUEUE }),
  ],
  providers: [SrsService, SrsProcessor],
  exports: [SrsService],
})
export class SrsModule {}
