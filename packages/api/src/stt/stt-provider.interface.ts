export interface SttProvider {
  transcribe(audio: Buffer, language: string): Promise<string>
}
