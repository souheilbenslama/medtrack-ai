import { Injectable, Logger } from '@nestjs/common'
import { DeepgramProvider } from './providers/deepgram.provider'

@Injectable()
export class SttService {
  private readonly logger = new Logger(SttService.name)

  constructor(private readonly deepgramProvider: DeepgramProvider) {}

  async transcribe(audio: Buffer, language: string): Promise<string> {
    try {
      return await this.deepgramProvider.transcribe(audio, language)
    } catch (error) {
      this.logger.error('Deepgram transcription failed', error)
      throw error
    }
  }
}
