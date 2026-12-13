import { IsString } from 'class-validator'

export class EvaluateRecitationDto {
  @IsString()
  materialContent: string

  @IsString()
  transcript: string
}
