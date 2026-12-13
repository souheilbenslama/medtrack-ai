import { Injectable, Logger } from '@nestjs/common'
import { DeepgramClient } from '@deepgram/sdk'
import type { ListenV1Response } from '@deepgram/sdk/dist/cjs/api/resources/listen/types/ListenV1Response'
import { SttProvider } from '../stt-provider.interface'

@Injectable()
export class DeepgramProvider implements SttProvider {
  private readonly logger = new Logger(DeepgramProvider.name)
  private client: DeepgramClient | null = null

  private getClient(): DeepgramClient {
    if (!this.client) {
      const apiKey = process.env.DEEPGRAM_API_KEY
      if (!apiKey) throw new Error('DEEPGRAM_API_KEY is not set')
      this.client = new DeepgramClient({ apiKey })
    }
    return this.client
  }

  async transcribe(audio: Buffer, language: string): Promise<string> {
    if (!audio || audio.length === 0) {
      throw new Error('Empty audio buffer — client sent no data')
    }
    this.logger.log(`Deepgram request: ${audio.length} bytes, lang=${language}`)

    try {
      const response = await this.getClient().listen.v1.media.transcribeFile(
        audio,
        { model: 'nova-2', language, smart_format: true },
      )
      if (!('results' in response)) return ''
      const r = response as ListenV1Response
      return r.results.channels[0]?.alternatives?.[0]?.transcript ?? ''
    } catch (err: any) {
      const cause = err?.cause
      this.logger.error(
        `Deepgram transcribe failed: ${err?.message ?? err} `
          + `cause=${cause?.code ?? cause?.name ?? 'n/a'} `
          + `message=${cause?.message ?? ''}`,
      )
      throw err
    }
  }
}
