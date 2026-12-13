import { Module } from '@nestjs/common'
import { SttController } from './stt.controller'
import { SttService } from './stt.service'
import { SttGateway } from './stt.gateway'
import { DeepgramProvider } from './providers/deepgram.provider'
import { AuthModule } from '../auth/auth.module'

@Module({
  imports: [AuthModule],
  controllers: [SttController],
  providers: [SttService, SttGateway, DeepgramProvider],
  exports: [SttService],
})
export class SttModule {}
