import { WebSocketGateway, OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets'
import { Logger } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { DeepgramClient } from '@deepgram/sdk'
import type { V1Socket } from '@deepgram/sdk/dist/cjs/api/resources/listen/resources/v1/client/Socket'
import type { ListenV1Results } from '@deepgram/sdk/dist/cjs/api/resources/listen/resources/v1/types/ListenV1Results'
import { IncomingMessage } from 'http'

interface Session {
  userId: string
  dgSocket: V1Socket | null
}

@WebSocketGateway({ path: '/ws/stt' })
export class SttGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(SttGateway.name)
  private readonly sessions = new Map<any, Session>()

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: any, request: IncomingMessage) {
    const url = new URL(request.url ?? '', 'http://localhost')
    const token = url.searchParams.get('token')

    if (!token) {
      client.close(1008, 'Missing token')
      return
    }

    try {
      const payload = this.jwtService.verify(token) as { sub: string }
      this.sessions.set(client, { userId: payload.sub, dgSocket: null })
    } catch {
      client.close(1008, 'Invalid token')
      return
    }

    client.on('message', (rawData: any, isBinary: boolean) => this.onMessage(client, rawData, isBinary))
    this.logger.log('STT client connected')
  }

  handleDisconnect(client: any) {
    const session = this.sessions.get(client)
    if (session?.dgSocket) {
      try { session.dgSocket.close() } catch {}
    }
    this.sessions.delete(client)
    this.logger.log('STT client disconnected')
  }

  private async onMessage(client: any, rawData: any, isBinary: boolean) {
    const session = this.sessions.get(client)
    if (!session) return

    if (isBinary) {
      if (session.dgSocket) {
        const buf = Buffer.isBuffer(rawData) ? rawData : Buffer.from(rawData)
        try { session.dgSocket.sendMedia(buf) } catch {}
      }
      return
    }

    let msg: any
    try { msg = JSON.parse(rawData.toString()) } catch { return }

    if (msg.type === 'start') {
      await this.openDeepgram(client, session, msg.language ?? 'fr-FR')
    } else if (msg.type === 'stop') {
      if (session.dgSocket) {
        try {
          session.dgSocket.sendFinalize({ type: 'Finalize' })
          // Give Deepgram time to flush the final transcript before closing
          setTimeout(() => {
            if (session.dgSocket) {
              try { session.dgSocket.close() } catch {}
              session.dgSocket = null
            }
          }, 2500)
        } catch {}
      }
    }
  }

  private async openDeepgram(client: any, session: Session, language: string) {
    const apiKey = process.env.DEEPGRAM_API_KEY
    if (!apiKey) {
      this.send(client, { type: 'error', message: 'DEEPGRAM_API_KEY not configured' })
      return
    }

    try {
      const dgClient = new DeepgramClient({ apiKey })
      const dgSocket = await dgClient.listen.v1.connect({
        model: 'nova-2',
        language,
        interim_results: true,
        smart_format: true,
      })

      dgSocket.on('open', () => {
        this.logger.log(`Deepgram connection opened for user ${session.userId}`)
        this.send(client, { type: 'ready' })
      })

      dgSocket.on('message', (result) => {
        if (result.type !== 'Results') return
        const r = result as ListenV1Results
        const text = r.channel.alternatives[0]?.transcript ?? ''
        if (!text) return
        this.send(client, { type: 'transcript', text, isFinal: r.speech_final === true || r.is_final === true })
      })

      dgSocket.on('error', (err: Error) => {
        this.logger.error('Deepgram error', err?.message)
        this.send(client, { type: 'error', message: 'Transcription error' })
      })

      dgSocket.on('close', () => {
        this.logger.log('Deepgram socket closed')
      })

      dgSocket.connect()
      session.dgSocket = dgSocket
    } catch (err: any) {
      this.logger.error('Failed to connect to Deepgram', err?.message)
      this.send(client, { type: 'error', message: 'Failed to connect to transcription service' })
    }
  }

  private send(client: any, payload: object) {
    try { client.send(JSON.stringify(payload)) } catch {}
  }
}
