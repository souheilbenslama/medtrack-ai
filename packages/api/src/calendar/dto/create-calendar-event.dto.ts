import { IsString, IsOptional, IsDateString } from 'class-validator'

export class CreateCalendarEventDto {
  @IsString()
  title: string

  @IsOptional()
  @IsString()
  description?: string

  @IsDateString()
  date: string

  @IsOptional()
  @IsString()
  type?: string

  @IsOptional()
  @IsString()
  color?: string
}
