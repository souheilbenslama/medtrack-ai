import { IsString, IsNotEmpty, IsOptional, IsNumber, IsIn } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class CreateSessionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  subjectId: string

  @ApiProperty({ enum: ['daily', 'on_demand', 'exam_night'], default: 'on_demand' })
  @IsIn(['daily', 'on_demand', 'exam_night'])
  @IsOptional()
  sessionType?: string

  @ApiProperty({ default: 5 })
  @IsNumber()
  @IsOptional()
  questionCount?: number
}

export class SubmitAnswerDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  questionId: string

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  userAnswer: string

  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsNumber()
  @IsOptional()
  confidenceRating?: number
}
