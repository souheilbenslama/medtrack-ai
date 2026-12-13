import { Injectable, Logger } from '@nestjs/common'
import OpenAI from 'openai'
import { SttProvider } from '../stt-provider.interface'
import { toFile } from 'openai'

@Injectable()
export class OpenAiWhisperProvider implements SttProvider {
  private readonly logger = new Logger(OpenAiWhisperProvider.name)
  private client: OpenAI | null = null

  private getClient(): OpenAI {
    if (!this.client) {
      const apiKey = process.env.OPENAI_API_KEY
      if (!apiKey) throw new Error('OPENAI_API_KEY is not set')
      this.client = new OpenAI({ apiKey })
    }
    return this.client
  }

  async transcribe(audio: Buffer, language: string): Promise<string> {
    const client = this.getClient()
    // Whisper uses ISO-639-1 language code (e.g. 'fr' not 'fr-FR')
    const lang = language.split('-')[0]
    const file = await toFile(audio, 'recording.webm', { type: 'audio/webm' })
    const response = await client.audio.transcriptions.create({
      model: 'whisper-1',
      file,
      language: lang,
    })
    return response.text
  }
}
