import { IsString, IsNotEmpty, IsNumber, IsArray, Min, Max } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class CreateRecitationDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  materialId: string

  @ApiProperty()
  @IsString()
  transcript: string

  @ApiProperty()
  @IsNumber()
  @Min(0)
  @Max(100)
  score: number

  @ApiProperty()
  @IsNumber()
  @Min(0)
  durationSeconds: number

  @ApiProperty()
  @IsNumber()
  @Min(0)
  totalKeywords: number

  @ApiProperty()
  @IsArray()
  @IsString({ each: true })
  matchedKeywords: string[]

  @ApiProperty()
  @IsArray()
  @IsString({ each: true })
  missedKeywords: string[]
}
