import { Processor, Process } from '@nestjs/bull'
import { Logger } from '@nestjs/common'
import { Job } from 'bull'
import { SRS_QUEUE } from './srs.queue'

@Processor(SRS_QUEUE)
export class SrsProcessor {
  private readonly logger = new Logger(SrsProcessor.name)

  @Process('daily-review')
  async handleDailyReview(job: Job) {
    this.logger.log(`SRS daily-review job running for userId=${job.data?.userId}`)
  }
}
