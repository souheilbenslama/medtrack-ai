import { IsOptional, IsString } from 'class-validator'

export class TranscribeQueryDto {
  @IsOptional()
  @IsString()
  language?: string
}
